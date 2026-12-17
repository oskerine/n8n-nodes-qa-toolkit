import { describe, expect, it } from 'vitest';
import { parseEndpoints, percentile, runSla } from '../core/sla';

describe('percentile', () => {
	it('interpolates like numpy', () => {
		expect(percentile([1, 2, 3, 4], 50)).toBe(2.5);
		expect(percentile([10, 20, 30, 40, 50], 95)).toBe(48);
		expect(percentile([], 50)).toBeNull();
		expect(percentile([7], 99)).toBe(7);
	});
});

describe('parseEndpoints', () => {
	it('parses names, comments and blanks', () => {
		expect(
			parseEndpoints('# comment\nhttps://a.example\n\nCheckout | https://b.example/ping'),
		).toEqual([{ url: 'https://a.example' }, { name: 'Checkout', url: 'https://b.example/ping' }]);
	});
});

describe('runSla', () => {
	it('computes availability, error rate, latency stats and SLA verdicts', async () => {
		let t = 0;
		const latencies: Record<string, number[]> = {
			'https://ok.example': [100, 120, 110, 130, 500],
			'https://flaky.example': [50, 60, 70, 80, 90],
		};
		const calls: Record<string, number> = {};
		const res = await runSla(
			{
				endpoints: [{ url: 'https://ok.example' }, { name: 'Flaky', url: 'https://flaky.example' }],
				attempts: 5,
				availabilityTarget: 99,
				maxP95Ms: 400,
			},
			async ({ url }) => {
				const n = (calls[url] = (calls[url] ?? 0) + 1);
				t += latencies[url][n - 1];
				if (url === 'https://flaky.example' && n === 2) throw new Error('ECONNRESET');
				return { statusCode: url === 'https://flaky.example' && n === 3 ? 503 : 200 };
			},
			async () => undefined,
			() => t,
		);
		const [ok, flaky] = res.endpoints;
		expect(ok).toMatchObject({
			successes: 5,
			availability: 100,
			errorRate: 0,
			statusCodes: { 200: 5 },
			slaMet: false,
		});
		expect(ok.latencyMs).toMatchObject({ min: 100, max: 500, p50: 120, p95: 426 });
		expect(ok.slaViolations[0]).toContain('p95 latency 426 ms > budget 400 ms');
		expect(flaky).toMatchObject({
			name: 'Flaky',
			successes: 3,
			failures: 2,
			availability: 60,
			errorRate: 40,
			statusCodes: { 200: 3, 503: 1, error: 1 },
		});
		expect(flaky.errors).toEqual(['ECONNRESET', 'Unexpected status 503 (expected 2xx,3xx)']);
		expect(res.summary).toMatchObject({
			endpoints: 2,
			totalRequests: 10,
			failedRequests: 2,
			availability: 80,
			slaMet: false,
			failingEndpoints: ['https://ok.example', 'Flaky'],
		});
	});

	it('validates input', async () => {
		await expect(
			runSla(
				{ endpoints: [] },
				async () => ({ statusCode: 200 }),
				async () => undefined,
			),
		).rejects.toThrow(/No endpoints/);
		await expect(
			runSla(
				{ endpoints: [{ url: 'ftp://x' }] },
				async () => ({ statusCode: 200 }),
				async () => undefined,
			),
		).rejects.toThrow(/Invalid URL/);
	});
});
