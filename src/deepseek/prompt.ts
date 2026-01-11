/**
 * Builds a strict prompt for DeepSeek to generate canonical JSON
 */

export function buildDeepSeekCanonicalPrompt(
  userQuestion: string,
  schemaSummary: string
): string {
  return `You are a JSON query generator. Your ONLY task is to output valid JSON matching the CanonicalQuery schema.

DATABASE SCHEMA:
${schemaSummary}

USER QUESTION:
${userQuestion}

SCHEMA DEFINITION (STRICT - you MUST match this exactly):
{
  "version": 1,
  "select": [{"expr": "string", "alias": "string|null"}],
  "from": {"table": "string", "alias": "string|null"},
  "joins": [{"type": "inner|left|right|full", "table": "string", "alias": "string|null", "on": [{"left": "string", "op": "=|<>|>|<|>=|<=", "right": "string|number|boolean"}]}],
  "where": [{"left": "string", "op": "=|<>|>|<|>=|<=", "right": "string|number|boolean"}],
  "group_by": ["string"],
  "having": [{"left": "string", "op": "=|<>|>|<|>=|<=", "right": "string|number|boolean"}],
  "order_by": [{"expr": "string", "direction": "asc|desc"}],
  "limit": "number|null",
  "offset": "number|null"
}

STRICT RULES:
1. Output ONLY valid JSON - nothing else
2. NO explanations, comments, or markdown code blocks
3. NO extra fields beyond those in the schema
4. NO trailing commas
5. REQUIRED fields: version, select, from, joins, where, group_by, having, order_by, limit, offset
6. All identifiers MUST be lowercase
7. All operators must be from the allowed set
8. Aliases can be null
9. If a field is empty, use empty array [] or null as appropriate
10. Do NOT wrap response in backticks or code blocks

GENERATE THE JSON NOW:`;
}