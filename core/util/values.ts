export type JsonType = 'null' | 'array' | 'object' | 'string' | 'number' | 'boolean' | 'undefined';

export function typeOf(v: unknown): JsonType {
	if (v === null) return 'null';
	if (Array.isArray(v)) return 'array';
	const t = typeof v;
	if (t === 'string' || t === 'number' || t === 'boolean' || t === 'object' || t === 'undefined')
		return t;
	return 'string';
}

export function deepEqual(a: unknown, b: unknown): boolean {
	if (Object.is(a, b)) return true;
	if (typeof a === 'number' && typeof b === 'number') return a === b;
	if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object') return false;
	if (Array.isArray(a) !== Array.isArray(b)) return false;
	if (Array.isArray(a)) {
		const bb = b as unknown[];
		return a.length === bb.length && a.every((v, i) => deepEqual(v, bb[i]));
	}
	const ao = a as Record<string, unknown>;
	const bo = b as Record<string, unknown>;
	const ak = Object.keys(ao);
	if (ak.length !== Object.keys(bo).length) return false;
	return ak.every((k) => Object.prototype.hasOwnProperty.call(bo, k) && deepEqual(ao[k], bo[k]));
}

/** Stable JSON string with sorted object keys, used for set-like comparisons. */
export function canonical(v: unknown): string {
	if (v === null || typeof v !== 'object') return JSON.stringify(v) ?? 'undefined';
	if (Array.isArray(v)) return '[' + v.map(canonical).join(',') + ']';
	const o = v as Record<string, unknown>;
	return (
		'{' +
		Object.keys(o)
			.sort()
			.map((k) => JSON.stringify(k) + ':' + canonical(o[k]))
			.join(',') +
		'}'
	);
}

/** Parse a user-entered value: JSON when it parses, otherwise the trimmed string. */
export function parseLoose(v: unknown): unknown {
	if (typeof v !== 'string') return v;
	const t = v.trim();
	if (t === '') return '';
	try {
		return JSON.parse(t);
	} catch {
		return v;
	}
}

/** Accept an object or a JSON string (as n8n json parameters may return either). */
export function toJsonValue(v: unknown, what: string): unknown {
	if (typeof v !== 'string') return v;
	const t = v.trim();
	if (t === '') return undefined;
	let problem = '';
	try {
		return JSON.parse(t);
	} catch (e) {
		problem = (e as Error).message;
	}
	throw new Error(what + ' is not valid JSON: ' + problem);
}

export function preview(v: unknown, max = 120): string {
	let s: string;
	try {
		s = typeof v === 'string' ? JSON.stringify(v) : (JSON.stringify(v) ?? String(v));
	} catch {
		s = String(v);
	}
	return s.length > max ? s.slice(0, max - 1) + '…' : s;
}

export function toRegExp(pattern: string): RegExp {
	const m = /^\/(.*)\/([gimsuy]*)$/s.exec(pattern.trim());
	if (m) return new RegExp(m[1], m[2].replace('g', ''));
	return new RegExp(pattern);
}
