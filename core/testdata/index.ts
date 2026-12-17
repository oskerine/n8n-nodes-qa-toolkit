import { Registry } from '../registry';
import { FIRST_NAMES, LAST_NAMES, PLACES, STREET_NAMES, STREET_SUFFIXES } from './data';
import { basicGenerators } from './generators/basic';
import { financeGenerators } from './generators/finance';
import { internetGenerators } from './generators/internet';
import { locationGenerators } from './generators/location';
import { personGenerators } from './generators/person';
import { deriveSeed, Rng } from './random';
import type { FieldGenerator, GeneratorContext, GeneratorOptions, Persona } from './types';

export * from './random';
export * from './types';

/** Register new generators here. */
export const generatorRegistry = new Registry<FieldGenerator>('generator').registerAll([
	...basicGenerators,
	...personGenerators,
	...internetGenerators,
	...locationGenerators,
	...financeGenerators,
]);

export const DEFAULT_OPTIONS: GeneratorOptions = {
	intMin: 0,
	intMax: 1000,
	floatMin: 0,
	floatMax: 1000,
	decimals: 2,
	dateFrom: '2020-01-01',
	dateTo: '2030-12-31',
	cardBrand: 'random',
	emailDomain: 'example.com',
};

export interface FieldSpec {
	/** Output key; supports dot notation for nesting (user.email) */
	name: string;
	generator: string;
}

export const DEFAULT_FIELDS: FieldSpec[] = [
	{ name: 'id', generator: 'uuid' },
	{ name: 'firstName', generator: 'firstName' },
	{ name: 'lastName', generator: 'lastName' },
	{ name: 'email', generator: 'email' },
	{ name: 'phone', generator: 'phone' },
	{ name: 'createdAt', generator: 'dateTime' },
];

function fillPattern(rng: Rng, pattern: string): string {
	return pattern.replace(/[#A]/g, (ch) =>
		ch === '#' ? String(rng.int(0, 9)) : String.fromCharCode(65 + rng.int(0, 25)),
	);
}

function slug(s: string): string {
	return s
		.normalize('NFD')
		.replace(/[\u0300-\u036f]/g, '')
		.toLowerCase()
		.replace(/[^a-z0-9]/g, '');
}

export function createContext(
	seed: number,
	index: number,
	options: GeneratorOptions,
): GeneratorContext {
	const rng = new Rng(deriveSeed(seed, index));
	// persona and place use their own streams so adding a field never changes them
	const personaRng = new Rng(deriveSeed(seed ^ 0x5bd1e995, index));
	const placeRng = new Rng(deriveSeed(seed ^ 0x27d4eb2d, index));
	let persona: Persona | undefined;
	let place: ReturnType<GeneratorContext['place']> | undefined;
	return {
		rng,
		index,
		options,
		persona() {
			if (!persona) {
				const firstName = personaRng.pick(FIRST_NAMES);
				const lastName = personaRng.pick(LAST_NAMES);
				persona = {
					firstName,
					lastName,
					username: slug(firstName) + '.' + slug(lastName) + personaRng.int(1, 999),
				};
			}
			return persona;
		},
		place() {
			if (!place) {
				const [city, country, countryCode, pattern] = placeRng.pick(PLACES);
				place = {
					street:
						placeRng.int(1, 9999) +
						' ' +
						placeRng.pick(STREET_NAMES) +
						' ' +
						placeRng.pick(STREET_SUFFIXES),
					city,
					postalCode: fillPattern(placeRng, pattern),
					country,
					countryCode,
				};
			}
			return place;
		},
	};
}

function setDeep(target: Record<string, unknown>, path: string, value: unknown): void {
	const parts = path.split('.').filter(Boolean);
	let cur = target;
	for (let i = 0; i < parts.length - 1; i++) {
		const next = cur[parts[i]];
		if (next === null || typeof next !== 'object' || Array.isArray(next)) cur[parts[i]] = {};
		cur = cur[parts[i]] as Record<string, unknown>;
	}
	cur[parts[parts.length - 1]] = value;
}

export function generateRecord(
	fields: FieldSpec[],
	seed: number,
	index: number,
	options: Partial<GeneratorOptions> = {},
	registry = generatorRegistry,
): Record<string, unknown> {
	const ctx = createContext(seed, index, { ...DEFAULT_OPTIONS, ...options });
	const record: Record<string, unknown> = {};
	for (const f of fields) {
		const name = (f.name || f.generator).trim();
		setDeep(record, name, registry.get(f.generator).generate(ctx));
	}
	return record;
}

export function generateRecords(
	fields: FieldSpec[],
	count: number,
	seed: number,
	options: Partial<GeneratorOptions> = {},
	registry = generatorRegistry,
): Array<Record<string, unknown>> {
	if (!Number.isInteger(count) || count < 0)
		throw new Error('Count must be a non-negative integer');
	if (count > 100000) throw new Error('Count is limited to 100000 items per run');
	const list = fields.length ? fields : DEFAULT_FIELDS;
	const out: Array<Record<string, unknown>> = [];
	for (let i = 0; i < count; i++) out.push(generateRecord(list, seed, i, options, registry));
	return out;
}

export function randomSeed(): number {
	return Math.floor(Math.random() * 2147483647) + 1;
}
