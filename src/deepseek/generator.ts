/**
 * Main adapter: converts natural language to CanonicalQuery
 */

import fetch, { Response } from 'node-fetch';
import { CanonicalQuery, validateCanonicalQuery } from '../index';
import { buildDeepSeekCanonicalPrompt } from './prompt';
import { safeParseJSON } from './parser';
import { buildCorrectivePrompt } from './corrective';
import { DeepSeekAdapterError, GenerateCanonicalParams } from './types';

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

export async function generateCanonicalFromNL(
  params: GenerateCanonicalParams
): Promise<CanonicalQuery> {
  const {
    question,
    schemaSummary,
    callLLM,
    maxRetries = 3
  } = params;

  let lastError: string = '';
  let currentPrompt = buildDeepSeekCanonicalPrompt(question, schemaSummary);

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      // Step 1: Call LLM
      const response = await callLLM(currentPrompt);

      // Step 2: Parse JSON safely
      const parseResult = safeParseJSON(response);
      if (!parseResult.success) {
        lastError = parseResult.error || 'Unknown parse error';
        throw new Error(lastError);
      }

      const parsed = parseResult.data;

      // Step 3: Validate against CanonicalQuery schema
      const validation = validateCanonicalQuery(parsed);
      if (!validation.valid) {
        const errorDetails = validation.errors.join('; ');
        lastError = `Schema validation failed: ${errorDetails}`;
        throw new Error(lastError);
      }

      // Step 4: Type assertion (after validation passes)
      return parsed as CanonicalQuery;
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : String(err);
      lastError = errorMessage;

      // If this was the last attempt, throw
      if (attempt === maxRetries) {
        throw new DeepSeekAdapterError(
          'max_retries_exceeded',
          lastError,
          attempt
        );
      }

      // Build corrective prompt for next attempt
      currentPrompt = buildCorrectivePrompt(
        buildDeepSeekCanonicalPrompt(question, schemaSummary),
        lastError,
        attempt + 1
      );
    }
  }

  // Should not reach here, but type safety
  throw new DeepSeekAdapterError(
    'max_retries_exceeded',
    lastError,
    maxRetries
  );
}