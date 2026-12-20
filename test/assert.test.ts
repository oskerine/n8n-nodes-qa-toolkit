import { describe, expect, it } from 'vitest';
import { assertionRegistry, runAssertions } from '../core/assert';
import { matchesStatus } from '../core/util/statusSpec';

const response = {
	statusCode: 200,
	latencyMs: 120,
	headers: { 'content-type': 'application/json; charset=utf-8' },
	body: {
		data: [{ id: 1, email: 'a@example.com', tags: ['x', 'y'] }],
		total: 1,
		ok: true,
		name: 'Widget',
	},
};

describe('status spec', () => {
	it('matches codes, classes, ranges and negations', () => {
		expect(matchesStatus(200, '200')).toBe(true);
		expect(matchesStatus(201, '200,201')).toBe(true);
		expect(matchesStatus(204, '2xx')).toBe(true);
		expect(matchesStatus(302, '2xx')).toBe(false);
		expect(matchesStatus(404, '400-404')).toBe(true);
		expect(matchesStatus(500, '!500')).toBe(false);
		expect(matchesStatus(503, '5xx,!503')).toBe(false);
		expect(() => matchesStatus(200, 'abc')).toThrow(/Invalid status code spec/);
	});
});

describe('runAssertions', () => {
	it('passes a full set of assertions', () => {
		const report = runAssertions(response, [
			{ type: 'statusCode', params: { statusField: 'statusCode', expectedStatus: '2xx' } },
			{ type: 'responseTime', params: { timeField: 'latencyMs', maxResponseTimeMs: 500 } },
			{
				type: 'jsonPath',
				params: { path: 'body.data[0].id', operator: 'equals', expectedValue: '1' },
			},
			{
				type: 'jsonPath',
				params: { path: 'body.data[0].tags', operator: 'contains', expectedValue: 'y' },
			},
			{
				type: 'jsonPath',
				params: {
					path: 'headers["content-type"]',
					operator: 'matchesRegex',
					expectedValue: '/^application\\/json/i',
				},
			},
			{
				type: 'jsonPath',
				params: { path: '$.body.ok', operator: 'equals', expectedValue: 'true' },
			},
			{ type: 'jsonPath', params: { path: 'body.missing', operator: 'notExists' } },
			{
				type: 'jsonPath',
				params: { path: 'body.total', operator: 'greaterOrEqual', expectedValue: '1' },
			},
			{
				type: 'jsonPath',
				params: { path: 'body.data', operator: 'lengthEquals', expectedValue: '1' },
			},
			{
				type: 'jsonPath',
				params: { path: 'body.total', operator: 'isType', expectedValue: 'integer' },
			},
			{
				type: 'jsonSchema',
				params: {
					schemaTarget: 'body',
					schema: JSON.stringify({
						type: 'object',
						required: ['data', 'total'],
						properties: {
							data: {
								type: 'array',
								items: {
									type: 'object',
									required: ['id', 'email'],
									properties: {
										id: { type: 'integer' },
										email: { type: 'string', format: 'email' },
									},
								},
							},
							total: { type: 'integer', minimum: 0 },
						},
					}),
				},
			},
		]);
		expect(report.failures).toEqual([]);
		expect(report.passed).toBe(true);
		expect(report.passedCount).toBe(11);
	});

	it('reports clear failure messages', () => {
		const report = runAssertions({ ...response, statusCode: 500, latencyMs: 2500 }, [
			{ type: 'statusCode', label: 'API is up', params: { expectedStatus: '2xx' } },
			{ type: 'responseTime', params: { maxResponseTimeMs: 1000 } },
			{
				type: 'jsonPath',
				params: { path: 'body.name', operator: 'equals', expectedValue: 'Gadget' },
			},
			{ type: 'jsonPath', params: { path: 'body.nope', operator: 'exists' } },
		]);
		expect(report.passed).toBe(false);
		expect(report.failedCount).toBe(4);
		expect(report.failures[0]).toBe('API is up: Expected status 2xx but got 500');
		expect(report.failures[1]).toContain('Response time 2500 ms exceeds 1000 ms');
		expect(report.failures[2]).toBe(
			'#3 JSON Path: Expected body.name to equal Gadget, but it was "Widget"',
		);
		expect(report.failures[3]).toContain('(missing)');
	});

	it('explains a missing status field', () => {
		const r = runAssertions({ body: {} }, [{ type: 'statusCode', params: {} }]);
		expect(r.results[0].message).toContain('Include Response Headers and Status');
	});

	it('turns bad config into a failed assertion instead of crashing', () => {
		const r = runAssertions({}, [
			{ type: 'jsonSchema', params: { schema: '{not json' } },
			{ type: 'doesNotExist', params: {} },
		]);
		expect(r.failedCount).toBe(2);
		expect(r.results[0].message).toContain('not valid JSON');
		expect(r.results[1].message).toContain('Unknown assertion type');
	});

	it('registry is extensible', () => {
		expect(assertionRegistry.ids()).toEqual([
			'statusCode',
			'responseTime',
			'jsonPath',
			'jsonSchema',
			'textMatch',
		]);
		expect(() => assertionRegistry.register({ ...assertionRegistry.get('jsonPath') })).toThrow(
			/already registered/,
		);
	});

	it('matches text with contains and regex modes', () => {
		const data = { body: { raw: 'Error: Insufficient funds', message: 'ok' } };
		const ok = runAssertions(data, [
			{
				type: 'textMatch',
				params: { textField: 'body.raw', matchMode: 'contains', expectedText: 'Insufficient' },
			},
			{
				type: 'textMatch',
				params: {
					textField: 'body.raw',
					matchMode: 'regex',
					expectedText: '/insufficient\\s+funds/i',
				},
			},
		]);
		expect(ok.passed).toBe(true);
		expect(ok.passedCount).toBe(2);

		const bad = runAssertions(data, [
			{
				type: 'textMatch',
				params: { textField: 'body.raw', matchMode: 'contains', expectedText: 'declined' },
			},
			{
				type: 'textMatch',
				params: { textField: 'body.raw', matchMode: 'regex', expectedText: '^Success' },
			},
		]);
		expect(bad.passed).toBe(false);
		expect(bad.failures[0]).toContain('Expected text in "body.raw" to contain "declined"');
	});

	it('reports missing, non-string and invalid text inputs', () => {
		const missing = runAssertions(
			{ body: {} },
			[{ type: 'textMatch', params: { textField: 'body.raw', expectedText: 'x' } }],
		);
		expect(missing.results[0].message).toContain('was not found');
		const nonString = runAssertions(
			{ body: { raw: {} } },
			[{ type: 'textMatch', params: { textField: 'body.raw', expectedText: 'x' } }],
		);
		expect(nonString.results[0].message).toContain('not a string');
		const invalid = runAssertions(
			{ body: { raw: 'abc' } },
			[
				{
					type: 'textMatch',
					params: { textField: 'body.raw', matchMode: 'regex', expectedText: '[' },
				},
			],
		);
		expect(invalid.results[0].message).toContain('Invalid regular expression');
		const empty = runAssertions(
			{ body: { raw: 'abc' } },
			[{ type: 'textMatch', params: { textField: 'body.raw', expectedText: '' } }],
		);
		expect(empty.results[0].message).toContain('Expected Text is empty');
	});
});
