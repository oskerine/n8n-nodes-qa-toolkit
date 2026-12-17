import { str } from '../../params';
import { getPath } from '../../util/jsonPath';
import { matchesStatus } from '../../util/statusSpec';
import type { AssertionDefinition } from '../types';

export const statusCodeAssertion: AssertionDefinition = {
	id: 'statusCode',
	name: 'Status Code',
	description: 'HTTP status code matches a spec such as 200, 2xx, 200-299 or !500',
	params: [
		{
			name: 'statusField',
			displayName: 'Status Code Field',
			type: 'string',
			default: 'statusCode',
			description:
				'Path to the status code in the item. The HTTP Request node returns it when Options > Response > Include Response Headers and Status is on.',
		},
		{
			name: 'expectedStatus',
			displayName: 'Expected Status',
			type: 'string',
			default: '2xx',
			placeholder: '200,201 or 2xx or 200-299 or !500',
			description:
				'Comma-separated list of codes, classes (2xx) or ranges (200-299). Prefix with ! to forbid.',
		},
	],
	evaluate(data, params) {
		const field = str(params, 'statusField', 'statusCode');
		const spec = str(params, 'expectedStatus', '2xx');
		const found = getPath(data, field);
		if (!found.found) {
			return {
				passed: false,
				message:
					'Status code field "' +
					field +
					'" not found. In the HTTP Request node enable Options > Response > Include Response Headers and Status, or set Status Code Field.',
				expected: spec,
			};
		}
		const code = Number(found.value);
		if (!Number.isInteger(code)) {
			return {
				passed: false,
				message: 'Field "' + field + '" is not a status code: ' + JSON.stringify(found.value),
				actual: found.value,
				expected: spec,
			};
		}
		const passed = matchesStatus(code, spec);
		return {
			passed,
			message: passed
				? 'Status ' + code + ' matches ' + spec
				: 'Expected status ' + spec + ' but got ' + code,
			actual: code,
			expected: spec,
		};
	},
};
