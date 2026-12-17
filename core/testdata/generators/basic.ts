import { COMPANY_PREFIXES, COMPANY_SUFFIXES, LOREM } from '../data';
import type { FieldGenerator, GeneratorContext } from '../types';

function uuidV4(c: GeneratorContext): string {
	const h = c.rng.hex(32).split('');
	h[12] = '4';
	h[16] = '89ab'[c.rng.int(0, 3)];
	const s = h.join('');
	return (
		s.slice(0, 8) +
		'-' +
		s.slice(8, 12) +
		'-' +
		s.slice(12, 16) +
		'-' +
		s.slice(16, 20) +
		'-' +
		s.slice(20)
	);
}

function dateBetween(c: GeneratorContext): Date {
	const from = Date.parse(c.options.dateFrom);
	const to = Date.parse(c.options.dateTo);
	if (isNaN(from) || isNaN(to))
		throw new Error('Date From / Date To must be valid dates (e.g. 2024-01-01)');
	return new Date(Math.min(from, to) + Math.floor(c.rng.next() * Math.abs(to - from)));
}

function words(c: GeneratorContext, n: number): string {
	const w: string[] = [];
	for (let i = 0; i < n; i++) w.push(c.rng.pick(LOREM));
	return w.join(' ');
}

export const basicGenerators: FieldGenerator[] = [
	{
		id: 'uuid',
		name: 'UUID',
		category: 'Identifiers',
		description: 'Random (v4-format) UUID',
		generate: uuidV4,
	},
	{
		id: 'sequence',
		name: 'Sequence Number',
		category: 'Identifiers',
		description: '1, 2, 3, ... by item position',
		generate: (c) => c.index + 1,
	},
	{
		id: 'integer',
		name: 'Integer',
		category: 'Numbers',
		description: 'Integer between Integer Min and Integer Max',
		generate: (c) => c.rng.int(c.options.intMin, c.options.intMax),
	},
	{
		id: 'float',
		name: 'Decimal Number',
		category: 'Numbers',
		description: 'Number between Float Min and Float Max',
		generate: (c) => c.rng.float(c.options.floatMin, c.options.floatMax, c.options.decimals),
	},
	{
		id: 'boolean',
		name: 'Boolean',
		category: 'Numbers',
		description: 'True or false',
		generate: (c) => c.rng.bool(),
	},
	{
		id: 'date',
		name: 'Date',
		category: 'Date & Time',
		description: 'Date between Date From and Date To (YYYY-MM-DD)',
		generate: (c) => dateBetween(c).toISOString().slice(0, 10),
	},
	{
		id: 'dateTime',
		name: 'Date Time',
		category: 'Date & Time',
		description: 'ISO 8601 timestamp between Date From and Date To',
		generate: (c) => dateBetween(c).toISOString(),
	},
	{
		id: 'unixTime',
		name: 'Unix Timestamp',
		category: 'Date & Time',
		description: 'Seconds since epoch between Date From and Date To',
		generate: (c) => Math.floor(dateBetween(c).getTime() / 1000),
	},
	{
		id: 'company',
		name: 'Company Name',
		category: 'Company',
		description: 'Fictional company name',
		generate: (c) => c.rng.pick(COMPANY_PREFIXES) + ' ' + c.rng.pick(COMPANY_SUFFIXES),
	},
	{
		id: 'sentence',
		name: 'Sentence',
		category: 'Text',
		description: 'Lorem ipsum sentence',
		generate: (c) => {
			const s = words(c, c.rng.int(6, 12));
			return s.charAt(0).toUpperCase() + s.slice(1) + '.';
		},
	},
	{
		id: 'word',
		name: 'Word',
		category: 'Text',
		description: 'Single lorem ipsum word',
		generate: (c) => c.rng.pick(LOREM),
	},
];
