import type { ParamSpec, ParamValues } from '../params';

export interface AssertionOutcome {
	passed: boolean;
	message: string;
	actual?: unknown;
	expected?: unknown;
	details?: unknown;
}

/**
 * An assertion type. To add one: create a file in core/assert/assertions/, export a
 * definition, and register it in core/assert/index.ts. The QA Assert node builds its
 * UI from params automatically.
 */
export interface AssertionDefinition {
	/** camelCase id stored in workflows. Never change it once released. */
	id: string;
	name: string;
	description: string;
	params: ParamSpec[];
	evaluate(data: unknown, params: ParamValues): AssertionOutcome;
}

export interface AssertionConfig {
	type: string;
	label?: string;
	params: ParamValues;
}

export interface AssertionResult extends AssertionOutcome {
	type: string;
	label: string;
}

export interface AssertionReport {
	passed: boolean;
	total: number;
	passedCount: number;
	failedCount: number;
	results: AssertionResult[];
	failures: string[];
}
