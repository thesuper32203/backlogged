# Graph Report - backlogged  (2026-06-03)

## Corpus Check
- 71 files · ~53,545 words
- Verdict: corpus is large enough that graph structure adds value.

## Summary
- 140 nodes · 177 edges · 9 communities detected
- Extraction: 80% EXTRACTED · 20% INFERRED · 0% AMBIGUOUS · INFERRED: 36 edges (avg confidence: 0.8)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `1e89ca2c`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- [[_COMMUNITY_Community 0|Community 0]]
- [[_COMMUNITY_Community 1|Community 1]]
- [[_COMMUNITY_Community 2|Community 2]]
- [[_COMMUNITY_Community 3|Community 3]]
- [[_COMMUNITY_Community 4|Community 4]]
- [[_COMMUNITY_Community 5|Community 5]]
- [[_COMMUNITY_Community 6|Community 6]]
- [[_COMMUNITY_Community 7|Community 7]]
- [[_COMMUNITY_Community 8|Community 8]]

## God Nodes (most connected - your core abstractions)
1. `createAdminClient()` - 26 edges
2. `getSessionUser()` - 17 edges
3. `getAdminUser()` - 10 edges
4. `POST()` - 8 edges
5. `asStringArray()` - 8 edges
6. `runChallenge()` - 8 edges
7. `POST()` - 6 edges
8. `mapDetail()` - 6 edges
9. `checkRateLimit()` - 6 edges
10. `cn()` - 6 edges

## Surprising Connections (you probably didn't know these)
- `AdminLayout()` --calls--> `getAdminUser()`  [INFERRED]
  frontend/app/admin/layout.tsx → frontend/lib/admin-auth.ts
- `createChallenge()` --calls--> `createAdminClient()`  [INFERRED]
  frontend/app/admin/challenges/actions.ts → frontend/lib/supabase/admin.ts
- `setChallengeStatus()` --calls--> `createAdminClient()`  [INFERRED]
  frontend/app/admin/challenges/actions.ts → frontend/lib/supabase/admin.ts
- `updateChallenge()` --calls--> `createAdminClient()`  [INFERRED]
  frontend/app/admin/challenges/actions.ts → frontend/lib/supabase/admin.ts
- `deleteChallenge()` --calls--> `createAdminClient()`  [INFERRED]
  frontend/app/admin/challenges/actions.ts → frontend/lib/supabase/admin.ts

## Communities (35 total, 3 thin omitted)

### Community 0 - "Community 0"
Cohesion: 0.18
Nodes (11): AppChallengesPage(), CodingSpacePage(), EditChallengePage(), AppChallengePage(), checkRateLimit(), getSessionUser(), POST(), err() (+3 more)

### Community 1 - "Community 1"
Cohesion: 0.13
Nodes (9): AdminLayout(), createChallenge(), deleteChallenge(), setChallengeStatus(), updateChallenge(), getAdminUser(), isStringArray(), parseChallengeJson() (+1 more)

### Community 3 - "Community 3"
Cohesion: 0.25
Nodes (5): challengeExcerpt(), mapDetail(), mapSummary(), persona(), createClient()

### Community 4 - "Community 4"
Cohesion: 0.39
Nodes (5): asStringArray(), coachFeedback(), summarizeResults(), err(), POST()

### Community 5 - "Community 5"
Cohesion: 0.47
Nodes (3): resetReviews(), runCode(), submitReview()

### Community 7 - "Community 7"
Cohesion: 0.8
Nodes (4): buildHarness(), pistonFetch(), resolveRuntime(), runChallenge()

## Knowledge Gaps
- **3 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `createAdminClient()` connect `Community 0` to `Community 1`, `Community 4`?**
  _High betweenness centrality (0.120) - this node is a cross-community bridge._
- **Why does `asStringArray()` connect `Community 4` to `Community 0`, `Community 1`, `Community 3`, `Community 6`?**
  _High betweenness centrality (0.060) - this node is a cross-community bridge._
- **Why does `getSessionUser()` connect `Community 0` to `Community 1`, `Community 4`?**
  _High betweenness centrality (0.042) - this node is a cross-community bridge._
- **Are the 13 inferred relationships involving `createAdminClient()` (e.g. with `createChallenge()` and `setChallengeStatus()`) actually correct?**
  _`createAdminClient()` has 13 INFERRED edges - model-reasoned connections that need verification._
- **Are the 8 inferred relationships involving `getSessionUser()` (e.g. with `POST()` and `POST()`) actually correct?**
  _`getSessionUser()` has 8 INFERRED edges - model-reasoned connections that need verification._
- **Are the 7 inferred relationships involving `getAdminUser()` (e.g. with `AdminLayout()` and `createChallenge()`) actually correct?**
  _`getAdminUser()` has 7 INFERRED edges - model-reasoned connections that need verification._
- **Are the 6 inferred relationships involving `POST()` (e.g. with `getSessionUser()` and `checkRateLimit()`) actually correct?**
  _`POST()` has 6 INFERRED edges - model-reasoned connections that need verification._