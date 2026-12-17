import { num, str } from '../../params';
import { getPath } from '../../util/jsonPath';
import type { AssertionDefinition } from '../types';

export const responseTimeAssertion: AssertionDefinition = {
	id: 'responseTime',
	name: 'Response Time',
	description: 'A duration field (milliseconds) is below a threshold',
	params: [
		{
			name: 'timeField',
			displayName: 'Response Time Field',
			type: 'string',
			default: 'latencyMs',
			description:
				'Path to a number of milliseconds in the item, e.g. latencyMs from QA SLA Monitor or a value you computed',
		},
		{
			name: 'maxResponseTimeMs',
			displayName: 'Max Response Time (Ms)',
			type: 'number',
			default: 1000,
			description: 'The assertion fails when the value is greater than this',
		},
	],
	evaluate(data, params) {
		const field = str(params, 'timeField', 'latencyMs');
		const max = num(params, 'maxResponseTimeMs', 1000);
		const found = getPath(data, field);
		const ms = Number(found.value);
		if (!found.found || found.value === null || found.value === '' || !Number.isFinite(ms)) {
			return {
				passed: false,
				message: 'Response time field "' + field + '" is missing or not a number',
				actual: found.value,
				expected: '<= ' + max + ' ms',
			};
		}
		const passed = ms <= max;
		return {
			passed,
			message: passed
				? 'Response time ' + ms + ' ms <= ' + max + ' ms'
				: 'Response time ' + ms + ' ms exceeds ' + max + ' ms',
			actual: ms,
			expected: '<= ' + max + ' ms',
		};
	},
};
