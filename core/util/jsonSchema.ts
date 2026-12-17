/**
 * Dependency-free JSON Schema validator covering the commonly used subset of
 * draft-07 / 2019-09 / 2020-12: type, enum, const, properties, required,
 * additionalProperties, patternProperties, propertyNames, min/maxProperties, items
 * (schema or tuple), prefixItems, contains, min/maxItems, uniqueItems,
 * min/maxLength, pattern, format, minimum, maximum, exclusiveMinimum/Maximum,
 * multipleOf, allOf, anyOf, oneOf, not, if/then/else, dependentRequired and local $ref.
 */
import { deepEqual, typeOf } from './values';
import { formatPath, PathToken } from './jsonPath';

export interface SchemaError {
	path: string;
	keyword: string;
	message: string;
}

export interface SchemaResult {
	valid: boolean;
	errors: SchemaError[];
}

type Obj = Record<string, unknown>;

const FORMATS: Record<string, (s: string) => boolean> = {
	email: (s) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s),
	uuid: (s) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s),
	'date-time': (s) =>
		/^\d{4}-\d{2}-\d{2}[Tt ]\d{2}:\d{2}:\d{2}(\.\d+)?([Zz]|[+-]\d{2}:\d{2})$/.test(s) &&
		!isNaN(Date.parse(s)),
	date: (s) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(Date.parse(s + 'T00:00:00Z')),
	time: (s) => /^\d{2}:\d{2}:\d{2}(\.\d+)?([Zz]|[+-]\d{2}:\d{2})?$/.test(s),
	uri: (s) => /^[a-zA-Z][a-zA-Z0-9+.-]*:[^\s]*$/.test(s),
	ipv4: (s) =>
		/^(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}$/.test(s),
	hostname: (s) =>
		/^(?=.{1,253}$)([a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)(\.[a-zA-Z0-9]([a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*$/.test(
			s,
		),
};

export function validateSchema(schema: unknown, data: unknown, maxErrors = 50): SchemaResult {
	if (schema === null || (typeof schema !== 'object' && typeof schema !== 'boolean')) {
		throw new Error('JSON Schema must be an object or a boolean');
	}
	const errors: SchemaError[] = [];
	check(schema, data, [], errors, schema, 0);
	return { valid: errors.length === 0, errors: errors.slice(0, maxErrors) };
}

function resolveRef(ref: string, root: unknown): unknown {
	if (!ref.startsWith('#'))
		throw new Error('Only local $ref values (starting with #) are supported: ' + ref);
	const parts = ref
		.slice(1)
		.split('/')
		.filter(Boolean)
		.map((p) => decodeURIComponent(p).replace(/~1/g, '/').replace(/~0/g, '~'));
	let cur: unknown = root;
	for (const p of parts) {
		if (cur === null || typeof cur !== 'object' || !(p in (cur as Obj)))
			throw new Error('Cannot resolve $ref ' + ref);
		cur = (cur as Obj)[p];
	}
	return cur;
}

function matchesType(v: unknown, t: string): boolean {
	const actual = typeOf(v);
	if (t === 'integer') return typeof v === 'number' && Number.isInteger(v);
	if (t === 'number') return typeof v === 'number' && Number.isFinite(v);
	return actual === t;
}

function check(
	schema: unknown,
	v: unknown,
	path: PathToken[],
	errors: SchemaError[],
	root: unknown,
	depth: number,
): void {
	if (depth > 100) throw new Error('JSON Schema recursion too deep');
	const at = formatPath(path);
	const err = (keyword: string, message: string) => errors.push({ path: at, keyword, message });
	if (schema === true) return;
	if (schema === false) return void err('false', 'no value is allowed here');
	const s = schema as Obj;

	if (typeof s.$ref === 'string') {
		check(resolveRef(s.$ref, root), v, path, errors, root, depth + 1);
	}

	if (s.type !== undefined) {
		const types = Array.isArray(s.type) ? (s.type as string[]) : [s.type as string];
		if (!types.some((t) => matchesType(v, t))) {
			return void err('type', 'must be ' + types.join(' or ') + ', got ' + typeOf(v));
		}
	}
	if (Array.isArray(s.enum) && !s.enum.some((e) => deepEqual(e, v))) {
		err('enum', 'must be one of ' + JSON.stringify(s.enum));
	}
	if ('const' in s && !deepEqual(s.const, v)) err('const', 'must equal ' + JSON.stringify(s.const));

	if (typeof v === 'string') {
		const len = Array.from(v).length;
		if (typeof s.minLength === 'number' && len < s.minLength)
			err('minLength', 'must have at least ' + s.minLength + ' characters');
		if (typeof s.maxLength === 'number' && len > s.maxLength)
			err('maxLength', 'must have at most ' + s.maxLength + ' characters');
		if (typeof s.pattern === 'string' && !new RegExp(s.pattern, 'u').test(v))
			err('pattern', 'must match pattern ' + s.pattern);
		if (typeof s.format === 'string' && FORMATS[s.format] && !FORMATS[s.format](v))
			err('format', 'must be a valid ' + s.format);
	}

	if (typeof v === 'number') {
		if (typeof s.minimum === 'number') {
			if (s.exclusiveMinimum === true ? v <= s.minimum : v < s.minimum)
				err('minimum', 'must be >= ' + s.minimum);
		}
		if (typeof s.maximum === 'number') {
			if (s.exclusiveMaximum === true ? v >= s.maximum : v > s.maximum)
				err('maximum', 'must be <= ' + s.maximum);
		}
		if (typeof s.exclusiveMinimum === 'number' && v <= s.exclusiveMinimum)
			err('exclusiveMinimum', 'must be > ' + s.exclusiveMinimum);
		if (typeof s.exclusiveMaximum === 'number' && v >= s.exclusiveMaximum)
			err('exclusiveMaximum', 'must be < ' + s.exclusiveMaximum);
		if (typeof s.multipleOf === 'number' && s.multipleOf > 0) {
			const q = v / s.multipleOf;
			if (Math.abs(q - Math.round(q)) > 1e-9)
				err('multipleOf', 'must be a multiple of ' + s.multipleOf);
		}
	}

	if (Array.isArray(v)) {
		if (typeof s.minItems === 'number' && v.length < s.minItems)
			err('minItems', 'must have at least ' + s.minItems + ' items');
		if (typeof s.maxItems === 'number' && v.length > s.maxItems)
			err('maxItems', 'must have at most ' + s.maxItems + ' items');
		if (s.uniqueItems === true) {
			for (let i = 0; i < v.length; i++) {
				for (let j = i + 1; j < v.length; j++) {
					if (deepEqual(v[i], v[j])) {
						err('uniqueItems', 'items ' + i + ' and ' + j + ' are identical');
						i = v.length;
						break;
					}
				}
			}
		}
		let tupleLen = 0;
		const tuple = Array.isArray(s.prefixItems)
			? s.prefixItems
			: Array.isArray(s.items)
				? s.items
				: undefined;
		if (tuple) {
			tupleLen = tuple.length;
			tuple.forEach((sub, i) => {
				if (i < v.length) check(sub, v[i], path.concat(i), errors, root, depth + 1);
			});
		}
		const rest = Array.isArray(s.items) ? s.additionalItems : s.items;
		if (rest !== undefined && !Array.isArray(rest)) {
			for (let i = tupleLen; i < v.length; i++)
				check(rest, v[i], path.concat(i), errors, root, depth + 1);
		}
		if (s.contains !== undefined && !v.some((item) => isValid(s.contains, item, root, depth))) {
			err('contains', 'must contain at least one matching item');
		}
	}

	if (v !== null && typeof v === 'object' && !Array.isArray(v)) {
		const o = v as Obj;
		const keys = Object.keys(o);
		if (Array.isArray(s.required)) {
			for (const r of s.required as string[]) {
				if (!(r in o))
					errors.push({
						path: formatPath(path.concat(r)),
						keyword: 'required',
						message: 'is required',
					});
			}
		}
		if (typeof s.minProperties === 'number' && keys.length < s.minProperties)
			err('minProperties', 'must have at least ' + s.minProperties + ' properties');
		if (typeof s.maxProperties === 'number' && keys.length > s.maxProperties)
			err('maxProperties', 'must have at most ' + s.maxProperties + ' properties');
		const props = (s.properties ?? {}) as Obj;
		const patterns = (s.patternProperties ?? {}) as Obj;
		for (const k of keys) {
			let matched = false;
			if (k in props) {
				matched = true;
				check(props[k], o[k], path.concat(k), errors, root, depth + 1);
			}
			for (const pat of Object.keys(patterns)) {
				if (new RegExp(pat, 'u').test(k)) {
					matched = true;
					check(patterns[pat], o[k], path.concat(k), errors, root, depth + 1);
				}
			}
			if (!matched && s.additionalProperties !== undefined) {
				if (s.additionalProperties === false) {
					errors.push({
						path: formatPath(path.concat(k)),
						keyword: 'additionalProperties',
						message: 'is not allowed',
					});
				} else {
					check(s.additionalProperties, o[k], path.concat(k), errors, root, depth + 1);
				}
			}
			if (s.propertyNames !== undefined && !isValid(s.propertyNames, k, root, depth)) {
				errors.push({
					path: formatPath(path.concat(k)),
					keyword: 'propertyNames',
					message: 'property name is invalid',
				});
			}
		}
		if (s.dependentRequired && typeof s.dependentRequired === 'object') {
			for (const [k, deps] of Object.entries(s.dependentRequired as Record<string, string[]>)) {
				if (k in o)
					for (const d of deps)
						if (!(d in o))
							err(
								'dependentRequired',
								'property "' + d + '" is required when "' + k + '" is present',
							);
			}
		}
	}

	if (Array.isArray(s.allOf))
		for (const sub of s.allOf) check(sub, v, path, errors, root, depth + 1);
	if (Array.isArray(s.anyOf) && !s.anyOf.some((sub) => isValid(sub, v, root, depth)))
		err('anyOf', 'must match at least one schema in anyOf');
	if (Array.isArray(s.oneOf)) {
		const n = s.oneOf.filter((sub) => isValid(sub, v, root, depth)).length;
		if (n !== 1) err('oneOf', 'must match exactly one schema in oneOf (matched ' + n + ')');
	}
	if (s.not !== undefined && isValid(s.not, v, root, depth))
		err('not', 'must not match the "not" schema');
	if (s.if !== undefined) {
		if (isValid(s.if, v, root, depth)) {
			if (s.then !== undefined) check(s.then, v, path, errors, root, depth + 1);
		} else if (s.else !== undefined) {
			check(s.else, v, path, errors, root, depth + 1);
		}
	}
}

function isValid(schema: unknown, v: unknown, root: unknown, depth: number): boolean {
	const errs: SchemaError[] = [];
	check(schema, v, [], errs, root, depth + 1);
	return errs.length === 0;
}
