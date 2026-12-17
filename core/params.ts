/**
 * Framework-independent description of a user-facing parameter.
 * Node wrappers translate these into n8n node properties, so a new assertion type or
 * generator gets its UI automatically.
 */
export interface ParamOption {
	name: string;
	value: string;
	description?: string;
}

export interface ParamSpec {
	name: string;
	displayName: string;
	type: 'string' | 'number' | 'boolean' | 'json' | 'options';
	default: string | number | boolean;
	description?: string;
	placeholder?: string;
	options?: ParamOption[];
	/** Only show this parameter when another parameter of the same definition has one of these values */
	showWhen?: { param: string; values: Array<string | number | boolean> };
}

export type ParamValues = Record<string, unknown>;

export function str(params: ParamValues, name: string, fallback = ''): string {
	const v = params[name];
	if (v === undefined || v === null) return fallback;
	return typeof v === 'string' ? v : JSON.stringify(v);
}

export function num(params: ParamValues, name: string, fallback: number): number {
	const v = params[name];
	if (v === undefined || v === null || v === '') return fallback;
	const n = typeof v === 'number' ? v : Number(v);
	return Number.isFinite(n) ? n : fallback;
}
