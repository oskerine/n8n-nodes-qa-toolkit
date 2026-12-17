/**
 * Status code specs like "200", "200,201", "2xx", "2xx,3xx", "200-299", "!500".
 */
export function matchesStatus(code: number, spec: string): boolean {
	const parts = (spec || '')
		.split(',')
		.map((s) => s.trim().toLowerCase())
		.filter(Boolean);
	if (parts.length === 0) return code >= 200 && code < 300;
	const positives = parts.filter((p) => !p.startsWith('!'));
	const negatives = parts.filter((p) => p.startsWith('!')).map((p) => p.slice(1));
	if (negatives.some((p) => matchOne(code, p))) return false;
	return positives.length === 0 || positives.some((p) => matchOne(code, p));
}

function matchOne(code: number, p: string): boolean {
	if (/^\dxx$/.test(p)) return Math.floor(code / 100) === Number(p[0]);
	const range = /^(\d{3})\s*-\s*(\d{3})$/.exec(p);
	if (range) return code >= Number(range[1]) && code <= Number(range[2]);
	if (/^\d{3}$/.test(p)) return code === Number(p);
	throw new Error('Invalid status code spec "' + p + '". Use e.g. 200, 2xx, 200-299 or !500');
}
