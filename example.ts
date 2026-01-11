/**
 * Example Usage of Canonical Layer
 * 
 * Demonstrates all major features with practical examples.
 */

import {
  canonicalize,
  validateCanonicalQuery,
  areStructurallyEqual,
  hashCanonicalQuery,
  CanonicalQuery
} from './src/index';

console.log('=== SQL Canonical Layer Examples ===\n');

// Example 1: Basic Canonicalization
console.log('1. Basic Canonicalization');
console.log('-'.repeat(50));

const query1 = {
  select: [
    { expr: 'CUSTOMERS.NAME', alias: 'CustomerName' },
    { expr: 'Customers.Email', alias: null }
  ],
  from: { table: 'CUSTOMERS', alias: 'C' },
  where: [
    { left: 'C.Active', op: '=' as const, right: true },
    { left: 'C.Age', op: '>' as const, right: 18 }
  ]
};

const canonical1 = canonicalize(query1);
console.log('Input (mixed case):', JSON.stringify(query1, null, 2));
console.log('\nCanonical (normalized):', JSON.stringify(canonical1, null, 2));
console.log('\n');

// Example 2: Validation
console.log('2. Schema Validation');
console.log('-'.repeat(50));

const validQuery: CanonicalQuery = {
  version: 1,
  select: [{ expr: 'users.name', alias: null }],
  from: { table: 'users', alias: null },
  joins: [],
  where: [],
  group_by: [],
  having: [],
  order_by: [],
  limit: null,
  offset: null
};

const validResult = validateCanonicalQuery(validQuery);
console.log('Valid query:', validResult.valid ? '✓ PASS' : '✗ FAIL');

const invalidQuery = {
  version: 2, // Wrong version
  select: [{ expr: 'name' }], // Missing 'alias'
  // Missing required fields
};

const invalidResult = validateCanonicalQuery(invalidQuery);
console.log('Invalid query:', invalidResult.valid ? '✓ PASS' : '✗ FAIL');
console.log('Errors:', invalidResult.errors.slice(0, 3).join('; '));
console.log('\n');

// Example 3: Structural Equality
console.log('3. Structural Equality');
console.log('-'.repeat(50));

const queryA = {
  select: [{ expr: 'Users.Name', alias: 'name' }],
  from: { table: 'USERS', alias: 'u' },
  where: [
    { left: 'u.age', op: '>' as const, right: 21 },
    { left: 'u.active', op: '=' as const, right: true }
  ]
};

const queryB = {
  select: [{ expr: 'users.name', alias: 'NAME' }],
  from: { table: 'users', alias: 'U' },
  where: [
    { left: 'U.Active', op: '=' as const, right: true },
    { left: 'U.AGE', op: '>' as const, right: 21 }
  ]
};

const areEqual = areStructurallyEqual(queryA, queryB);
console.log('Query A and B are structurally equal:', areEqual ? '✓ YES' : '✗ NO');
console.log('(Despite different casing and WHERE order)');
console.log('\n');

// Example 4: Stable Hashing
console.log('4. Stable Hashing');
console.log('-'.repeat(50));

const query2 = {
  select: [
    { expr: 'customers.name', alias: 'customer' },
    { expr: 'sum(orders.total)', alias: 'revenue' }
  ],
  from: { table: 'customers', alias: 'c' },
  joins: [
    {
      type: 'inner' as const,
      table: 'orders',
      alias: 'o',
      on: [{ left: 'c.id', op: '=' as const, right: 'o.customer_id' }]
    }
  ],
  where: [
    { left: 'o.status', op: '=' as const, right: 'completed' }
  ],
  group_by: ['c.id', 'c.name'],
  order_by: [
    { expr: 'revenue', direction: 'desc' as const }
  ],
  limit: 10,
  offset: 0
};

const hash1 = hashCanonicalQuery(query2);
console.log('Hash:', hash1);

// Same query, different formatting
const query2b = {
  select: [
    { expr: 'CUSTOMERS.NAME', alias: 'CUSTOMER' },
    { expr: 'SUM(ORDERS.TOTAL)', alias: 'REVENUE' }
  ],
  from: { table: 'CUSTOMERS', alias: 'C' },
  joins: [
    {
      type: 'inner' as const,
      table: 'ORDERS',
      alias: 'O',
      on: [{ left: 'C.ID', op: '=' as const, right: 'O.CUSTOMER_ID' }]
    }
  ],
  where: [
    { left: 'O.STATUS', op: '=' as const, right: 'completed' }
  ],
  group_by: ['c.name', 'c.id'], // Different order
  order_by: [
    { expr: 'REVENUE', direction: 'desc' as const }
  ],
  limit: 10,
  offset: 0
};

const hash2 = hashCanonicalQuery(query2b);
console.log('Hash (reformatted):', hash2);
console.log('Hashes match:', hash1 === hash2 ? '✓ YES' : '✗ NO');
console.log('\n');

// Example 5: Complex Query
console.log('5. Complex Query with All Features');
console.log('-'.repeat(50));

const complexQuery = {
  select: [
    { expr: 'customers.name', alias: 'customer' },
    { expr: 'count(orders.id)', alias: 'order_count' },
    { expr: 'sum(orders.total)', alias: 'revenue' },
    { expr: 'avg(orders.total)', alias: 'avg_order' }
  ],
  from: { table: 'customers', alias: 'c' },
  joins: [
    {
      type: 'left' as const,
      table: 'orders',
      alias: 'o',
      on: [
        { left: 'c.id', op: '=' as const, right: 'o.customer_id' }
      ]
    },
    {
      type: 'inner' as const,
      table: 'products',
      alias: 'p',
      on: [
        { left: 'o.product_id', op: '=' as const, right: 'p.id' }
      ]
    }
  ],
  where: [
    { left: 'c.active', op: '=' as const, right: true },
    { left: 'o.date', op: '>=' as const, right: '2024-01-01' },
    { left: 'p.category', op: '=' as const, right: 'electronics' }
  ],
  group_by: ['c.id', 'c.name'],
  having: [
    { left: 'count(orders.id)', op: '>' as const, right: 5 },
    { left: 'sum(orders.total)', op: '>' as const, right: 1000 }
  ],
  order_by: [
    { expr: 'revenue', direction: 'desc' as const },
    { expr: 'customer', direction: 'asc' as const }
  ],
  limit: 50,
  offset: 0
};

const canonical = canonicalize(complexQuery);
const validation = validateCanonicalQuery(canonical);
const hash = hashCanonicalQuery(complexQuery);

console.log('Canonical query created: ✓');
console.log('Validation:', validation.valid ? '✓ PASS' : '✗ FAIL');
console.log('Hash:', hash.substring(0, 16) + '...');
console.log('\nCanonical structure:');
console.log(JSON.stringify(canonical, null, 2));

console.log('\n=== All Examples Complete ===');
