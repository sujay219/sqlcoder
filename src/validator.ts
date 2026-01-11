/**
 * Validator Module
 * 
 * Provides JSON Schema validation using ajv for canonical query structure.
 */

import Ajv from 'ajv';
import { canonicalQuerySchema } from './schema';
import { CanonicalQuery, ValidationResult } from './types';

const ajv = new Ajv({ allErrors: true, strict: true });
const validate = ajv.compile(canonicalQuerySchema);

/**
 * Validates a canonical query against the JSON Schema.
 * 
 * @param input - The query object to validate
 * @returns ValidationResult with validity status and error messages
 */
export function validateCanonicalQuery(input: unknown): ValidationResult {
  const valid = validate(input);
  
  if (valid) {
    return {
      valid: true,
      errors: []
    };
  }
  
  const errors = validate.errors?.map(err => {
    const path = err.instancePath || 'root';
    return `${path}: ${err.message}`;
  }) || [];
  
  return {
    valid: false,
    errors
  };
}

/**
 * Type guard to check if input is a valid canonical query.
 * Throws if validation fails.
 */
export function assertCanonicalQuery(input: unknown): asserts input is CanonicalQuery {
  const result = validateCanonicalQuery(input);
  if (!result.valid) {
    throw new Error(`Invalid canonical query: ${result.errors.join(', ')}`);
  }
}
