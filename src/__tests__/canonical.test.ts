/**
 * Comprehensive Test Suite for Canonical Layer
 * 
 * Tests all requirements from Day 1 specification.
 */

import {
  canonicalize,
  validateCanonicalQuery,
  areStructurallyEqual,
  hashCanonicalQuery,
  CanonicalQuery
} from '../index';

describe('Canonical Layer', () => {
  it('should produce identical canonical JSON string for equivalent inputs', () => {
    const q1 = canonicalize({
      select: [{ expr: 'Users.Name', alias: 'N' }],
      from: { table: 'USERS', alias: null }
    });

    const q2 = canonicalize({
      from: { table: 'users', alias: null },
      select: [{ expr: 'users.name', alias: 'n' }]
    });

    expect(JSON.stringify(q1)).toBe(JSON.stringify(q2));
  });

  describe('validateCanonicalQuery', () => {
    it('should validate a correct canonical query', () => {
      const query: CanonicalQuery = {
        version: 1,
        select: [{ expr: 'customers.name', alias: null }],
        from: { table: 'customers', alias: null },
        joins: [],
        where: [],
        group_by: [],
        having: [],
        order_by: [],
        limit: null,
        offset: null
      };
      
      const result = validateCanonicalQuery(query);
      expect(result.valid).toBe(true);
      expect(result.errors).toHaveLength(0);
    });

    it('should reject query with missing required fields', () => {
      const invalid = {
        version: 1,
        select: [{ expr: 'name', alias: null }]
        // missing other required fields
      };
      
      const result = validateCanonicalQuery(invalid);
      expect(result.valid).toBe(false);
      expect(result.errors.length).toBeGreaterThan(0);
    });

    it('should reject query with wrong version', () => {
      const invalid = {
        version: 2,
        select: [],
        from: { table: 'users', alias: null },
        joins: [],
        where: [],
        group_by: [],
        having: [],
        order_by: [],
        limit: null,
        offset: null
      };
      
      const result = validateCanonicalQuery(invalid);
      expect(result.valid).toBe(false);
    });

    it('should reject invalid join type', () => {
      const invalid = {
        version: 1,
        select: [],
        from: { table: 'users', alias: null },
        joins: [
          {
            type: 'outer', // invalid
            table: 'orders',
            alias: null,
            on: []
          }
        ],
        where: [],
        group_by: [],
        having: [],
        order_by: [],
        limit: null,
        offset: null
      };
      
      const result = validateCanonicalQuery(invalid);
      expect(result.valid).toBe(false);
    });
  });

  describe('canonicalize', () => {
    it('should normalize identifiers to lowercase', () => {
      const input = {
        select: [{ expr: 'Customers.NAME', alias: 'CustomerName' }],
        from: { table: 'CUSTOMERS', alias: 'C' }
      };
      
      const canonical = canonicalize(input);
      
      expect(canonical.select[0].expr).toBe('customers.name');
      expect(canonical.select[0].alias).toBe('customername');
      expect(canonical.from.table).toBe('customers');
      expect(canonical.from.alias).toBe('c');
    });

    it('should sort object keys lexicographically', () => {
      const input = {
        select: [{ expr: 'name', alias: 'n' }],
        from: { table: 'users', alias: null }
      };
      
      const canonical = canonicalize(input);
      const keys = Object.keys(canonical);
      const sortedKeys = [...keys].sort();
      
      expect(keys).toEqual(sortedKeys);
    });

    it('should sort WHERE conditions deterministically', () => {
      const input = {
        select: [{ expr: 'name', alias: null }],
        from: { table: 'users', alias: null },
        where: [
          { left: 'users.age', op: '>' as const, right: 18 },
          { left: 'users.active', op: '=' as const, right: true },
          { left: 'users.age', op: '<' as const, right: 65 }
        ]
      };
      
      const canonical = canonicalize(input);
      
      // Should be sorted by left, then op, then right
      expect(canonical.where[0].left).toBe('users.active');
      expect(canonical.where[1].left).toBe('users.age');
      expect(canonical.where[1].op).toBe('<');
      expect(canonical.where[2].left).toBe('users.age');
      expect(canonical.where[2].op).toBe('>');
    });

    it('should sort GROUP BY columns alphabetically', () => {
      const input = {
        select: [{ expr: 'count(*)', alias: 'cnt' }],
        from: { table: 'orders', alias: null },
        group_by: ['region', 'country', 'city']
      };
      
      const canonical = canonicalize(input);
      
      expect(canonical.group_by).toEqual(['city', 'country', 'region']);
    });

    it('should sort JOINs deterministically', () => {
      const input = {
        select: [{ expr: 'u.name', alias: null }],
        from: { table: 'users', alias: 'u' },
        joins: [
          {
            type: 'left' as const,
            table: 'profiles',
            alias: 'p',
            on: [{ left: 'u.id', op: '=' as const, right: 'p.user_id' }]
          },
          {
            type: 'inner' as const,
            table: 'orders',
            alias: 'o',
            on: [{ left: 'u.id', op: '=' as const, right: 'o.user_id' }]
          }
        ]
      };
      
      const canonical = canonicalize(input);
      
      // Should be sorted by type (inner before left), then table
      expect(canonical.joins[0].type).toBe('inner');
      expect(canonical.joins[0].table).toBe('orders');
      expect(canonical.joins[1].type).toBe('left');
      expect(canonical.joins[1].table).toBe('profiles');
    });

    it('should NOT sort ORDER BY (semantic order matters)', () => {
      const input = {
        select: [{ expr: 'name', alias: null }],
        from: { table: 'users', alias: null },
        order_by: [
          { expr: 'last_name', direction: 'asc' as const },
          { expr: 'first_name', direction: 'asc' as const },
          { expr: 'age', direction: 'desc' as const }
        ]
      };
      
      const canonical = canonicalize(input);
      
      // Order should be preserved
      expect(canonical.order_by[0].expr).toBe('last_name');
      expect(canonical.order_by[1].expr).toBe('first_name');
      expect(canonical.order_by[2].expr).toBe('age');
    });

    it('should handle null values explicitly', () => {
      const input = {
        select: [{ expr: 'name', alias: undefined as any }],
        from: { table: 'users', alias: undefined as any },
        limit: undefined,
        offset: undefined
      };
      
      const canonical = canonicalize(input);
      
      expect(canonical.select[0].alias).toBeNull();
      expect(canonical.from.alias).toBeNull();
      expect(canonical.limit).toBeNull();
      expect(canonical.offset).toBeNull();
    });
  });

  describe('areStructurallyEqual', () => {
    it('should return true for identical queries', () => {
      const query1 = {
        select: [{ expr: 'name', alias: null }],
        from: { table: 'users', alias: null }
      };
      
      const query2 = {
        select: [{ expr: 'name', alias: null }],
        from: { table: 'users', alias: null }
      };
      
      expect(areStructurallyEqual(query1, query2)).toBe(true);
    });

    it('should return true for queries with different formatting', () => {
      const query1 = {
        select: [{ expr: 'USERS.NAME', alias: 'UserName' }],
        from: { table: 'USERS', alias: 'U' }
      };
      
      const query2 = {
        select: [{ expr: 'users.name', alias: 'username' }],
        from: { table: 'users', alias: 'u' }
      };
      
      expect(areStructurallyEqual(query1, query2)).toBe(true);
    });

    it('should return true for queries with reordered WHERE conditions', () => {
      const query1 = {
        select: [{ expr: 'name', alias: null }],
        from: { table: 'users', alias: null },
        where: [
          { left: 'age', op: '>' as const, right: 18 },
          { left: 'active', op: '=' as const, right: true }
        ]
      };
      
      const query2 = {
        select: [{ expr: 'name', alias: null }],
        from: { table: 'users', alias: null },
        where: [
          { left: 'active', op: '=' as const, right: true },
          { left: 'age', op: '>' as const, right: 18 }
        ]
      };
      
      expect(areStructurallyEqual(query1, query2)).toBe(true);
    });

    it('should return false for semantically different queries', () => {
      const query1 = {
        select: [{ expr: 'name', alias: null }],
        from: { table: 'users', alias: null }
      };
      
      const query2 = {
        select: [{ expr: 'email', alias: null }],
        from: { table: 'users', alias: null }
      };
      
      expect(areStructurallyEqual(query1, query2)).toBe(false);
    });

    it('should return false for different WHERE operators', () => {
      const query1 = {
        select: [{ expr: 'name', alias: null }],
        from: { table: 'users', alias: null },
        where: [{ left: 'age', op: '>' as const, right: 18 }]
      };
      
      const query2 = {
        select: [{ expr: 'name', alias: null }],
        from: { table: 'users', alias: null },
        where: [{ left: 'age', op: '>=' as const, right: 18 }]
      };
      
      expect(areStructurallyEqual(query1, query2)).toBe(false);
    });

    it('should return false for different JOIN types', () => {
      const query1 = {
        select: [{ expr: 'u.name', alias: null }],
        from: { table: 'users', alias: 'u' },
        joins: [
          {
            type: 'inner' as const,
            table: 'orders',
            alias: 'o',
            on: [{ left: 'u.id', op: '=' as const, right: 'o.user_id' }]
          }
        ]
      };
      
      const query2 = {
        select: [{ expr: 'u.name', alias: null }],
        from: { table: 'users', alias: 'u' },
        joins: [
          {
            type: 'left' as const,
            table: 'orders',
            alias: 'o',
            on: [{ left: 'u.id', op: '=' as const, right: 'o.user_id' }]
          }
        ]
      };
      
      expect(areStructurallyEqual(query1, query2)).toBe(false);
    });
  });

  describe('hashCanonicalQuery', () => {
    it('should produce stable hashes for identical queries', async () => {
      const query = {
        select: [{ expr: 'name', alias: null }],
        from: { table: 'users', alias: null }
      };
      
      const hash1 = await hashCanonicalQuery(query);
      const hash2 = await hashCanonicalQuery(query);
      
      expect(hash1).toBe(hash2);
      expect(hash1).toMatch(/^[a-f0-9]{64}$/); // SHA-256 hex
    });

    it('should produce same hash for differently formatted identical queries', async () => {
      const query1 = {
        select: [{ expr: 'USERS.NAME', alias: 'N' }],
        from: { table: 'USERS', alias: null }
      };
      
      const query2 = {
        select: [{ expr: 'users.name', alias: 'n' }],
        from: { table: 'users', alias: null }
      };
      
      const hash1 = await hashCanonicalQuery(query1);
      const hash2 = await hashCanonicalQuery(query2);
      
      expect(hash1).toBe(hash2);
    });

    it('should produce same hash for queries with reordered WHERE conditions', async() => {
      const query1 = {
        select: [{ expr: 'name', alias: null }],
        from: { table: 'users', alias: null },
        where: [
          { left: 'age', op: '>' as const, right: 18 },
          { left: 'active', op: '=' as const, right: true }
        ]
      };
      
      const query2 = {
        select: [{ expr: 'name', alias: null }],
        from: { table: 'users', alias: null },
        where: [
          { left: 'active', op: '=' as const, right: true },
          { left: 'age', op: '>' as const, right: 18 }
        ]
      };
      
      const hash1 = await hashCanonicalQuery(query1);
      const hash2 = await hashCanonicalQuery(query2);
      
      expect(hash1).toBe(hash2);
    });

    it('should produce same hash for queries with reordered GROUP BY', async () => {
      const query1 = {
        select: [{ expr: 'count(*)', alias: 'cnt' }],
        from: { table: 'orders', alias: null },
        group_by: ['country', 'region', 'city']
      };
      
      const query2 = {
        select: [{ expr: 'count(*)', alias: 'cnt' }],
        from: { table: 'orders', alias: null },
        group_by: ['city', 'region', 'country']
      };
      
      const hash1 = await hashCanonicalQuery(query1);
      const hash2 = await hashCanonicalQuery(query2);
      
      expect(hash1).toBe(hash2);
    });

    it('should produce different hashes for semantically different queries', async () => {
      const query1 = {
        select: [{ expr: 'name', alias: null }],
        from: { table: 'users', alias: null }
      };
      
      const query2 = {
        select: [{ expr: 'email', alias: null }],
        from: { table: 'users', alias: null }
      };
      
      const hash1 = await hashCanonicalQuery(query1);
      const hash2 = await hashCanonicalQuery(query2);
      
      expect(hash1).not.toBe(hash2);
    });

    it('should produce different hashes for different operators', async () => {
      const query1 = {
        select: [{ expr: 'name', alias: null }],
        from: { table: 'users', alias: null },
        where: [{ left: 'age', op: '>' as const, right: 18 }]
      };
      
      const query2 = {
        select: [{ expr: 'name', alias: null }],
        from: { table: 'users', alias: null },
        where: [{ left: 'age', op: '<' as const, right: 18 }]
      };
      
      const hash1 = await hashCanonicalQuery(query1);
      const hash2 = await hashCanonicalQuery(query2);
      
      expect(hash1).not.toBe(hash2);
    });

    it('should produce different hashes for different limits', async () => {
      const query1 = {
        select: [{ expr: 'name', alias: null }],
        from: { table: 'users', alias: null },
        limit: 10
      };
      
      const query2 = {
        select: [{ expr: 'name', alias: null }],
        from: { table: 'users', alias: null },
        limit: 20
      };
      
      const hash1 = await hashCanonicalQuery(query1);
      const hash2 = await hashCanonicalQuery(query2);
      
      expect(hash1).not.toBe(hash2);
    });

    it('should be stable across multiple runs', async() => {
      const query = {
        select: [
          { expr: 'customers.name', alias: 'customer_name' },
          { expr: 'sum(orders.total)', alias: 'total_spent' }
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
          { left: 'o.status', op: '=' as const, right: 'completed' },
          { left: 'o.date', op: '>=' as const, right: '2024-01-01' }
        ],
        group_by: ['c.id', 'c.name'],
        having: [
          { left: 'sum(orders.total)', op: '>' as const, right: 1000 }
        ],
        order_by: [
          { expr: 'total_spent', direction: 'desc' as const }
        ],
        limit: 100,
        offset: 0
      };
      
      const hashes = new Set();
      for (let i = 0; i < 10; i++) {
        hashes.add(await hashCanonicalQuery(query));
      }
      
      expect(hashes.size).toStrictEqual(1); // All hashes should be identical
    });
  });

  describe('Integration Tests', () => {
    it('should handle complex query with all features', async () => {
      const complexQuery = {
        select: [
          { expr: 'customers.name', alias: 'customer' },
          { expr: 'count(orders.id)', alias: 'order_count' },
          { expr: 'sum(orders.total)', alias: 'revenue' }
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
          { left: 'count(orders.id)', op: '>' as const, right: 5 }
        ],
        order_by: [
          { expr: 'revenue', direction: 'desc' as const },
          { expr: 'customer', direction: 'asc' as const }
        ],
        limit: 50,
        offset: 0
      };
      
      // Should canonicalize without errors
      const canonical = canonicalize(complexQuery);
      
      // Should validate
      const validation = validateCanonicalQuery(canonical);
      expect(validation.valid).toBe(true);
      
      // Should hash consistently
      const hash = await hashCanonicalQuery(complexQuery);
      expect(hash).toMatch(/^[a-f0-9]{64}$/);
      
      // Two instances should be equal and produce same hash
      const hash2 = await hashCanonicalQuery(complexQuery);
      expect(hash).toBe(hash2);
    });

    it('should demonstrate that formatting does not affect hash', async () => {
      // Same query, different casing and spacing implied by different field order
      const query1 = {
        select: [{ expr: 'Users.Name', alias: 'USERNAME' }],
        from: { table: 'USERS', alias: 'U' },
        where: [
          { left: 'Users.Age', op: '>' as const, right: 21 },
          { left: 'Users.Status', op: '=' as const, right: 'active' }
        ]
      };
      
      const query2 = {
        where: [
          { left: 'users.status', op: '=' as const, right: 'active' },
          { left: 'users.age', op: '>' as const, right: 21 }
        ],
        select: [{ expr: 'users.name', alias: 'username' }],
        from: { table: 'users', alias: 'u' }
      };
      
      expect(areStructurallyEqual(query1, query2)).toBe(true);
      expect(await hashCanonicalQuery(query1)).toBe(await hashCanonicalQuery(query2));
    });
  });
});
