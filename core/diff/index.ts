import { Registry } from '../registry';
import { formatPath, matchesPrefix, parsePath, PathToken } from '../util/jsonPath';
import { deepEqual, typeOf } from '../util/values';
import { byIndexStrategy, byKeyStrategy, unorderedStrategy } from './arrayStrategies';
import {
	ignoreCaseComparator,
	looseTypesComparator,
	numericToleranceComparator,
	trimWhitespaceComparator,
} from './comparators';
import type {
	ArrayStrategy,
	Difference,
	DiffContext,
	DiffOptions,
	DiffResult,
	ValueComparator,
} from './types';

export * from './types';

/** Register new array strategies here. */
export const arrayStrategyRegistry = new Registry<ArrayStrategy>('array strategy').registerAll([
	byIndexStrategy,
	unorderedStrategy,
	byKeyStrategy,
]);

/** Register new value comparators here. */
export const comparatorRegistry = new Registry<ValueComparator>('comparator').registerAll([
	numericToleranceComparator,
	ignoreCaseComparator,
	trimWhitespaceComparator,
	looseTypesComparator,
]);

export function diff(left: unknown, right: unknown, options: DiffOptions = {}): DiffResult {
	const ignore = (options.ignorePaths ?? []).map(parsePath);
	const strategy = arrayStrategyRegistry.get(options.arrayStrategy || 'byIndex');
	const comparators = (options.comparators ?? []).map((id) => comparatorRegistry.get(id));
	const max =
		options.maxDifferences && options.maxDifferences > 0 ? options.maxDifferences : Infinity;
	const ctx: DiffContext = {
		options: {
			arrayKey: options.arrayKey || 'id',
			numericTolerance: options.numericTolerance ?? 0,
		},
	};
	const out: Difference[] = [];
	let truncated = false;

	const push = (d: Difference) => {
		if (out.length >= max) truncated = true;
		else out.push(d);
	};
	const ignored = (tokens: PathToken[]) => ignore.some((p) => matchesPrefix(tokens, p));

	const walk = (a: unknown, b: unknown, tokens: PathToken[]): void => {
		if (truncated || ignored(tokens)) return;
		if (deepEqual(a, b)) return;
		for (const c of comparators) if (c.equals(a, b, ctx) === true) return;
		const ta = typeOf(a);
		const tb = typeOf(b);
		const path = formatPath(tokens);
		if (ta !== tb) return push({ path, kind: 'typeChanged', left: a, right: b });
		if (ta === 'array') {
			for (const p of strategy.pair(a as unknown[], b as unknown[], ctx)) {
				const t = tokens.concat(p.token);
				if (ignored(t)) continue;
				if (!p.hasLeft) push({ path: formatPath(t), kind: 'added', right: p.right });
				else if (!p.hasRight) push({ path: formatPath(t), kind: 'removed', left: p.left });
				else walk(p.left, p.right, t);
			}
			return;
		}
		if (ta === 'object') {
			const ao = a as Record<string, unknown>;
			const bo = b as Record<string, unknown>;
			const keys = Object.keys(ao).concat(
				Object.keys(bo).filter((k) => !Object.prototype.hasOwnProperty.call(ao, k)),
			);
			for (const k of keys) {
				const t = tokens.concat(k);
				if (ignored(t)) continue;
				const inA = Object.prototype.hasOwnProperty.call(ao, k);
				const inB = Object.prototype.hasOwnProperty.call(bo, k);
				if (!inA) push({ path: formatPath(t), kind: 'added', right: bo[k] });
				else if (!inB) push({ path: formatPath(t), kind: 'removed', left: ao[k] });
				else walk(ao[k], bo[k], t);
			}
			return;
		}
		push({ path, kind: 'changed', left: a, right: b });
	};

	walk(left, right, []);
	const count = (k: string) => out.filter((d) => d.kind === k).length;
	return {
		equal: out.length === 0 && !truncated,
		differenceCount: out.length,
		added: count('added'),
		removed: count('removed'),
		changed: count('changed') + count('typeChanged'),
		truncated,
		differences: out,
	};
}
