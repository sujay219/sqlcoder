import {
  GrammarError,
  UnsupportedFeatureError,
  AmbiguousQueryError
} from './errors';
import {
  Condition,
  Literal,
  Operator,
  QueryAST,
  SelectAggregate,
  SelectColumn,
  SelectItem
} from './grammar';

type TokenType =
  | 'keyword'
  | 'identifier'
  | 'number'
  | 'string'
  | 'comma'
  | 'lparen'
  | 'rparen'
  | 'operator';

interface Token {
  type: TokenType;
  value: string;
}

const KEYWORDS = new Set([
  'SELECT',
  'FROM',
  'WHERE',
  'GROUP',
  'BY',
  'ORDER',
  'ASC',
  'DESC',
  'LIMIT',
  'AND',
  'OR',
  'JOIN',
  'ON',
  'HAVING'
]);

const AGG_FUNCS = new Set(['COUNT', 'SUM', 'AVG', 'MIN', 'MAX']);

function tokenize(sql: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;

  const isIdentChar = (ch: string) => /[A-Za-z0-9_.]/.test(ch);

  while (i < sql.length) {
    const ch = sql[i];

    if (/\s/.test(ch)) {
      i++;
      continue;
    }

    if (ch === ',') {
      tokens.push({ type: 'comma', value: ',' });
      i++;
      continue;
    }

    if (ch === '(') {
      tokens.push({ type: 'lparen', value: '(' });
      i++;
      continue;
    }

    if (ch === ')') {
      tokens.push({ type: 'rparen', value: ')' });
      i++;
      continue;
    }

    if (ch === '\'' ) {
      let j = i + 1;
      let content = '';
      while (j < sql.length && sql[j] !== '\'') {
        content += sql[j];
        j++;
      }
      if (j >= sql.length) {
        throw new GrammarError('Unterminated string literal');
      }
      tokens.push({ type: 'string', value: content });
      i = j + 1;
      continue;
    }

    if (/[0-9]/.test(ch)) {
      let j = i;
      while (j < sql.length && /[0-9.]/.test(sql[j])) j++;
      tokens.push({ type: 'number', value: sql.slice(i, j) });
      i = j;
      continue;
    }

    if (ch === '>' || ch === '<' || ch === '!' || ch === '=') {
      let op = ch;
      if (sql[i + 1] === '=' || (ch === '<' && sql[i + 1] === '>')) {
        op += sql[i + 1];
        i++;
      }
      tokens.push({ type: 'operator', value: op });
      i++;
      continue;
    }

    if (isIdentChar(ch)) {
      let j = i;
      while (j < sql.length && isIdentChar(sql[j])) j++;
      const raw = sql.slice(i, j);
      const upper = raw.toUpperCase();
      if (KEYWORDS.has(upper)) {
        tokens.push({ type: 'keyword', value: upper });
      } else {
        tokens.push({ type: 'identifier', value: raw });
      }
      i = j;
      continue;
    }

    throw new GrammarError(`Unexpected character '${ch}'`);
  }

  return tokens;
}

function expectKeyword(tokens: Token[], idx: number, keyword: string): number {
  const token = tokens[idx];
  if (!token || token.type !== 'keyword' || token.value !== keyword) {
    throw new GrammarError(`Expected keyword ${keyword}`);
  }
  return idx + 1;
}

function expectToken(tokens: Token[], idx: number, type: TokenType): { next: number; value: string } {
  const token = tokens[idx];
  if (!token || token.type !== type) {
    throw new GrammarError(`Expected ${type}`);
  }
  return { next: idx + 1, value: token.value };
}

function parseIdentifier(tokens: Token[], idx: number): { next: number; value: string } {
  const token = tokens[idx];
  if (!token || token.type !== 'identifier') {
    throw new GrammarError('Expected identifier');
  }
  return { next: idx + 1, value: token.value };
}

