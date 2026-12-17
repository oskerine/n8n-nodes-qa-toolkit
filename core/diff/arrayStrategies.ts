import { canonical } from '../util/values';
import type { ArrayPair, ArrayStrategy } from './types';

export const byIndexStrategy: ArrayStrategy = {
	id: 'byIndex',
	name: 'By Index',
	description: 'Compare element 0 with element 0, 1 with 1, and so on',
	pair(left, right) {
		const pairs: ArrayPair[] = [];
		for (let i = 0; i < Math.max(left.length, right.length); i++) {
			pairs.push({
				token: i,
				hasLeft: i < left.length,
				hasRight: i < right.length,
				left: left[i],
				right: right[i],
			});
		}
		return pairs;
	},
};

export const unorderedStrategy: ArrayStrategy = {
	id: 'unordered',
	name: 'Ignore Order',
	description: 'Treat arrays as multisets: identical elements match regardless of position',
	pair(left, right) {
		const rightKeys = right.map(canonical);
		const usedRight = new Set<number>();
		const pairs: ArrayPair[] = [];
		const unmatchedLeft: number[] = [];
		left.forEach((l, i) => {
			const key = canonical(l);
			const j = rightKeys.findIndex((k, idx) => k === key && !usedRight.has(idx));
			if (j >= 0) {
				usedRight.add(j);
				pairs.push({ token: i, hasLeft: true, hasRight: true, left: l, right: right[j] });
			} else unmatchedLeft.push(i);
		});
		const unmatchedRight = right.map((_r, j) => j).filter((j) => !usedRight.has(j));
		// pair leftovers positionally so changed elements show field-level differences
		const n = Math.min(unmatchedLeft.length, unmatchedRight.length);
		for (let k = 0; k < n; k++) {
			const i = unmatchedLeft[k];
			pairs.push({
				token: i,
				hasLeft: true,
				hasRight: true,
				left: left[i],
				right: right[unmatchedRight[k]],
			});
		}
		for (const i of unmatchedLeft.slice(n))
			pairs.push({ token: i, hasLeft: true, hasRight: false, left: left[i] });
		for (const j of unmatchedRight.slice(n))
			pairs.push({ token: j, hasLeft: false, hasRight: true, right: right[j] });
		return pairs;
	},
};

export const byKeyStrategy: ArrayStrategy = {
	id: 'byKey',
	name: 'Match by Key Field',
	description: 'Match array objects by a key field (e.g. id), regardless of position',
	pair(left, right, ctx) {
		const key = ctx.options.arrayKey || 'id';
		const keyOf = (v: unknown): string | undefined =>
			v !== null && typeof v === 'object' && !Array.isArray(v) && key in (v as object)
				? canonical((v as Record<string, unknown>)[key])
				: undefined;
		const rightIndex = new Map<string, number>();
		right.forEach((r, j) => {
			const k = keyOf(r);
			if (k !== undefined && !rightIndex.has(k)) rightIndex.set(k, j);
		});
		const usedRight = new Set<number>();
		const pairs: ArrayPair[] = [];
		left.forEach((l, i) => {
			const k = keyOf(l);
			const j = k === undefined ? undefined : rightIndex.get(k);
			if (j !== undefined && !usedRight.has(j)) {
				usedRight.add(j);
				pairs.push({ token: i, hasLeft: true, hasRight: true, left: l, right: right[j] });
			} else pairs.push({ token: i, hasLeft: true, hasRight: false, left: l });
		});
		right.forEach((r, j) => {
			if (!usedRight.has(j)) pairs.push({ token: j, hasLeft: false, hasRight: true, right: r });
		});
		return pairs;
	},
};
