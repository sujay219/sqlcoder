/**
 * Canonical Layer - Main Entry Point
 * 
 * Exports all public APIs for the canonical layer.
 */

export { CanonicalQuery, ValidationResult } from './types';
export { canonicalize } from './canonicalize';
export { validateCanonicalQuery, assertCanonicalQuery } from './validator';
export { areStructurallyEqual } from './equality';
export { hashCanonicalQuery } from './hash';
export { canonicalQuerySchema } from './schema';
