/**
 * Hashing Module
 * 
 * Provides stable SHA-256 hashing for canonical queries.
 */

import { CanonicalQuery } from './types';
import { canonicalize } from './canonicalize';

/**
 * Serializes a canonical query to a stable JSON string.
 * 
 * Rules:
 * - No whitespace
 * - Keys already sorted by canonicalization
 * - Deterministic across all environments
 */
function serializeCanonical(query: CanonicalQuery): string {
  return JSON.stringify(query);
}

/**
 * Generates a stable SHA-256 hash of a canonical query.
 * 
 * Properties:
 * - Same structure always produces same hash
 * - Stable across machines and runs
 * - Based on canonicalized JSON serialization
 * 
 * @param query - Query to hash (will be canonicalized)
 * @returns SHA-256 hex digest
 */
export async function hashCanonicalQuery(query: Partial<CanonicalQuery>): Promise<string> {
  const canonical = canonicalize(query);
  const serialized = serializeCanonical(canonical);
  
  const encoder = new TextEncoder();
  const data = encoder.encode(serialized);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}
