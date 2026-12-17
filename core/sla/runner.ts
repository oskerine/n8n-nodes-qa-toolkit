import { matchesStatus } from '../util/statusSpec';
import { latencyStats, LatencyStats, round } from './stats';

export interface ProbeRequest {
	url: string;
	method: string;
	timeoutMs: number;
}

/** Injected HTTP client: resolve with the status code, reject on network errors/timeouts. */
export type Requester = (req: ProbeRequest) => Promise<{ statusCode: number }>;
export type Sleeper = (ms: number) => Promise<void>;
export type Clock = () => number;

export interface Endpoint {
	name?: string;
	url: string;
}

export interface SlaConfig {
	endpoints: Endpoint[];
	method?: string;
	attempts?: number;
	timeoutMs?: number;
	delayMs?: number;
	expectedStatus?: string;
	/** p95 latency budget in ms; 0/undefined disables the latency SLA */
	maxP95Ms?: number;
	/** Required availability in percent, e.g. 99.9 */
	availabilityTarget?: number;
}

export interface AttemptResult {
	attempt: number;
	ok: boolean;
	statusCode: number | null;
	latencyMs: number;
	error?: string;
}

export interface EndpointSummary {
	type: 'endpoint';
	name: string;
	url: string;
	method: string;
	attempts: number;
	successes: number;
	failures: number;
	errorRate: number;
	availability: number;
	statusCodes: Record<string, number>;
	latencyMs: LatencyStats;
	errors: string[];
	slaMet: boolean;
	slaViolations: string[];
	samples: AttemptResult[];
}

export interface OverallSummary {
	type: 'summary';
	endpoints: number;
	endpointsMeetingSla: number;
	totalRequests: number;
	failedRequests: number;
	errorRate: number;
	availability: number;
	latencyMs: LatencyStats;
	slaMet: boolean;
	failingEndpoints: string[];
	startedAt: string;
	durationMs: number;
}

export async function runSla(
	cfg: SlaConfig,
	request: Requester,
	sleep: Sleeper,
	now: Clock = Date.now,
): Promise<{ endpoints: EndpointSummary[]; summary: OverallSummary }> {
	const attempts = Math.max(1, Math.floor(cfg.attempts ?? 5));
	const method = (cfg.method || 'GET').toUpperCase();
	const timeoutMs = cfg.timeoutMs ?? 10000;
	const expected = cfg.expectedStatus || '2xx,3xx';
	const target = cfg.availabilityTarget ?? 100;
	const t0 = now();
	if (cfg.endpoints.length === 0) throw new Error('No endpoints to monitor. Add at least one URL.');
	for (const e of cfg.endpoints) {
		if (!/^https?:\/\//i.test(e.url))
			throw new Error('Invalid URL "' + e.url + '": must start with http:// or https://');
	}

	const endpoints: EndpointSummary[] = [];
	for (const ep of cfg.endpoints) {
		const samples: AttemptResult[] = [];
		for (let i = 1; i <= attempts; i++) {
			const start = now();
			try {
				const res = await request({ url: ep.url, method, timeoutMs });
				const latencyMs = now() - start;
				const ok = matchesStatus(res.statusCode, expected);
				samples.push({
					attempt: i,
					ok,
					statusCode: res.statusCode,
					latencyMs,
					error: ok
						? undefined
						: 'Unexpected status ' + res.statusCode + ' (expected ' + expected + ')',
				});
			} catch (e) {
				samples.push({
					attempt: i,
					ok: false,
					statusCode: null,
					latencyMs: now() - start,
					error: (e as Error).message || String(e),
				});
			}
			if (cfg.delayMs && i < attempts) await sleep(cfg.delayMs);
		}
		const successes = samples.filter((s) => s.ok).length;
		const statusCodes: Record<string, number> = {};
		for (const s of samples) {
			const k = s.statusCode === null ? 'error' : String(s.statusCode);
			statusCodes[k] = (statusCodes[k] ?? 0) + 1;
		}
		const okLatencies = samples.filter((s) => s.statusCode !== null).map((s) => s.latencyMs);
		const stats = latencyStats(okLatencies);
		const availability = round((successes / attempts) * 100);
		const violations: string[] = [];
		if (availability < target)
			violations.push('availability ' + availability + '% < target ' + target + '%');
		if (cfg.maxP95Ms && cfg.maxP95Ms > 0 && (stats.p95 === null || stats.p95 > cfg.maxP95Ms)) {
			violations.push(
				'p95 latency ' +
					(stats.p95 === null ? 'n/a' : stats.p95 + ' ms') +
					' > budget ' +
					cfg.maxP95Ms +
					' ms',
			);
		}
		endpoints.push({
			type: 'endpoint',
			name: ep.name || ep.url,
			url: ep.url,
			method,
			attempts,
			successes,
			failures: attempts - successes,
			errorRate: round(((attempts - successes) / attempts) * 100),
			availability,
			statusCodes,
			latencyMs: stats,
			errors: Array.from(new Set(samples.filter((s) => s.error).map((s) => s.error as string))),
			slaMet: violations.length === 0,
			slaViolations: violations,
			samples,
		});
	}

	const all = endpoints.reduce<AttemptResult[]>((acc, e) => acc.concat(e.samples), []);
	const failed = all.filter((s) => !s.ok).length;
	const summary: OverallSummary = {
		type: 'summary',
		endpoints: endpoints.length,
		endpointsMeetingSla: endpoints.filter((e) => e.slaMet).length,
		totalRequests: all.length,
		failedRequests: failed,
		errorRate: round((failed / all.length) * 100),
		availability: round(((all.length - failed) / all.length) * 100),
		latencyMs: latencyStats(all.filter((s) => s.statusCode !== null).map((s) => s.latencyMs)),
		slaMet: endpoints.every((e) => e.slaMet),
		failingEndpoints: endpoints.filter((e) => !e.slaMet).map((e) => e.name),
		startedAt: new Date(t0).toISOString(),
		durationMs: now() - t0,
	};
	return { endpoints, summary };
}

/** Parse "one URL per line", optionally "Name | https://url". */
export function parseEndpoints(text: string): Endpoint[] {
	return (text || '')
		.split(/\r?\n/)
		.map((l) => l.trim())
		.filter((l) => l && !l.startsWith('#'))
		.map((l) => {
			const bar = l.indexOf('|');
			if (bar > 0) return { name: l.slice(0, bar).trim(), url: l.slice(bar + 1).trim() };
			return { url: l };
		});
}
