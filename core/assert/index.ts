import { Registry } from '../registry';
import { jsonPathAssertion } from './assertions/jsonPath';
import { jsonSchemaAssertion } from './assertions/jsonSchema';
import { responseTimeAssertion } from './assertions/responseTime';
import { statusCodeAssertion } from './assertions/statusCode';
import { textMatchAssertion } from './assertions/textMatch';
import type {
	AssertionConfig,
	AssertionDefinition,
	AssertionReport,
	AssertionResult,
} from './types';

export * from './types';

/** Register new assertion types here (one line per type). Order = order in the UI. */
export const assertionRegistry = new Registry<AssertionDefinition>('assertion type').registerAll([
	statusCodeAssertion,
	responseTimeAssertion,
	jsonPathAssertion,
	jsonSchemaAssertion,
	textMatchAssertion,
]);

export function runAssertions(
	data: unknown,
	configs: AssertionConfig[],
	registry = assertionRegistry,
): AssertionReport {
	const results: AssertionResult[] = configs.map((cfg, i) => {
		const label =
			cfg.label && cfg.label.trim()
				? cfg.label.trim()
				: '#' + (i + 1) + ' ' + (registry.has(cfg.type) ? registry.get(cfg.type).name : cfg.type);
		try {
			const outcome = registry.get(cfg.type).evaluate(data, cfg.params);
			return { type: cfg.type, label, ...outcome };
		} catch (e) {
			return {
				type: cfg.type,
				label,
				passed: false,
				message: 'Assertion could not run: ' + (e as Error).message,
			};
		}
	});
	const failed = results.filter((r) => !r.passed);
	return {
		passed: failed.length === 0,
		total: results.length,
		passedCount: results.length - failed.length,
		failedCount: failed.length,
		results,
		failures: failed.map((r) => r.label + ': ' + r.message),
	};
}
