import { describe, expect, it } from 'vitest';
import { diff } from '../core/diff';

describe('diff', () => {
	it('returns equal for identical values', () => {
		expect(diff({ a: [1, { b: 2 }] }, { a: [1, { b: 2 }] })).toMatchObject({
			equal: true,
			differenceCount: 0,
		});
	});

	it('lists added, removed, changed and type changes', () => {
		const r = diff(
			{ id: 1, name: 'A', meta: { v: 1 }, list: [1, 2], gone: true },
			{ id: 1, name: 'B', meta: { v: '1' }, list: [1, 2, 3], extra: null },
		);
		expect(r.equal).toBe(false);
		expect(r.differences).toEqual([
			{ path: 'name', kind: 'changed', left: 'A', right: 'B' },
			{ path: 'meta.v', kind: 'typeChanged', left: 1, right: '1' },
			{ path: 'list[2]', kind: 'added', right: 3 },
			{ path: 'gone', kind: 'removed', left: true },
			{ path: 'extra', kind: 'added', right: null },
		]);
		expect(r).toMatchObject({ added: 2, removed: 1, changed: 2 });
	});

	it('ignores paths with wildcards', () => {
		const r = diff(
			{
				requestId: 'x',
				items: [
					{ id: 1, updatedAt: 't1' },
					{ id: 2, updatedAt: 't2' },
				],
			},
			{
				requestId: 'y',
				items: [
					{ id: 1, updatedAt: 't3' },
					{ id: 2, updatedAt: 't4' },
				],
			},
			{ ignorePaths: ['requestId', 'items[*].updatedAt'] },
		);
		expect(r.equal).toBe(true);
	});

	it('supports unordered and by-key array strategies', () => {
		expect(diff([1, 2, 3], [3, 1, 2], { arrayStrategy: 'unordered' }).equal).toBe(true);
		const r = diff(
			[
				{ id: 1, v: 'a' },
				{ id: 2, v: 'b' },
			],
			[
				{ id: 2, v: 'B' },
				{ id: 1, v: 'a' },
				{ id: 3, v: 'c' },
			],
			{ arrayStrategy: 'byKey', arrayKey: 'id' },
		);
		expect(r.differences).toEqual([
			{ path: '[1].v', kind: 'changed', left: 'b', right: 'B' },
			{ path: '[2]', kind: 'added', right: { id: 3, v: 'c' } },
		]);
	});

	it('applies comparators', () => {
		expect(
			diff(
				{ p: 10.0001 },
				{ p: 10 },
				{ comparators: ['numericTolerance'], numericTolerance: 0.001 },
			).equal,
		).toBe(true);
		expect(
			diff({ p: 10.1 }, { p: 10 }, { comparators: ['numericTolerance'], numericTolerance: 0.001 })
				.equal,
		).toBe(false);
		expect(
			diff({ s: 'Hello ' }, { s: 'hello' }, { comparators: ['ignoreCase', 'trimWhitespace'] })
				.equal,
		).toBe(false);
		expect(diff({ s: 'Hello' }, { s: 'hello' }, { comparators: ['ignoreCase'] }).equal).toBe(true);
		expect(
			diff({ n: '1', b: 'true' }, { n: 1, b: true }, { comparators: ['looseTypes'] }).equal,
		).toBe(true);
	});

	it('truncates at maxDifferences', () => {
		const r = diff({ a: 1, b: 2, c: 3 }, { a: 2, b: 3, c: 4 }, { maxDifferences: 2 });
		expect(r).toMatchObject({ differenceCount: 2, truncated: true, equal: false });
	});

	it('handles keys that need quoting', () => {
		expect(diff({ 'content-type': 'a' }, { 'content-type': 'b' }).differences[0].path).toBe(
			'["content-type"]',
		);
	});
});
