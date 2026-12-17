import type { PathToken } from '../util/jsonPath';

export type DifferenceKind = 'added' | 'removed' | 'changed' | 'typeChanged';

/** left = baseline/expected, right = actual. "added" means present only on the right. */
export interface Difference {
	path: string;
	kind: DifferenceKind;
	left?: unknown;
	right?: unknown;
}

export interface DiffOptions {
	/** Paths to ignore (and their subtrees). Wildcards: items[*].id, *.updatedAt */
	ignorePaths?: string[];
	/** Array strategy id from arrayStrategyRegistry */
	arrayStrategy?: string;
	/** Key field used by the byKey array strategy */
	arrayKey?: string;
	/** Comparator ids from comparatorRegistry */
	comparators?: string[];
	numericTolerance?: number;
	maxDifferences?: number;
}

export interface DiffContext {
	options: Required<Pick<DiffOptions, 'arrayKey' | 'numericTolerance'>>;
}

export interface ArrayPair {
	/** Path segment used for this pair (left index when present, otherwise right index) */
	token: PathToken;
	hasLeft: boolean;
	hasRight: boolean;
	left?: unknown;
	right?: unknown;
}

/** How two arrays are matched element by element. Add one file + register it. */
export interface ArrayStrategy {
	id: string;
	name: string;
	description: string;
	pair(left: unknown[], right: unknown[], ctx: DiffContext): ArrayPair[];
}

/**
 * Optional rule that can declare two values equal (e.g. numbers within tolerance).
 * Return true = equal, undefined = not applicable (fall back to strict comparison).
 */
export interface ValueComparator {
	id: string;
	name: string;
	description: string;
	equals(left: unknown, right: unknown, ctx: DiffContext): true | undefined;
}

export interface DiffResult {
	equal: boolean;
	differenceCount: number;
	added: number;
	removed: number;
	changed: number;
	truncated: boolean;
	differences: Difference[];
}
