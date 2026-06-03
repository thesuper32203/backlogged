export const meta = {
  name: 'generate-challenge',
  description: 'Generate a domain-grounded draft coding challenge and insert it into Supabase as status=draft',
  phases: [
    { title: 'Lookup' },
    { title: 'Generate' },
    { title: 'Insert' },
  ],
}

// ── REQUEST ───────────────────────────────────────────────────────────────────
// The Workflow `args` global does NOT propagate to background scriptPath runs, so
// the orchestrator sets the request HERE (edit these three lines) before invoking.
// `args` is still honored first in case it ever arrives.
const REQUEST = { domain: 'Full Stack', difficulty: 'easy', language: 'javascript' }

const domain = (args && args.domain) || REQUEST.domain
const difficulty = (args && args.difficulty) || REQUEST.difficulty
const language = (args && args.language) || REQUEST.language
const PROJECT_ID = 'qsechzxozitczvbebjao'

if (!['easy', 'medium', 'hard'].includes(difficulty)) {
  throw new Error(`difficulty must be easy|medium|hard, got "${difficulty}"`)
}

// ── Phase 1: resolve the domain to its live UUID ──────────────────────────────
phase('Lookup')
const domainRow = await agent(
  `Use the Supabase MCP execute_sql tool (project_id "${PROJECT_ID}") to run:\n` +
    `SELECT id, name FROM public.domains WHERE lower(name) = lower('${domain.replace(/'/g, "''")}') ` +
    `OR lower(name) LIKE lower('%${domain.replace(/'/g, "''")}%') LIMIT 1;\n` +
    `Return the matched domain's id and name. If no row matches, also run ` +
    `"SELECT name FROM public.domains ORDER BY name;" and report the available names in the error.`,
  {
    label: `lookup:${domain}`,
    phase: 'Lookup',
    model: 'sonnet',
    schema: {
      type: 'object',
      additionalProperties: false,
      properties: {
        id: { type: 'string', description: 'domain UUID, or empty string if not found' },
        name: { type: 'string' },
      },
      required: ['id', 'name'],
    },
  }
)

if (!domainRow || !domainRow.id) {
  throw new Error(`domain "${domain}" not found in domains table`)
}

// ── Phase 2: generate the challenge JSON ──────────────────────────────────────
phase('Generate')
const TEST_CASE = {
  type: 'object',
  additionalProperties: false,
  properties: {
    name: { type: 'string' },
    args: { type: 'array' },
    expected: {}, // any JSON value
  },
  required: ['name', 'args', 'expected'],
}

const CHALLENGE_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  properties: {
    title: { type: 'string' },
    description: { type: 'string' },
    expected_behavior: { type: 'string' },
    acceptance_criteria: { type: 'array', items: { type: 'string' } },
    constraints: { type: 'array', items: { type: 'string' } },
    language: { type: 'string', enum: ['python', 'javascript', 'typescript'] },
    file_name: { type: 'string' },
    broken_code: { type: 'string' },
    entry_function: { type: 'string' },
    difficulty: { type: 'string', enum: ['easy', 'medium', 'hard'] },
    persona_name: { type: 'string' },
    persona_level: { type: 'string', enum: ['intern', 'junior', 'mid', 'senior'] },
    persona_channel: { type: 'string' },
    persona_message: { type: 'string' },
    test_cases: { type: 'array', minItems: 4, items: TEST_CASE },
    solution_code: { type: 'string' },
    domain: { type: 'string' },
  },
  required: [
    'title', 'description', 'expected_behavior', 'acceptance_criteria', 'constraints',
    'language', 'file_name', 'broken_code', 'entry_function', 'difficulty',
    'persona_name', 'persona_level', 'persona_channel', 'persona_message',
    'test_cases', 'solution_code', 'domain',
  ],
}

const challenge = await agent(
  `Read CHALLENGE_SPEC.md (project root) and prompts/generate-${difficulty}.md, then author one ` +
    `${difficulty} challenge for the "${domainRow.name}" domain in ${language}.\n` +
    `Follow every rule in CHALLENGE_SPEC.md: domain-grounded (no LeetCode), exactly the right ` +
    `number of planted bugs for the tier, a persona from the fixed list, and test_cases whose ` +
    `expected values are exactly right under the grader's equality rules. Mentally run broken_code ` +
    `(must fail at least one test per bug) and solution_code (must pass all) before returning.\n` +
    `Set domain to "${domainRow.name}". Return ONLY the JSON object.`,
  { label: `generate:${difficulty}:${domainRow.name}`, phase: 'Generate', model: 'sonnet', schema: CHALLENGE_SCHEMA }
)

// ── Phase 3: insert as a draft (challenge + solution + domain link) ───────────
phase('Insert')
const result = await agent(
  `Insert this challenge into Supabase as a DRAFT using the MCP execute_sql tool ` +
    `(project_id "${PROJECT_ID}"). Run ONE transaction with a CTE:\n` +
    `  WITH c AS (INSERT INTO public.challenges (title, description, expected_behavior, ` +
    `acceptance_criteria, constraints, language, file_name, broken_code, entry_function, ` +
    `difficulty, persona_name, persona_level, persona_channel, persona_message, test_cases, status) ` +
    `VALUES (..., 'draft') RETURNING id),\n` +
    `  sol AS (INSERT INTO public.challenge_solutions (challenge_id, solution_code) ` +
    `SELECT id, <solution> FROM c RETURNING challenge_id)\n` +
    `  INSERT INTO public.challenge_domains (challenge_id, domain_id) ` +
    `SELECT challenge_id, '${domainRow.id}' FROM sol;\n` +
    `Then SELECT id, title, status FROM public.challenges WHERE id = <new id> to confirm.\n\n` +
    `Escaping rules (critical):\n` +
    `- Dollar-quote broken_code, solution_code, description, persona_message and any text with ` +
    `quotes/newlines using UNIQUE tags like $bl_a$...$bl_a$, $bl_b$...$bl_b$ — pick tags that do ` +
    `not appear in the content.\n` +
    `- acceptance_criteria, constraints, and test_cases are jsonb: pass them as a dollar-quoted ` +
    `JSON string cast with ::jsonb, e.g. $bl_tc$[...]$bl_tc$::jsonb.\n` +
    `- Do not include an id or created_at; let defaults apply. status MUST be 'draft'.\n\n` +
    `Return the inserted challenge's id and title.\n\nChallenge JSON:\n` +
    JSON.stringify(challenge),
  {
    label: `insert:${challenge.title}`,
    phase: 'Insert',
    model: 'sonnet',
    schema: {
      type: 'object',
      additionalProperties: false,
      properties: {
        id: { type: 'string' },
        title: { type: 'string' },
      },
      required: ['id', 'title'],
    },
  }
)

log(`Draft created: "${result.title}" (${domainRow.name}/${difficulty}, ${challenge.test_cases.length} tests) — ${result.id}`)
return { id: result.id, title: result.title, domain: domainRow.name, difficulty, tests: challenge.test_cases.length }
