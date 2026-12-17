import { str } from '../../params';
import { getPath } from '../../util/jsonPath';
import { validateSchema } from '../../util/jsonSchema';
import { toJsonValue } from '../../util/values';
import type { AssertionDefinition } from '../types';

export const jsonSchemaAssertion: AssertionDefinition = {
	id: 'jsonSchema',
	name: 'JSON Schema',
	description: 'The item (or a part of it) is valid against a JSON Schema',
	params: [
		{
			name: 'schemaTarget',
			displayName: 'Validate Path',
			type: 'string',
			default: '',
			placeholder: 'body',
			description: 'Path of the value to validate. Leave empty to validate the whole item.',
		},
		{
			name: 'schema',
			displayName: 'JSON Schema',
			type: 'json',
			default:
				'{\n  "type": "object",\n  "required": ["id"],\n  "properties": {\n    "id": { "type": "integer" }\n  }\n}',
			description:
				'Draft-07 / 2020-12 subset: type, enum, const, properties, required, additionalProperties, items, min/max*, pattern, format, anyOf/oneOf/allOf/not, if/then/else, local $ref',
		},
	],
	evaluate(data, params) {
		const target = str(params, 'schemaTarget');
		const schema = toJsonValue(params.schema, 'JSON Schema');
		if (schema === undefined) throw new Error('JSON Schema is empty');
		const found = getPath(data, target);
		if (!found.found) {
			return { passed: false, message: 'Path "' + target + '" not found, nothing to validate' };
		}
		const res = validateSchema(schema, found.value);
		const prefix = target ? target : '';
		const errors = res.errors.map((e) => ({
			...e,
			path:
				prefix && e.path !== '$'
					? prefix + (e.path.startsWith('[') ? '' : '.') + e.path
					: prefix || e.path,
		}));
		return {
			passed: res.valid,
			message: res.valid
				? 'Valid against JSON Schema'
				: 'JSON Schema validation failed: ' +
					errors
						.slice(0, 5)
						.map((e) => e.path + ' ' + e.message)
						.join('; ') +
					(errors.length > 5 ? ' (+' + (errors.length - 5) + ' more)' : ''),
			details: res.valid ? undefined : errors,
		};
	},
};
