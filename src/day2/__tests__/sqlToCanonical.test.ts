import { parseSqlToCanonical } from '../sqlToCanonical';
import { GrammarError, UnsupportedFeatureError } from '../errors';

describe('parseSqlToCanonical - valid queries', () => {

  it('Function outside allowlist', () => {
    expect(() => parseSqlToCanonical('SELECT now() FROM users')).toThrow(UnsupportedFeatureError);
  });

  it('SELECT * is not allowed', () => {
    expect(() => parseSqlToCanonical('SELECT * FROM users'))
      .toThrow(GrammarError);
  });

  it('SELECT id FROM users', () => {
    const result = parseSqlToCanonical('SELECT id FROM users');
    expect(result.select[0].expr).toBe('id');
    expect(result.from.table).toBe('users');
    expect(result.where).toHaveLength(0);
  });

  it('SELECT COUNT(id) FROM users', () => {
    const result = parseSqlToCanonical('SELECT COUNT(id) FROM users');
    expect(result.select[0].expr).toBe('count(id)');
  });

  it('SELECT name, SUM(amount) FROM orders GROUP BY name', () => {
    const result = parseSqlToCanonical('SELECT name, SUM(amount) FROM orders GROUP BY name');
    expect(result.select.map(s => s.expr)).toEqual(['name', 'sum(amount)']);
    expect(result.group_by).toEqual(['name']);
  });

  it('SELECT id FROM users WHERE age > 18 LIMIT 10', () => {
    const result = parseSqlToCanonical('SELECT id FROM users WHERE age > 18 LIMIT 10');
    expect(result.where[0]).toEqual({ left: 'age', op: '>', right: 18 });
    expect(result.limit).toBe(10);
  });
});

describe('parseSqlToCanonical - invalid queries', () => {
  it('SELECTFROM users', () => {
    expect(() => parseSqlToCanonical('SELECTFROM users')).toThrow(GrammarError);
  });

  it('Table alias not allowed', () => {
    expect(() => parseSqlToCanonical('SELECT id FROM users u')).toThrow(UnsupportedFeatureError);
  });

  it('OR not supported', () => {
    expect(() => parseSqlToCanonical("SELECT id FROM users WHERE age > 18 OR name = 'x'")).toThrow(UnsupportedFeatureError);
  });

  it('JOIN not supported', () => {
    expect(() => parseSqlToCanonical('SELECT id FROM users JOIN orders ON users.id = orders.user_id')).toThrow(UnsupportedFeatureError);
  });


});