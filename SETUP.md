# Quick Setup Guide

## Installation

1. Install dependencies:
```bash
npm install
```

2. Build the TypeScript project:
```bash
npm run build
```

3. Run tests:
```bash
npm test
```

## Running the Example

After building, you can run the example:

```bash
node dist/example.js
```

Or with ts-node:

```bash
npx ts-node example.ts
```

## Project Structure

```
sqlcoder/
├── src/
│   ├── types.ts              # Type definitions
│   ├── schema.ts             # JSON Schema
│   ├── validator.ts          # Validation logic
│   ├── canonicalize.ts       # Canonicalization
│   ├── equality.ts           # Structural comparison
│   ├── hash.ts              # SHA-256 hashing
│   ├── index.ts             # Public API
│   └── __tests__/
│       └── canonical.test.ts # Test suite
├── package.json
├── tsconfig.json
├── jest.config.js
├── example.ts               # Usage examples
├── CANONICAL_README.md      # Full documentation
└── SETUP.md                 # This file
```

## Quick API Reference

```typescript
// Import
import {
  canonicalize,
  validateCanonicalQuery,
  areStructurallyEqual,
  hashCanonicalQuery
} from './src/index';

// Canonicalize a query
const canonical = canonicalize(query);

// Validate
const result = validateCanonicalQuery(canonical);

// Compare
const isEqual = areStructurallyEqual(query1, query2);

// Hash
const hash = hashCanonicalQuery(query);
```

## Key Features Delivered

✅ Canonical JSON Schema with lexicographic key ordering  
✅ JSON Schema (Draft-07) validator using ajv  
✅ Deterministic array sorting (except ORDER BY)  
✅ Identifier normalization to lowercase  
✅ Structural equality comparison  
✅ Stable SHA-256 hashing  
✅ Comprehensive test suite  
✅ Full TypeScript type safety  
✅ Zero external dependencies (except ajv for validation)  

## Testing Coverage

The test suite validates:
- Schema validation correctness
- Identifier normalization
- Key and array sorting
- WHERE condition reordering → same hash
- GROUP BY reordering → same hash
- ORDER BY preservation (no sorting)
- Different operators → different hashes
- Case insensitivity
- Hash stability across multiple runs
- Complex queries with all features

## Notes

- This is a pure TypeScript implementation
- No SQL parsing - assumes input follows canonical schema
- No database access
- No LLM calls
- Pure deterministic logic only
- ORDER BY order is semantically meaningful and NOT sorted
- All other arrays are sorted deterministically
