import os
import subprocess


def explain_repo(owner: str, repo: str, output_path: str) -> str:
    env = {k: v for k, v in os.environ.items() if k != "GOOGLE_API_KEY"}
    subprocess.run(
        ["explainthisrepo", f"{owner}/{repo}", "--detailed", "--output", output_path],
        check=True,
        env=env,
    )
    with open(output_path, "r", encoding="utf-8") as f:
        return f.read()


if __name__ == "__main__":
    import argparse
    from dotenv import load_dotenv, find_dotenv
    load_dotenv(find_dotenv())

    parser = argparse.ArgumentParser(description="Run ExplainThisRepo on a GitHub repo")
    parser.add_argument("owner")
    parser.add_argument("repo")
    parser.add_argument("--output", default="explain_out.md")
    args = parser.parse_args()

    md = explain_repo(args.owner, args.repo, output_path=args.output)
    print(f"Explanation written to {args.output} ({len(md)} chars)\n")
    print(md[:2000], "..." if len(md) > 2000 else "")
