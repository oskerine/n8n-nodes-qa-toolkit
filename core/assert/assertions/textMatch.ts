import { str } from '../../params';
import { getPath } from '../../util/jsonPath';
import { preview, toRegExp } from '../../util/values';
import type { AssertionDefinition } from '../types';

export const textMatchAssertion: AssertionDefinition = {
	id: 'textMatch',
	name: 'Text Match',
	description: 'A text field contains a substring or matches a regular expression',
	params: [
		{
			name: 'textField',
			displayName: 'Text Field',
			type: 'string',
			default: 'body',
			description:
				'Path to a string in the item, e.g. body.raw for an HTTP body or body.message for an API error',
		},
		{
			name: 'matchMode',
			displayName: 'Match Mode',
			type: 'options',
			default: 'contains',
			options: [
				{ name: 'Contains', value: 'contains', description: 'The text contains the expected text' },
				{
					name: 'Matches Regex',
					value: 'regex',
					description: 'The text matches a regular expression such as /error\\s+code/i',
				},
			],
		},
		{
			name: 'expectedText',
			displayName: 'Expected Text',
			type: 'string',
			default: '',
			placeholder: 'e.g. "insufficient funds" or /error\\s+code/i',
			description: 'Text to find (case-sensitive) or a regular expression in /pattern/flags form',
		},
	],
	evaluate(data, params) {
		const field = str(params, 'textField', 'body');
		const mode = str(params, 'matchMode', 'contains');
		const expected = str(params, 'expectedText', '');
		if (!expected) {
			return {
				passed: false,
				message: 'Expected Text is empty. Enter text to find or a regular expression.',
				expected,
			};
		}
		const found = getPath(data, field);
		if (!found.found) {
			return {
				passed: false,
				message: 'Text field "' + field + '" was not found',
				expected,
			};
		}
		if (typeof found.value !== 'string') {
			return {
				passed: false,
				message: 'Field "' + field + '" is not a string: ' + preview(found.value),
				actual: found.value,
				expected,
			};
		}
		let passed: boolean;
		if (mode === 'regex') {
			try {
				passed = toRegExp(expected).test(found.value);
			} catch (e) {
				return {
					passed: false,
					message: 'Invalid regular expression: ' + (e as Error).message,
					expected,
				};
			}
		} else {
			passed = found.value.includes(expected);
		}
		return {
			passed,
			message: passed
				? 'Text in "' + field + '" ' + (mode === 'regex' ? 'matches ' : 'contains ') + expected
				: 'Expected text in "' +
					field +
					'" to ' +
					(mode === 'regex' ? 'match ' : 'contain ') +
					JSON.stringify(expected) +
					', but got ' +
					preview(found.value),
			actual: found.value,
			expected,
		};
	},
};
