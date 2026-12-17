/** Percentile with linear interpolation between closest ranks (same as numpy default). */
export function percentile(values: number[], p: number): number | null {
	if (values.length === 0) return null;
	const sorted = values.slice().sort((a, b) => a - b);
	if (sorted.length === 1) return sorted[0];
	const rank = (Math.min(Math.max(p, 0), 100) / 100) * (sorted.length - 1);
	const lo = Math.floor(rank);
	const hi = Math.ceil(rank);
	return round(sorted[lo] + (sorted[hi] - sorted[lo]) * (rank - lo));
}

export function round(n: number, digits = 2): number {
	const f = Math.pow(10, digits);
	return Math.round(n * f) / f;
}

export interface LatencyStats {
	min: number | null;
	max: number | null;
	avg: number | null;
	p50: number | null;
	p90: number | null;
	p95: number | null;
	p99: number | null;
}

export function latencyStats(values: number[]): LatencyStats {
	if (values.length === 0)
		return { min: null, max: null, avg: null, p50: null, p90: null, p95: null, p99: null };
	return {
		min: Math.min(...values),
		max: Math.max(...values),
		avg: round(values.reduce((s, v) => s + v, 0) / values.length),
		p50: percentile(values, 50),
		p90: percentile(values, 90),
		p95: percentile(values, 95),
		p99: percentile(values, 99),
	};
}
