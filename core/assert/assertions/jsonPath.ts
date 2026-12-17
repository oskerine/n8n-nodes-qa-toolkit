import { str } from '../../params';
import { getPath } from '../../util/jsonPath';
import { deepEqual, parseLoose, preview, toRegExp, typeOf } from '../../util/values';
import type { AssertionDefinition, AssertionOutcome } from '../types';

type Op = (
	actual: unknown,
	found: boolean,
	expectedRaw: string,
) => { passed: boolean; text: string };

function looseEquals(actual: unknown, expectedRaw: string): boolean {
	const parsed = parseLoose(expectedRaw);
	if (deepEqual(actual, parsed)) return true;
	return (
		(typeof actual === 'string' || typeof actual === 'number' || typeof actual === 'boolean') &&
		String(actual) === expectedRaw
	);
}

function contains(actual: unknown, expectedRaw: string): boolean {
	if (typeof actual === 'string') return actual.includes(expectedRaw);
	if (Array.isArray(actual)) {
		const parsed = parseLoose(expectedRaw);
		return actual.some(
			(a) => deepEqual(a, parsed) || (typeof a !== 'object' && String(a) === expectedRaw),
		);
	}
	if (actual !== null && typeof actual === 'object')
		return Object.prototype.hasOwnProperty.call(actual, expectedRaw);
	return false;
}

function isEmpty(v: unknown): boolean {
	if (v === null || v === undefined || v === '') return true;
	if (Array.isArray(v)) return v.length === 0;
	if (typeof v === 'object') return Object.keys(v as object).length === 0;
	return false;
}

function compareNum(
	actual: unknown,
	expectedRaw: string,
	cmp: (a: number, b: number) => boolean,
): boolean {
	const a = typeof actual === 'number' ? actual : Number(actual);
	const b = Number(expectedRaw);
	return actual !== null && actual !== '' && Number.isFinite(a) && Number.isFinite(b) && cmp(a, b);
}

export const JSON_PATH_OPERATORS: Record<string, { name: string; op: Op; needsValue: boolean }> = {
	contains: {
		name: 'Contains',
		needsValue: true,
		op: (a, f, e) => ({ passed: f && contains(a, e), text: 'contain ' + JSON.stringify(e) }),
	},
	equals: {
		name: 'Equals',
		needsValue: true,
		op: (a, f, e) => ({ passed: f && looseEquals(a, e), text: 'equal ' + e }),
	},
	exists: { name: 'Exists', needsValue: false, op: (_a, f) => ({ passed: f, text: 'exist' }) },
	greaterOrEqual: {
		name: 'Greater Than or Equal',
		needsValue: true,
		op: (a, f, e) => ({ passed: f && compareNum(a, e, (x, y) => x >= y), text: 'be >= ' + e }),
	},
	greaterThan: {
		name: 'Greater Than',
		needsValue: true,
		op: (a, f, e) => ({ passed: f && compareNum(a, e, (x, y) => x > y), text: 'be > ' + e }),
	},
	isEmpty: {
		name: 'Is Empty',
		needsValue: false,
		op: (a, f) => ({ passed: !f || isEmpty(a), text: 'be empty' }),
	},
	isNotEmpty: {
		name: 'Is Not Empty',
		needsValue: false,
		op: (a, f) => ({ passed: f && !isEmpty(a), text: 'not be empty' }),
	},
	isType: {
		name: 'Is Type',
		needsValue: true,
		op: (a, f, e) => ({
			passed: f && (e.trim() === 'integer' ? Number.isInteger(a) : typeOf(a) === e.trim()),
			text: 'be of type ' + e,
		}),
	},
	lengthEquals: {
		name: 'Length Equals',
		needsValue: true,
		op: (a, f, e) => ({
			passed: f && (typeof a === 'string' || Array.isArray(a)) && a.length === Number(e),
			text: 'have length ' + e,
		}),
	},
	lessOrEqual: {
		name: 'Less Than or Equal',
		needsValue: true,
		op: (a, f, e) => ({ passed: f && compareNum(a, e, (x, y) => x <= y), text: 'be <= ' + e }),
	},
	lessThan: {
		name: 'Less Than',
		needsValue: true,
		op: (a, f, e) => ({ passed: f && compareNum(a, e, (x, y) => x < y), text: 'be < ' + e }),
	},
	matchesRegex: {
		name: 'Matches Regex',
		needsValue: true,
		op: (a, f, e) => ({
			passed: f && a !== null && typeof a !== 'object' && toRegExp(e).test(String(a)),
			text: 'match ' + e,
		}),
	},
	notContains: {
		name: 'Does Not Contain',
		needsValue: true,
		op: (a, f, e) => ({ passed: !f || !contains(a, e), text: 'not contain ' + JSON.stringify(e) }),
	},
	notEquals: {
		name: 'Does Not Equal',
		needsValue: true,
		op: (a, f, e) => ({ passed: !f || !looseEquals(a, e), text: 'not equal ' + e }),
	},
	notExists: {
		name: 'Does Not Exist',
		needsValue: false,
		op: (_a, f) => ({ passed: !f, text: 'not exist' }),
	},
};

export const jsonPathAssertion: AssertionDefinition = {
	id: 'jsonPath',
	name: 'JSON Path',
	description: 'A value at a path equals, contains, matches a regex, exists, has a type, and more',
	params: [
		{
			name: 'path',
			displayName: 'Path',
			type: 'string',
			default: '',
			placeholder: 'body.data[0].id',
			description:
				'Path inside the item, e.g. body.user.email, items[0].id, $.headers["content-type"]',
		},
		{
			name: 'operator',
			displayName: 'Operator',
			type: 'options',
			default: 'equals',
			options: Object.keys(JSON_PATH_OPERATORS)
				.map((value) => ({ name: JSON_PATH_OPERATORS[value].name, value }))
				.sort((a, b) => a.name.localeCompare(b.name)),
		},
		{
			name: 'expectedValue',
			displayName: 'Expected Value',
			type: 'string',
			default: '',
			description:
				'Parsed as JSON when possible (42, true, {"a":1}), otherwise compared as text. Regex: /^ok$/i. Types: string, number, integer, boolean, object, array, null.',
			showWhen: {
				param: 'operator',
				values: Object.keys(JSON_PATH_OPERATORS).filter((k) => JSON_PATH_OPERATORS[k].needsValue),
			},
		},
	],
	evaluate(data, params): AssertionOutcome {
		const path = str(params, 'path');
		const operator = str(params, 'operator', 'equals');
		const expected = str(params, 'expectedValue');
		const def = JSON_PATH_OPERATORS[operator];
		if (!def) throw new Error('Unknown operator "' + operator + '"');
		const found = getPath(data, path);
		const r = def.op(found.value, found.found, expected);
		const where = path || '$';
		const actualText = found.found ? preview(found.value) : '(missing)';
		return {
			passed: r.passed,
			message: r.passed
				? where + ' does ' + r.text
				: 'Expected ' + where + ' to ' + r.text + ', but it was ' + actualText,
			actual: found.found ? found.value : undefined,
			expected: def.needsValue ? expected : undefined,
		};
	},
};