function parseSelectItem(tokens: Token[], idx: number): { next: number; item: SelectItem } {
  const token = tokens[idx];
  if (!token) throw new GrammarError('Unexpected end of input in SELECT list');

  // Check if this is a function call (identifier followed by '(')
  if (token.type === 'identifier') {
    const nextToken = tokens[idx + 1];
    if (nextToken && nextToken.type === 'lparen') {
      const funcName = token.value.toUpperCase();
      
      // Check if it's an allowed aggregate function
      if (AGG_FUNCS.has(funcName)) {
        const func = token.value.toLowerCase() as SelectAggregate['func'];
        let cursor = idx + 1;
        cursor = expectToken(tokens, cursor, 'lparen').next;
        const column = parseIdentifier(tokens, cursor);
        cursor = column.next;
        cursor = expectToken(tokens, cursor, 'rparen').next;
        return {
          next: cursor,
          item: { kind: 'aggregate', func, column: column.value }
        };
      } else {
        // Function is not in the allowlist
        throw new UnsupportedFeatureError(`Function ${token.value} is not supported`);
      }
    }
    
    // Regular column reference
    return {
      next: idx + 1,
      item: { kind: 'column', name: token.value }
    };
  }

  throw new UnsupportedFeatureError('Only columns or allowed aggregates are supported in SELECT');
}

function parseSelectItemOld(tokens: Token[], idx: number): { next: number; item: SelectItem } {
  const token = tokens[idx];
  if (!token) throw new GrammarError('Unexpected end of input in SELECT list');

  if (token.type === 'identifier' && AGG_FUNCS.has(token.value.toUpperCase())) {
    const func = token.value.toLowerCase() as SelectAggregate['func'];
    let cursor = idx + 1;
    cursor = expectToken(tokens, cursor, 'lparen').next;
    const column = parseIdentifier(tokens, cursor);
    cursor = column.next;
    cursor = expectToken(tokens, cursor, 'rparen').next;
    return {
      next: cursor,
      item: { kind: 'aggregate', func, column: column.value }
    };
  }

  if (token.type === 'identifier') {
    return {
      next: idx + 1,
      item: { kind: 'column', name: token.value }
    };
  }

  throw new UnsupportedFeatureError('Only columns or allowed aggregates are supported in SELECT');
}

function parseSelectList(tokens: Token[], idx: number): { next: number; items: SelectItem[] } {
  const items: SelectItem[] = [];
  let cursor = idx;
  while (true) {
    const parsed = parseSelectItem(tokens, cursor);
    items.push(parsed.item);
    cursor = parsed.next;

    const nextToken = tokens[cursor];
    if (nextToken && nextToken.type === 'comma') {
      cursor++;
      continue;
    }
    break;
  }
  return { next: cursor, items };
}

function parseFrom(tokens: Token[], idx: number): { next: number; table: string } {
  let cursor = expectKeyword(tokens, idx, 'FROM');
  const table = parseIdentifier(tokens, cursor);
  cursor = table.next;
  const extra = tokens[cursor];
  if (extra && extra.type === 'identifier') {
    throw new UnsupportedFeatureError('Table aliases or multiple tables are not supported');
  }
  return { next: cursor, table: table.value };
}

function parseLiteral(token: Token): Literal {
  if (token.type === 'number') return Number(token.value);
  if (token.type === 'string') return token.value;
  throw new GrammarError('Expected literal');
}

function parseCondition(tokens: Token[], idx: number): { next: number; condition: Condition } {
  const left = parseIdentifier(tokens, idx);
  let cursor = left.next;

  const opToken = tokens[cursor];
  if (!opToken || opToken.type !== 'operator') {
    throw new GrammarError('Expected operator in WHERE clause');
  }
  const op = opToken.value as Operator;
  if (!['=', '!=', '>', '<', '>=', '<='].includes(op)) {
    throw new UnsupportedFeatureError(`Unsupported operator ${op}`);
  }
  cursor++;

  const literalToken = tokens[cursor];
  if (!literalToken) throw new GrammarError('Expected literal in WHERE clause');
  const right = parseLiteral(literalToken);
  cursor++;

  return {
    next: cursor,
    condition: {
      left: left.value,
      op,
      right
    }
  };
}

