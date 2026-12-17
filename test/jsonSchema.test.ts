import { describe, expect, it } from 'vitest';
import { validateSchema } from '../core/util/jsonSchema';

describe('validateSchema', () => {
	const schema = {
		$defs: { tag: { type: 'string', minLength: 1 } },
		type: 'object',
		required: ['id', 'email', 'tags'],
		additionalProperties: false,
		properties: {
			id: { type: 'string', format: 'uuid' },
			email: { type: 'string', format: 'email' },
			age: { type: 'integer', minimum: 18, maximum: 120 },
			role: { enum: ['admin', 'user'] },
			tags: { type: 'array', items: { $ref: '#/$defs/tag' }, uniqueItems: true, minItems: 1 },
			price: { type: 'number', exclusiveMinimum: 0, multipleOf: 0.01 },
		},
	};

	it('accepts valid data', () => {
		const r = validateSchema(schema, {
			id: '3f2504e0-4f89-41d3-9a0c-0305e82c3301',
			email: 'a@example.com',
			age: 30,
			role: 'user',
			tags: ['a'],
			price: 9.99,
		});
		expect(r).toEqual({ valid: true, errors: [] });
	});

	it('collects errors with paths', () => {
		const r = validateSchema(schema, {
			id: 'nope',
			email: 'x',
			age: 12.5,
			role: 'root',
			tags: ['a', 'a', ''],
			extra: 1,
			price: 0,
		});
		const byPath = r.errors.map((e) => e.path + ':' + e.keyword);
		expect(byPath).toEqual(
			expect.arrayContaining([
				'id:format',
				'email:format',
				'age:type',
				'role:enum',
				'tags:uniqueItems',
				'tags[2]:minLength',
				'extra:additionalProperties',
				'price:exclusiveMinimum',
			]),
		);
	});

	it('reports missing required fields', () => {
		const r = validateSchema(schema, {});
		expect(r.errors.filter((e) => e.keyword === 'required').map((e) => e.path)).toEqual([
			'id',
			'email',
			'tags',
		]);
	});

	it('supports combinators and conditionals', () => {
		const s = {
			oneOf: [{ type: 'string' }, { type: 'number' }],
			not: { const: 0 },
		};
		expect(validateSchema(s, 'a').valid).toBe(true);
		expect(validateSchema(s, 0).valid).toBe(false);
		expect(validateSchema(s, true).valid).toBe(false);
		const cond = {
			if: { properties: { country: { const: 'US' } } },
			then: { required: ['zip'] },
			else: { required: ['postalCode'] },
		};
		expect(validateSchema(cond, { country: 'US', zip: '1' }).valid).toBe(true);
		expect(validateSchema(cond, { country: 'UY' }).valid).toBe(false);
		expect(validateSchema({ anyOf: [{ minimum: 10 }, { maximum: 0 }] }, 5).valid).toBe(false);
		expect(validateSchema({ type: 'array', contains: { const: 3 } }, [1, 2, 3]).valid).toBe(true);
		expect(validateSchema({ type: ['string', 'null'] }, null).valid).toBe(true);
	});
});
