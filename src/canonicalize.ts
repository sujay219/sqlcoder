/**
 * Canonicalization Module
 * 
 * Converts queries to canonical form with deterministic ordering and normalization.
 */

import { CanonicalQuery, JoinClause, WhereCondition, HavingCondition, OrderByClause } from './types';

/**
 * Normalizes an identifier to lowercase.
 */
function normalizeIdentifier(id: string): string {
  return id.toLowerCase().trim();
}

/**
 * Sorts object keys lexicographically and returns a new object.
 */
function sortObjectKeys<T extends Record<string, any>>(obj: T): T {
  const sorted: any = {};
  const keys = Object.keys(obj).sort();
  for (const key of keys) {
    const value = obj[key];
    if (value !== null && typeof value === 'object' && !Array.isArray(value)) {
      sorted[key] = sortObjectKeys(value);
    } else if (Array.isArray(value)) {
      sorted[key] = value.map(item => 
        typeof item === 'object' && item !== null ? sortObjectKeys(item) : item
      );
    } else {
      sorted[key] = value;
    }
  }
  return sorted as T;
}

/**
 * Deterministic comparator for join clauses.
 * Orders by: type, table, alias
 */
function compareJoins(a: JoinClause, b: JoinClause): number {
  if (a.type !== b.type) return a.type.localeCompare(b.type);
  if (a.table !== b.table) return a.table.localeCompare(b.table);
  const aAlias = a.alias || '';
  const bAlias = b.alias || '';
  return aAlias.localeCompare(bAlias);
}

/**
 * Deterministic comparator for where conditions.
 * Orders by: left, op, right (converted to string)
 */
function compareWhereConditions(a: WhereCondition, b: WhereCondition): number {
  if (a.left !== b.left) return a.left.localeCompare(b.left);
  if (a.op !== b.op) return a.op.localeCompare(b.op);
  const aRight = String(a.right);
  const bRight = String(b.right);
  return aRight.localeCompare(bRight);
}

/**
 * Deterministic comparator for having conditions.
 */
function compareHavingConditions(a: HavingCondition, b: HavingCondition): number {
  if (a.left !== b.left) return a.left.localeCompare(b.left);
  if (a.op !== b.op) return a.op.localeCompare(b.op);
  const aRight = String(a.right);
  const bRight = String(b.right);
  return aRight.localeCompare(bRight);
}

/**
 * Deterministic comparator for order by clauses.
 */
function compareOrderBy(a: OrderByClause, b: OrderByClause): number {
  if (a.expr !== b.expr) return a.expr.localeCompare(b.expr);
  return a.direction.localeCompare(b.direction);
}

/**
 * Canonicalizes a query by normalizing identifiers, sorting keys and arrays.
 * 
 * @param input - A query object (may be partially normalized)
 * @returns Fully canonical query with deterministic ordering
 */
export function canonicalize(input: Partial<CanonicalQuery>): CanonicalQuery {
  // Normalize select items
  const select = (input.select || []).map(item => ({
    alias: item.alias ? normalizeIdentifier(item.alias) : null,
    expr: normalizeIdentifier(item.expr)
  }));

  // Normalize from clause
  const from = {
    alias: input.from?.alias ? normalizeIdentifier(input.from.alias) : null,
    table: normalizeIdentifier(input.from?.table || '')
  };

  // Normalize and sort joins
  const joins = (input.joins || [])
    .map(join => {
      const normalized: JoinClause = {
        alias: join.alias ? normalizeIdentifier(join.alias) : null,
        on: join.on.map(cond => ({
          left: normalizeIdentifier(cond.left),
          op: cond.op,
          right: normalizeIdentifier(cond.right)
        })).sort((a, b) => {
          if (a.left !== b.left) return a.left.localeCompare(b.left);
          return a.right.localeCompare(b.right);
        }),
        table: normalizeIdentifier(join.table),
        type: join.type
      };
      return normalized;
    })
    .sort(compareJoins);

  // Normalize and sort where conditions
  const where = (input.where || [])
    .map(cond => ({
      left: normalizeIdentifier(cond.left),
      op: cond.op,
      right: typeof cond.right === 'string' ? normalizeIdentifier(cond.right) : cond.right
    }))
    .sort(compareWhereConditions);

  // Normalize and sort group_by
  const group_by = (input.group_by || [])
    .map(normalizeIdentifier)
    .sort();

  // Normalize and sort having
  const having = (input.having || [])
    .map(cond => ({
      left: normalizeIdentifier(cond.left),
      op: cond.op,
      right: cond.right
    }))
    .sort(compareHavingConditions);

  // Normalize and sort order_by (preserve semantic order - do NOT sort)
  const order_by = (input.order_by || []).map(clause => ({
    direction: clause.direction,
    expr: normalizeIdentifier(clause.expr)
  }));

  const canonical: CanonicalQuery = {
    version: 1,
    select,
    from,
    joins,
    where,
    group_by,
    having,
    order_by,
    limit: input.limit ?? null,
    offset: input.offset ?? null
  };

  // Sort all object keys lexicographically
  return sortObjectKeys(canonical);
}
