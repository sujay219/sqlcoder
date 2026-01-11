/**
 * JSON Schema Definition for Canonical Query
 * 
 * Draft-07 compliant schema for validation of canonical query structure.
 */

export const canonicalQuerySchema = {
  $schema: 'http://json-schema.org/draft-07/schema#',
  type: 'object',
  required: ['version', 'select', 'from', 'joins', 'where', 'group_by', 'having', 'order_by', 'limit', 'offset'],
  additionalProperties: false,
  properties: {
    version: {
      type: 'number',
      const: 1
    },
    select: {
      type: 'array',
      items: {
        type: 'object',
        required: ['expr', 'alias'],
        additionalProperties: false,
        properties: {
          expr: { type: 'string' },
          alias: { type: ['string', 'null'] }
        }
      }
    },
    from: {
      type: 'object',
      required: ['table', 'alias'],
      additionalProperties: false,
      properties: {
        table: { type: 'string' },
        alias: { type: ['string', 'null'] }
      }
    },
    joins: {
      type: 'array',
      items: {
        type: 'object',
        required: ['type', 'table', 'alias', 'on'],
        additionalProperties: false,
        properties: {
          type: {
            type: 'string',
            enum: ['inner', 'left', 'right', 'full']
          },
          table: { type: 'string' },
          alias: { type: ['string', 'null'] },
          on: {
            type: 'array',
            items: {
              type: 'object',
              required: ['left', 'op', 'right'],
              additionalProperties: false,
              properties: {
                left: { type: 'string' },
                op: { type: 'string', const: '=' },
                right: { type: 'string' }
              }
            }
          }
        }
      }
    },
    where: {
      type: 'array',
      items: {
        type: 'object',
        required: ['left', 'op', 'right'],
        additionalProperties: false,
        properties: {
          left: { type: 'string' },
          op: {
            type: 'string',
            enum: ['=', '>', '<', '>=', '<=', 'in', '!=']
          },
          right: {
            oneOf: [
              { type: 'string' },
              { type: 'number' },
              { type: 'boolean' },
              { type: 'null' }
            ]
          }
        }
      }
    },
    group_by: {
      type: 'array',
      items: { type: 'string' }
    },
    having: {
      type: 'array',
      items: {
        type: 'object',
        required: ['left', 'op', 'right'],
        additionalProperties: false,
        properties: {
          left: { type: 'string' },
          op: {
            type: 'string',
            enum: ['>', '<', '=', '>=', '<=', '!=']
          },
          right: {
            oneOf: [
              { type: 'string' },
              { type: 'number' }
            ]
          }
        }
      }
    },
    order_by: {
      type: 'array',
      items: {
        type: 'object',
        required: ['expr', 'direction'],
        additionalProperties: false,
        properties: {
          expr: { type: 'string' },
          direction: {
            type: 'string',
            enum: ['asc', 'desc']
          }
        }
      }
    },
    limit: {
      oneOf: [
        { type: 'number', minimum: 0 },
        { type: 'null' }
      ]
    },
    offset: {
      oneOf: [
        { type: 'number', minimum: 0 },
        { type: 'null' }
      ]
    }
  }
};
