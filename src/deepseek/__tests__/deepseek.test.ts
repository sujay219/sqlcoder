/**
 * Tests for DeepSeek → Canonical adapter
 */

import {
  buildDeepSeekCanonicalPrompt,
  generateCanonicalFromNL,
  safeParseJSON,
  DeepSeekAdapterError
} from '../index';
import { CanonicalQuery } from '../../index';

describe('buildDeepSeekCanonicalPrompt', () => {
  it('should include user question and schema summary', () => {
    const prompt = buildDeepSeekCanonicalPrompt(
      'Get all users',
      'users(id, name, age)'
    );
    
    expect(prompt).toContain('Get all users');
    expect(prompt).toContain('users(id, name, age)');
    expect(prompt).toContain('CanonicalQuery');
  });

  it('should instruct strict JSON output only', () => {
    const prompt = buildDeepSeekCanonicalPrompt('test', 'test');
    
    expect(prompt).toContain('ONLY valid JSON');
    expect(prompt).toContain('NO explanations');
    expect(prompt).toContain('NO extra fields');
  });

  it('should list all required fields', () => {
    const prompt = buildDeepSeekCanonicalPrompt('test', 'test');
    
    const requiredFields = [
      'version', 'select', 'from', 'joins', 'where',
      'group_by', 'having', 'order_by', 'limit', 'offset'
    ];
    
    requiredFields.forEach(field => {
      expect(prompt).toContain(field);
    });
  });
});

describe('safeParseJSON', () => {
  it('should parse valid JSON', () => {
    const result = safeParseJSON('{"version": 1}');
    
    expect(result.success).toBe(true);
    expect(result.data.version).toBe(1);
  });

  it('should reject JSON in markdown code blocks', () => {
    const result = safeParseJSON('```json\n{"version": 1}\n```');
    
    expect(result.success).toBe(false);
    expect(result.error).toContain('markdown');
  });

  it('should reject JSON with leading comments', () => {
    const result = safeParseJSON('// comment\n{"version": 1}');
    
    expect(result.success).toBe(false);
    expect(result.error).toContain('comments');
  });

  it('should reject JSON with explanations', () => {
    const result = safeParseJSON('Here is the JSON:\n{"version": 1}');
    
    expect(result.success).toBe(false);
    expect(result.error).toContain('explanation');
  });

  it('should handle trailing whitespace', () => {
    const result = safeParseJSON('  {"version": 1}  \n');
    
    expect(result.success).toBe(true);
    expect(result.data.version).toBe(1);
  });

  it('should report invalid JSON syntax', () => {
    const result = safeParseJSON('{invalid json}');
    
    expect(result.success).toBe(false);
    expect(result.error).toContain('JSON parse error');
  });
});

describe('generateCanonicalFromNL', () => {
  it('should return CanonicalQuery on first try with valid response', async () => {
    const validResponse = JSON.stringify({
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
    });

    const mockLLM = jest.fn().mockResolvedValue(validResponse);

    const result = await generateCanonicalFromNL({
      question: 'Get all users',
      schemaSummary: 'users(id, name)',
      callLLM: mockLLM
    });

    expect(result.version).toBe(1);
    expect(result.select[0].expr).toBe('users.name');
    expect(mockLLM).toHaveBeenCalledTimes(1);
  });

  it('should retry on JSON parse error', async () => {
    const validResponse = JSON.stringify({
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
    });

    const mockLLM = jest
      .fn()
      .mockResolvedValueOnce('invalid json')
      .mockResolvedValueOnce(validResponse);

    const result = await generateCanonicalFromNL({
      question: 'Get all users',
      schemaSummary: 'users(id, name)',
      callLLM: mockLLM,
      maxRetries: 3
    });

    expect(result.version).toBe(1);
    expect(mockLLM).toHaveBeenCalledTimes(2);
  });

  it('should retry on validation error', async () => {
    const invalidResponse = JSON.stringify({
      version: 2, // Wrong version
      select: [],
      from: { table: 'users', alias: null },
      joins: [],
      where: [],
      group_by: [],
      having: [],
      order_by: [],
      limit: null,
      offset: null
    });

    const validResponse = JSON.stringify({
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
    });

    const mockLLM = jest
      .fn()
      .mockResolvedValueOnce(invalidResponse)
      .mockResolvedValueOnce(validResponse);

    const result = await generateCanonicalFromNL({
      question: 'Get all users',
      schemaSummary: 'users(id, name)',
      callLLM: mockLLM,
      maxRetries: 3
    });

    expect(result.version).toBe(1);
    expect(mockLLM).toHaveBeenCalledTimes(2);
  });

  it('should throw DeepSeekAdapterError after max retries', async () => {
    const mockLLM = jest.fn().mockResolvedValue('invalid');

    await expect(
      generateCanonicalFromNL({
        question: 'Get all users',
        schemaSummary: 'users(id, name)',
        callLLM: mockLLM,
        maxRetries: 2
      })
    ).rejects.toThrow(DeepSeekAdapterError);
  });

  it('should include attempt count in error', async () => {
    const mockLLM = jest.fn().mockResolvedValue('invalid');

    try {
      await generateCanonicalFromNL({
        question: 'test',
        schemaSummary: 'test',
        callLLM: mockLLM,
        maxRetries: 3
      });
      fail('Should have thrown');
    } catch (err) {
      expect(err).toBeInstanceOf(DeepSeekAdapterError);
      expect((err as DeepSeekAdapterError).attempt).toBe(3);
      expect((err as DeepSeekAdapterError).reason).toBe('max_retries_exceeded');
    }
  });

  it('should use default maxRetries of 3', async () => {
    const mockLLM = jest.fn().mockResolvedValue('invalid');

    try {
      await generateCanonicalFromNL({
        question: 'test',
        schemaSummary: 'test',
        callLLM: mockLLM
        // maxRetries not specified
      });
      fail('Should have thrown');
    } catch (err) {
      expect((err as DeepSeekAdapterError).attempt).toBe(3);
    }
  });

  it('should reject response with markdown code blocks', async () => {
    const mockLLM = jest
      .fn()
      .mockResolvedValueOnce('```json\n{"version": 1}\n```')
      .mockResolvedValueOnce(JSON.stringify({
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
      }));

    const result = await generateCanonicalFromNL({
      question: 'test',
      schemaSummary: 'test',
      callLLM: mockLLM,
      maxRetries: 2
    });

    expect(result.version).toBe(1);
    expect(mockLLM).toHaveBeenCalledTimes(2);
  });

  it('should never return partial results', async () => {
    const partialResponse = JSON.stringify({
      version: 1,
      select: [{ expr: 'users.name', alias: null }]
      // Missing required fields
    });

    const mockLLM = jest.fn().mockResolvedValue(partialResponse);

    try {
      await generateCanonicalFromNL({
        question: 'test',
        schemaSummary: 'test',
        callLLM: mockLLM,
        maxRetries: 1
      });
      fail('Should have thrown');
    } catch (err) {
      expect(err).toBeInstanceOf(DeepSeekAdapterError);
    }
  });
});