function parseWhere(tokens: Token[], idx: number): { next: number; conditions: Condition[] } {
  const token = tokens[idx];
  if (!token || token.type !== 'keyword' || token.value !== 'WHERE') {
    return { next: idx, conditions: [] };
  }

  let cursor = idx + 1;
  const conditions: Condition[] = [];
  while (true) {
    const parsed = parseCondition(tokens, cursor);
    conditions.push(parsed.condition);
    cursor = parsed.next;

    const nextToken = tokens[cursor];
    if (nextToken && nextToken.type === 'keyword') {
      if (nextToken.value === 'AND') {
        cursor++;
        continue;
      }
      if (nextToken.value === 'OR') {
        throw new UnsupportedFeatureError('OR conditions are not supported');
      }
    }
    break;
  }

  return { next: cursor, conditions };
}

function parseGroupBy(tokens: Token[], idx: number): { next: number; columns: string[] } {
  const token = tokens[idx];
  if (!token || token.type !== 'keyword' || token.value !== 'GROUP') {
    return { next: idx, columns: [] };
  }
  let cursor = expectKeyword(tokens, idx, 'GROUP');
  cursor = expectKeyword(tokens, cursor, 'BY');

  const columns: string[] = [];
  while (true) {
    const col = parseIdentifier(tokens, cursor);
    columns.push(col.value);
    cursor = col.next;

    const nextToken = tokens[cursor];
    if (nextToken && nextToken.type === 'comma') {
      cursor++;
      continue;
    }
    break;
  }

  return { next: cursor, columns };
}

function parseOrderBy(tokens: Token[], idx: number): { next: number; order: { column: string; direction: 'asc' | 'desc' }[] } {
  const token = tokens[idx];
  if (!token || token.type !== 'keyword' || token.value !== 'ORDER') {
    return { next: idx, order: [] };
  }

  let cursor = expectKeyword(tokens, idx, 'ORDER');
  cursor = expectKeyword(tokens, cursor, 'BY');
  const col = parseIdentifier(tokens, cursor);
  cursor = col.next;

  let direction: 'asc' | 'desc' = 'asc';
  const dirToken = tokens[cursor];
  if (dirToken && dirToken.type === 'keyword' && (dirToken.value === 'ASC' || dirToken.value === 'DESC')) {
    direction = dirToken.value.toLowerCase() as 'asc' | 'desc';
    cursor++;
  }

  return {
    next: cursor,
    order: [{ column: col.value, direction }]
  };
}

function parseLimit(tokens: Token[], idx: number): { next: number; limit: number | null } {
  const token = tokens[idx];
  if (!token || token.type !== 'keyword' || token.value !== 'LIMIT') {
    return { next: idx, limit: null };
  }

  const numToken = tokens[idx + 1];
  if (!numToken || numToken.type !== 'number') {
    throw new GrammarError('LIMIT must be followed by a number');
  }
  const value = Number(numToken.value);
  if (!Number.isFinite(value)) throw new GrammarError('Invalid LIMIT value');

  return { next: idx + 2, limit: value };
}

export function parseSqlStrict(sql: string): QueryAST {
  const tokens = tokenize(sql);
  let cursor = expectKeyword(tokens, 0, 'SELECT');

  const selectRes = parseSelectList(tokens, cursor);
  cursor = selectRes.next;

  const fromRes = parseFrom(tokens, cursor);
  cursor = fromRes.next;

  const whereRes = parseWhere(tokens, cursor);
  cursor = whereRes.next;

  const groupRes = parseGroupBy(tokens, cursor);
  cursor = groupRes.next;

  const orderRes = parseOrderBy(tokens, cursor);
  cursor = orderRes.next;

  const limitRes = parseLimit(tokens, cursor);
  cursor = limitRes.next;

  if (cursor !== tokens.length) {
    const leftover = tokens[cursor];
    if (leftover.type === 'keyword') {
      throw new UnsupportedFeatureError(`Unsupported keyword ${leftover.value}`);
    }
    throw new AmbiguousQueryError('Unexpected trailing tokens');
  }

  return {
    select: selectRes.items,
    from: fromRes.table,
    where: whereRes.conditions,
    groupBy: groupRes.columns,
    orderBy: orderRes.order,
    limit: limitRes.limit
  };
}