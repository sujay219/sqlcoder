import type { CanonicalQuery } from '../types';
import { generateCanonicalFromNL } from './generator';

const BASE_URL = 'http://localhost:8000';
const SCHEMA_SUMMARY_URL = `${BASE_URL}/schema/summary`;
const PROMPT_URL = `${BASE_URL}/prompt`;

type JsonObject = Record<string, unknown>;

async function parseJsonResponse<T extends JsonObject>(
  response: Response,
  context: string
): Promise<T> {
  let data: unknown;
  try {
    data = await response.json();
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    throw new Error(`${context}: invalid JSON (${message})`);
  }

  if (data === null || typeof data !== 'object') {
    throw new Error(`${context}: response is not an object`);
  }

  return data as T;
}

export async function fetchSchemaSummary(): Promise<string> {
  const response = await fetch(SCHEMA_SUMMARY_URL);
  if (!response.ok) {
    throw new Error(`Schema summary request failed with status ${response.status}`);
  }

  const data = await parseJsonResponse<{ schema?: unknown }>(
    response,
    'Schema summary'
  );

  if (typeof data.schema !== 'string') {
    throw new Error('Schema summary response missing schema');
  }

  return data.schema;
}

export async function callDeepSeekLocal(prompt: string): Promise<string> {
  const response = await fetch(PROMPT_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ prompt })
  });

  if (!response.ok) {
    throw new Error(`DeepSeek prompt request failed with status ${response.status}`);
  }

  const data = await parseJsonResponse<{ result?: unknown }>(
    response,
    'DeepSeek prompt'
  );

  if (typeof data.result !== 'string') {
    throw new Error('DeepSeek prompt response missing result');
  }

  return data.result.trimEnd();
}

export async function generateCanonicalViaLocalDeepSeek(params: {
  question: string;
  maxRetries?: number;
}): Promise<CanonicalQuery> {
  const { question, maxRetries } = params;
  const schemaSummary = await fetchSchemaSummary();

  return generateCanonicalFromNL({
    question,
    schemaSummary,
    callLLM: callDeepSeekLocal,
    maxRetries
  });
}
