# SQL Canonical Layer

A deterministic, canonical JSON representation system for SQL queries. Ensures structurally identical queries produce identical hashes regardless of formatting, ordering, or case differences.

## Features

✅ **Deterministic Normalization** - Converts queries to canonical form  
✅ **JSON Schema Validation** - Draft-07 compliant validation  
✅ **Structural Equality** - Compare queries by structure, not text  
✅ **Stable Hashing** - SHA-256 hashing with guaranteed stability  
✅ **Pure Logic** - No database access, no LLM calls  

## Installation

```bash
npm install
```

## Build

```bash
npm run build
```

## Test

```bash
npm test
```

## Usage

### Import

```typescript
import {
  canonicalize,
  validateCanonicalQuery,
  areStructurallyEqual,
  hashCanonicalQuery,
  CanonicalQuery
} from './src/index';
```

### Canonicalize a Query

```typescript
const query = {
  select: [{ expr: 'USERS.NAME', alias: 'UserName' }],
  from: { table: 'USERS', alias: 'u' },
  where: [
    { left: 'users.age', op: '>', right: 18 },
    { left: 'users.active', op: '=', right: true }
  ]
};

const canonical = canonicalize(query);
// All identifiers normalized to lowercase
// WHERE conditions sorted deterministically
// Keys sorted lexicographically
```

### Validate a Query

```typescript
const result = validateCanonicalQuery(canonical);

if (result.valid) {
  console.log('Query is valid');
} else {
  console.error('Validation errors:', result.errors);
}
```

### Check Structural Equality

```typescript
const query1 = {
  select: [{ expr: 'name', alias: null }],
  from: { table: 'users', alias: null },
  where: [
    { left: 'age', op: '>', right: 18 },
    { left: 'active', op: '=', right: true }
  ]
};

const query2 = {
  select: [{ expr: 'NAME', alias: null }],
  from: { table: 'USERS', alias: null },
  where: [
    { left: 'ACTIVE', op: '=', right: true },
    { left: 'AGE', op: '>', right: 18 }
  ]
};

// Returns true - structurally identical despite formatting
const isEqual = areStructurallyEqual(query1, query2);
```

### Generate Stable Hash

```typescript
const query = {
  select: [{ expr: 'customers.name', alias: 'customer' }],
  from: { table: 'customers', alias: null }
};

const hash = hashCanonicalQuery(query);
// Returns: "a1b2c3d4..." (SHA-256 hex digest)

// Same query, different formatting - same hash
const query2 = {
  select: [{ expr: 'CUSTOMERS.NAME', alias: 'CUSTOMER' }],
  from: { table: 'CUSTOMERS', alias: null }
};

const hash2 = hashCanonicalQuery(query2);
// hash === hash2 ✓
```

## Canonical Query Schema

```typescript
{
  "version": 1,
  "select": [
    { "expr": "table.column | agg(column)", "alias": string | null }
  ],
  "from": { "table": string, "alias": string | null },
  "joins": [
    {
      "type": "inner | left | right | full",
      "table": string,
      "alias": string | null,
      "on": [
        { "left": "table.col", "op": "=", "right": "table.col" }
      ]
    }
  ],
  "where": [
    {
      "left": "table.col",
      "op": "= | > | < | >= | <= | in | !=",
      "right": "value | table.col"
    }
  ],
  "group_by": ["table.col"],
  "having": [
    {
      "left": "agg(column)",
      "op": "> | < | = | >= | <= | !=",
      "right": value
    }
  ],
  "order_by": [
    { "expr": "table.col | agg(column)", "direction": "asc | desc" }
  ],
  "limit": number | null,
  "offset": number | null
}
```

## Normalization Rules

1. **Identifier Normalization**: All table names, column names, and aliases converted to lowercase
2. **Key Ordering**: Object keys sorted lexicographically
3. **Array Ordering**: Arrays sorted deterministically where order is not semantically meaningful:
   - `joins`: Sorted by type, table, alias
   - `where`: Sorted by left, op, right
   - `group_by`: Sorted alphabetically
   - `having`: Sorted by left, op, right
   - `order_by`: **NOT sorted** (semantic order preserved)
4. **Null Handling**: All optional fields explicitly set to `null`
5. **No Undefined**: No `undefined` values allowed

## Testing

The test suite proves:

- ✅ Different SQL formatting → same hash
- ✅ Reordered WHERE conditions → same hash
- ✅ Reordered GROUP BY → same hash
- ✅ Alias differences normalized correctly
- ✅ Semantically different queries → different hashes
- ✅ ORDER BY preserves semantic order
- ✅ Hash stability across multiple runs

Run tests:

```bash
npm test
```

Watch mode:

```bash
npm run test:watch
```

## Architecture

```
src/
├── types.ts          # TypeScript type definitions
├── schema.ts         # JSON Schema (Draft-07)
├── validator.ts      # ajv-based validation
├── canonicalize.ts   # Normalization logic
├── equality.ts       # Structural comparison
├── hash.ts          # SHA-256 hashing
├── index.ts         # Public API
└── __tests__/
    └── canonical.test.ts  # Comprehensive test suite
```

## Design Principles

- **Deterministic**: Same structure always produces same output
- **No Magic**: Explicit normalization rules, no heuristics
- **Pure Functions**: No side effects, no external dependencies
- **Type Safe**: Full TypeScript type coverage
- **Testable**: Comprehensive test suite with edge cases

## Constraints

- No SQL parsing (assumes input follows canonical schema)
- No database access
- No LLM calls
- Pure deterministic logic only

## License

MIT
