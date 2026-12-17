import type { ValueComparator } from './types';

export const numericToleranceComparator: ValueComparator = {
	id: 'numericTolerance',
	name: 'Numeric Tolerance',
	description: 'Numbers are equal when they differ by no more than Numeric Tolerance',
	equals(l, r, ctx) {
		return typeof l === 'number' &&
			typeof r === 'number' &&
			Math.abs(l - r) <= ctx.options.numericTolerance
			? true
			: undefined;
	},
};

export const ignoreCaseComparator: ValueComparator = {
	id: 'ignoreCase',
	name: 'Ignore Case',
	description: 'Strings are equal regardless of upper/lower case',
	equals(l, r) {
		return typeof l === 'string' && typeof r === 'string' && l.toLowerCase() === r.toLowerCase()
			? true
			: undefined;
	},
};

export const trimWhitespaceComparator: ValueComparator = {
	id: 'trimWhitespace',
	name: 'Ignore Surrounding Whitespace',
	description: 'Strings are equal after trimming leading and trailing whitespace',
	equals(l, r) {
		return typeof l === 'string' && typeof r === 'string' && l.trim() === r.trim()
			? true
			: undefined;
	},
};

export const looseTypesComparator: ValueComparator = {
	id: 'looseTypes',
	name: 'Loose Types',
	description:
		'Primitive values are equal when their text form matches ("1" equals 1, "true" equals true)',
	equals(l, r) {
		const prim = (v: unknown) =>
			typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean';
		return prim(l) && prim(r) && String(l) === String(r) ? true : undefined;
	},
};
