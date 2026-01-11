/**
 * Equality Module
 * 
 * Provides structural equality comparison for canonical queries.
 */

import { CanonicalQuery } from './types';
import { canonicalize } from './canonicalize';

/**
 * Deep equality comparison for primitives, objects, and arrays.
 */
function deepEqual(a: any, b: any): boolean {
  // Handle primitives and null
  if (a === b) return true;
  if (a === null || b === null) return false;
  if (typeof a !== typeof b) return false;
  
  // Handle arrays
  if (Array.isArray(a) && Array.isArray(b)) {
    if (a.length !== b.length) return false;
    return a.every((item, index) => deepEqual(item, b[index]));
  }
  
  // Handle objects
  if (typeof a === 'object' && typeof b === 'object') {
    const keysA = Object.keys(a).sort();
    const keysB = Object.keys(b).sort();
    
    if (keysA.length !== keysB.length) return false;
    if (!keysA.every((key, index) => key === keysB[index])) return false;
    
    return keysA.every(key => deepEqual(a[key], b[key]));
  }
  
  return false;
}

/**
 * Checks if two queries are structurally equal after canonicalization.
 * 
 * This function:
 * 1. Canonicalizes both inputs
 * 2. Performs deep structural comparison
 * 3. Returns true only if all fields match exactly
 * 
 * @param a - First query
 * @param b - Second query
 * @returns true if structurally equal, false otherwise
 */
export function areStructurallyEqual(
  a: Partial<CanonicalQuery>,
  b: Partial<CanonicalQuery>
): boolean {
  const canonicalA = canonicalize(a);
  const canonicalB = canonicalize(b);
  
  return deepEqual(canonicalA, canonicalB);
}
