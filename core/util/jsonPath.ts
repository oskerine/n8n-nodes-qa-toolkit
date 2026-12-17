/**
 * Minimal JSON path support: a.b[0].c, $.a.b, ['key with spaces'], ["k"], [*] (wildcard, for matching only).
 */
export type PathToken = string | number;
export const WILDCARD = '*';

const TOKEN_RE = /\[(\d+)\]|\[(\*)\]|\['([^']*)'\]|\["([^"]*)"\]|([^.[\]]+)/g;

export function parsePath(path: string): PathToken[] {
	let p = (path || '').trim();
	if (p === '' || p === '$') return [];
	if (p.startsWith('$')) p = p.slice(1);
	if (p.startsWith('.')) p = p.slice(1);
	const leftover = p.replace(TOKEN_RE, '');
	if (!/^\.*$/.test(leftover)) {
		throw new Error('Invalid path "' + path + '"');
	}
	const tokens: PathToken[] = [];
	TOKEN_RE.lastIndex = 0;
	let m: RegExpExecArray | null;
	while ((m = TOKEN_RE.exec(p)) !== null) {
		if (m[1] !== undefined) tokens.push(Number(m[1]));
		else if (m[2] !== undefined) tokens.push(WILDCARD);
		else if (m[3] !== undefined) tokens.push(m[3]);
		else if (m[4] !== undefined) tokens.push(m[4]);
		else tokens.push(m[5]);
	}
	return tokens;
}

export interface PathLookup {
	found: boolean;
	value: unknown;
}

export function getPath(data: unknown, path: string | PathToken[]): PathLookup {
	const tokens = typeof path === 'string' ? parsePath(path) : path;
	let cur: unknown = data;
	for (const t of tokens) {
		if (cur === null || typeof cur !== 'object') return { found: false, value: undefined };
		if (Array.isArray(cur)) {
			const idx = typeof t === 'number' ? t : /^\d+$/.test(t) ? Number(t) : NaN;
			if (!Number.isInteger(idx) || idx < 0 || idx >= cur.length)
				return { found: false, value: undefined };
			cur = cur[idx];
		} else {
			const key = String(t);
			if (!Object.prototype.hasOwnProperty.call(cur, key))
				return { found: false, value: undefined };
			cur = (cur as Record<string, unknown>)[key];
		}
	}
	return { found: true, value: cur };
}

export function formatPath(tokens: PathToken[]): string {
	if (tokens.length === 0) return '$';
	let s = '';
	for (const t of tokens) {
		if (typeof t === 'number') s += '[' + t + ']';
		else if (/^[A-Za-z_$][\w$]*$/.test(t)) s += s ? '.' + t : t;
		else s += '[' + JSON.stringify(t) + ']';
	}
	return s;
}

/** True when tokens start with pattern (wildcards match any single segment). Ignoring a path ignores its subtree. */
export function matchesPrefix(tokens: PathToken[], pattern: PathToken[]): boolean {
	if (pattern.length > tokens.length) return false;
	for (let i = 0; i < pattern.length; i++) {
		if (pattern[i] !== WILDCARD && String(pattern[i]) !== String(tokens[i])) return false;
	}
	return true;
}

export function splitList(value: string | string[] | undefined): string[] {
	if (!value) return [];
	const arr = Array.isArray(value) ? value : value.split(/[\n,]/);
	return arr.map((s) => s.trim()).filter((s) => s.length > 0);
}
