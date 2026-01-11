export type Operator = '=' | '!=' | '>' | '<' | '>=' | '<=';

export interface SelectColumn {
  kind: 'column';
  name: string;
}

export interface SelectAggregate {
  kind: 'aggregate';
  func: 'count' | 'sum' | 'avg' | 'min' | 'max';
  column: string;
}

export type SelectItem = SelectColumn | SelectAggregate;

export type Literal = number | string;

export interface Condition {
  left: string;
  op: Operator;
  right: Literal;
}

export interface QueryAST {
  select: SelectItem[];
  from: string;
  where: Condition[];
  groupBy: string[];
  orderBy: { column: string; direction: 'asc' | 'desc' }[];
  limit: number | null;
}