import { CanonicalQuery } from '../types';
import { parseSqlStrict } from './parser';

function normalizeIdentifier(id: string): string {
  return id.toLowerCase();
}

export function parseSqlToCanonical(sql: string): CanonicalQuery {
  const ast = parseSqlStrict(sql);

  const select = ast.select.map(item => {
    if (item.kind === 'column') {
      return { expr: normalizeIdentifier(item.name), alias: null };
    }
    return {
      expr: `${item.func}(${normalizeIdentifier(item.column)})`,
      alias: null
    };
  });

  const where = ast.where.map(cond => ({
    left: normalizeIdentifier(cond.left),
    op: cond.op,
    right: cond.right
  }));

  const group_by = ast.groupBy.map(normalizeIdentifier);

  const order_by = ast.orderBy.map(o => ({
    expr: normalizeIdentifier(o.column),
    direction: o.direction
  }));

  const canonical: CanonicalQuery = {
    version: 1,
    select,
    from: {
      table: normalizeIdentifier(ast.from),
      alias: null
    },
    joins: [],
    where,
    group_by,
    having: [],
    order_by,
    limit: ast.limit ?? null,
    offset: null
  };

  return canonical;
}