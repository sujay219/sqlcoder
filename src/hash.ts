/**
 * Hashing Module
 * 
 * Provides stable SHA-256 hashing for canonical queries.
 */

import { createHash } from 'crypto';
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
export function hashCanonicalQuery(query: Partial<CanonicalQuery>): string {
  const canonical = canonicalize(query);
  const serialized = serializeCanonical(canonical);
  
  const hash = createHash('sha256');
  hash.update(serialized, 'utf8');
  
  return hash.digest('hex');
}
