import { describe, expect, it } from 'vitest';
import {
	generateRecord,
	generateRecords,
	generatorRegistry,
	isLuhnValid,
	luhnCheckDigit,
} from '../core/testdata';

describe('luhn', () => {
	it('computes check digits', () => {
		expect(luhnCheckDigit('411111111111111')).toBe(1);
		expect(isLuhnValid('4111 1111 1111 1111')).toBe(true);
		expect(isLuhnValid('4111111111111112')).toBe(false);
	});
});

describe('generateRecords', () => {
	const all = generatorRegistry.ids().map((id) => ({ name: id, generator: id }));

	it('is deterministic for a seed and stable per index', () => {
		const a = generateRecords(all, 5, 42);
		const b = generateRecords(all, 20, 42);
		expect(b.slice(0, 5)).toEqual(a);
		expect(generateRecords(all, 5, 43)).not.toEqual(a);
	});

	it('every generator produces sane values', () => {
		for (const r of generateRecords(all, 200, 7, {
			intMin: 5,
			intMax: 9,
			dateFrom: '2024-01-01',
			dateTo: '2024-12-31',
		})) {
			expect(r.uuid).toMatch(
				/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
			);
			expect(r.email).toMatch(/^[a-z]+\.[a-z]+\d+@example\.com$/);
			expect(String(r.email).startsWith(String(r.username))).toBe(true);
			expect(r.fullName).toBe(r.firstName + ' ' + r.lastName);
			expect(r.integer).toBeGreaterThanOrEqual(5);
			expect(r.integer).toBeLessThanOrEqual(9);
			expect(String(r.date) >= '2024-01-01' && String(r.date) <= '2024-12-31').toBe(true);
			expect(isLuhnValid(String(r.creditCardNumber))).toBe(true);
			expect(isLuhnValid((r.creditCard as { number: string }).number)).toBe(true);
			expect(r.phone).toMatch(/^\+1-\d{3}-555-01\d{2}$/);
			expect(r.ipv4).toMatch(/^(192\.0\.2|198\.51\.100|203\.0\.113)\.\d+$/);
			expect((r.address as { city: string }).city).toBe(r.city);
			expect(String(r.password)).toHaveLength(16);
		}
	});

	it('respects card brand and nested field names', () => {
		const r = generateRecord(
			[
				{ name: 'customer.card', generator: 'creditCardNumber' },
				{ name: 'customer.name', generator: 'fullName' },
			],
			1,
			0,
			{ cardBrand: 'amex' },
		);
		const c = r.customer as { card: string; name: string };
		expect(c.card).toMatch(/^3[47]\d{13}$/);
		expect(c.name).toContain(' ');
	});

	it('uses default fields when none given and validates count', () => {
		expect(Object.keys(generateRecords([], 1, 1)[0])).toEqual([
			'id',
			'firstName',
			'lastName',
			'email',
			'phone',
			'createdAt',
		]);
		expect(() => generateRecords([], -1, 1)).toThrow();
		expect(() => generateRecords([{ name: 'x', generator: 'nope' }], 1, 1)).toThrow(
			/Unknown generator/,
		);
	});
});
