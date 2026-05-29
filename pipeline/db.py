import json
import logging

from psycopg2.extras import Json

log = logging.getLogger(__name__)

SUPPORTED_CHECK_TYPES = {"visible", "hidden", "contains", "empty-or-hidden", "value", "count"}


class TicketValidationError(Exception):
    pass


def _assert_ticket_consistent(ticket: dict, codebase: dict) -> None:
    codebase_paths = {f["path"] for f in codebase["files"]}
    ticket_paths = {f["path"] for f in ticket["files"]}

    missing = ticket_paths - codebase_paths
    if missing:
        raise TicketValidationError(
            f"ticket references files not present in codebase snapshot: {sorted(missing)}"
        )

    if not any(f["editable"] for f in ticket["files"]):
        raise TicketValidationError("ticket has zero editable files")

    if ticket["surface"] in ("frontend", "fullstack") and not ticket.get("sandpack_template"):
        raise TicketValidationError(f"{ticket['surface']} ticket missing sandpack_template")
    if ticket["surface"] in ("backend", "fullstack") and not ticket.get("backend_language"):
        raise TicketValidationError(f"{ticket['surface']} ticket missing backend_language")

    if ticket["surface"] in ("frontend", "fullstack") and not ticket.get("scenarios"):
        raise TicketValidationError(f"{ticket['surface']} ticket missing scenarios")
    if ticket["surface"] in ("backend", "fullstack") and not ticket.get("test_cases"):
        raise TicketValidationError(f"{ticket['surface']} ticket missing test_cases")

    for sc in ticket.get("scenarios", []):
        if not sc.get("checks"):
            raise TicketValidationError(f"scenario {sc.get('name')!r} has no checks")
        for ck in sc["checks"]:
            if ck.get("type") not in SUPPORTED_CHECK_TYPES:
                raise TicketValidationError(f"unsupported check type: {ck.get('type')!r}")
            if not ck.get("label"):
                raise TicketValidationError(f"check on {ck.get('selector')!r} missing label")


def _normalize_body(body) -> str:
    return json.dumps(body or {}, sort_keys=True, separators=(",", ":"))


def _assert_fullstack_contract(ticket: dict) -> None:
    if ticket["surface"] != "fullstack":
        return

    test_cases = ticket.get("test_cases", [])
    scenarios = ticket.get("scenarios", [])

    if not test_cases or not scenarios:
        raise TicketValidationError(
            "fullstack ticket missing test_cases or scenarios — both required"
        )

    backend_contracts = {
        (tc["payload"]["expected_status"], _normalize_body(tc["payload"].get("expected_body")))
        for tc in test_cases
        if tc["kind"] == "http"
    }

    frontend_mocks = {
        (sc["mock_api"]["status"], _normalize_body(sc["mock_api"].get("body")))
        for sc in scenarios
    }

    uncovered = backend_contracts - frontend_mocks
    if uncovered:
        raise TicketValidationError(
            f"fullstack contract violation — backend returns {sorted(uncovered)} "
            f"but no frontend scenario mocks it"
        )

    orphaned = frontend_mocks - backend_contracts
    if orphaned:
        log.warning(
            "fullstack ticket has frontend mocks with no matching backend test: %s",
            sorted(orphaned),
        )


