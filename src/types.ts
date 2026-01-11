/**
 * Canonical Query Types
 * 
 * Defines the strict type system for canonical SQL query representation.
 * All queries must conform to this structure for deterministic comparison.
 */

export interface CanonicalQuery {
  version: 1;
  select: SelectItem[];
  from: FromClause;
  joins: JoinClause[];
  where: WhereCondition[];
  group_by: string[];
  having: HavingCondition[];
  order_by: OrderByClause[];
  limit: number | null;
  offset: number | null;
}

export interface SelectItem {
  expr: string;
  alias: string | null;
}

export interface FromClause {
  table: string;
  alias: string | null;
}

export interface JoinClause {
  type: 'inner' | 'left' | 'right' | 'full';
  table: string;
  alias: string | null;
  on: JoinCondition[];
}

export interface JoinCondition {
  left: string;
  op: '=';
  right: string;
}

export interface WhereCondition {
  left: string;
  op: '=' | '>' | '<' | '>=' | '<=' | 'in' | '!=';
  right: string | number | boolean | null;
}

export interface HavingCondition {
  left: string;
  op: '>' | '<' | '=' | '>=' | '<=' | '!=';
  right: string | number;
}

export interface OrderByClause {
  expr: string;
  direction: 'asc' | 'desc';
}

export interface ValidationResult {
  valid: boolean;
  errors: string[];
}