def insert_challenge(
    conn, repo: dict, ticket: dict, relevant_files: list[dict], explain_md: str
) -> str:
    codebase = {"files": relevant_files}
    _assert_ticket_consistent(ticket, codebase)
    _assert_fullstack_contract(ticket)

    owner = repo["owner"]["login"]
    repo_name = repo["name"]

    with conn:
        with conn.cursor() as cur:
            # Register the repo (no-op if already tracked)
            cur.execute(
                """
                INSERT INTO repos (owner, repo_name, stars, description, language, license)
                VALUES (%s, %s, %s, %s, %s, %s)
                ON CONFLICT (owner, repo_name) DO UPDATE
                    SET stars       = EXCLUDED.stars,
                        ingested_at = now();
                """,
                (
                    owner,
                    repo_name,
                    repo.get("stargazers_count"),
                    repo.get("description"),
                    repo.get("language"),
                    (repo.get("license") or {}).get("spdx_id"),
                ),
            )

            cur.execute(
                """
                INSERT INTO tickets (
                    title, description, acceptance_criteria,
                    type, surface, difficulty,
                    sandpack_template, backend_language,
                    codebase, explain_md, license,
                    owner, repo_name, repo_url, repo_stars
                ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
                RETURNING id, slug;
                """,
                (
                    ticket["title"],
                    ticket.get("description"),
                    ticket["acceptance_criteria"],
                    ticket["type"],
                    ticket["surface"],
                    ticket.get("difficulty"),
                    ticket.get("sandpack_template"),
                    ticket.get("backend_language"),
                    Json(codebase),
                    explain_md,
                    (repo.get("license") or {}).get("spdx_id"),
                    owner,
                    repo_name,
                    repo.get("html_url"),
                    repo.get("stargazers_count"),
                ),
            )
            ticket_id, slug = cur.fetchone()

            cur.executemany(
                "INSERT INTO ticket_files (ticket_id, file_path, editable) VALUES (%s, %s, %s);",
                [(ticket_id, f["path"], f["editable"]) for f in ticket["files"]],
            )

            for i, tc in enumerate(ticket.get("test_cases", []) or []):
                cur.execute(
                    """
                    INSERT INTO test_cases (ticket_id, kind, payload, hidden, sort_order)
                    VALUES (%s, %s, %s, %s, %s);
                    """,
                    (ticket_id, tc["kind"], Json(tc["payload"]), tc.get("hidden", False), i),
                )

            for i, sc in enumerate(ticket.get("scenarios", []) or []):
                cur.execute(
                    """
                    INSERT INTO scenarios (ticket_id, name, mock_api, setup, action, sort_order)
                    VALUES (%s, %s, %s, %s, %s, %s)
                    RETURNING id;
                    """,
                    (
                        ticket_id,
                        sc["name"],
                        Json(sc["mock_api"]),
                        Json(sc.get("setup") or []),
                        Json(sc.get("action") or {}),
                        i,
                    ),
                )
                scenario_id = cur.fetchone()[0]

                cur.executemany(
                    """
                    INSERT INTO scenario_checks
                        (scenario_id, selector, check_type, check_text, label, sort_order)
                    VALUES (%s, %s, %s, %s, %s, %s);
                    """,
                    [
                        (
                            scenario_id,
                            ck.get("selector"),
                            ck["type"],
                            ck.get("text"),
                            ck["label"],
                            j,
                        )
                        for j, ck in enumerate(sc["checks"])
                    ],
                )

    return slug


if __name__ == "__main__":
    import json as _json

    print("Running db.py validation dry-run...\n")

    codebase = {"files": [{"path": "src/auth.py", "content": "..."}]}

    good_ticket = {
        "title": "Fix login redirect",
        "description": "desc",
        "acceptance_criteria": "User lands on /dashboard after login",
        "files": [{"path": "src/auth.py", "editable": True}],
        "type": "bug",
        "surface": "backend",
        "difficulty": "easy",
        "sandpack_template": None,
        "backend_language": "python",
        "scenarios": [],
        "test_cases": [
            {"kind": "http", "hidden": True, "payload": {"request": {"method": "POST", "path": "/login"}, "expected_status": 302, "expected_body": {}}}
        ],
    }

    bad_ticket_missing_file = {**good_ticket, "files": [{"path": "src/missing.py", "editable": True}]}
    bad_ticket_no_editable = {**good_ticket, "files": [{"path": "src/auth.py", "editable": False}]}

    for label, ticket in [
        ("valid ticket", good_ticket),
        ("missing file in codebase", bad_ticket_missing_file),
        ("no editable files", bad_ticket_no_editable),
    ]:
        try:
            _assert_ticket_consistent(ticket, codebase)
            print(f"  PASS  {label}")
        except TicketValidationError as e:
            print(f"  FAIL  {label}: {e}")

    print("\nDry-run complete — no DB writes performed.")
