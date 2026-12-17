import type { Rng } from './random';

export interface GeneratorOptions {
	intMin: number;
	intMax: number;
	floatMin: number;
	floatMax: number;
	decimals: number;
	/** ISO date strings */
	dateFrom: string;
	dateTo: string;
	cardBrand: string;
	emailDomain: string;
}

export interface Persona {
	firstName: string;
	lastName: string;
	username: string;
}

export interface GeneratorContext {
	rng: Rng;
	/** 0-based index of the record */
	index: number;
	options: GeneratorOptions;
	/** Consistent person for this record: fullName, email and username agree */
	persona(): Persona;
	/** Consistent location for this record: city, postal code and country agree */
	place(): {
		city: string;
		country: string;
		countryCode: string;
		postalCode: string;
		street: string;
	};
}

/**
 * A field generator. To add one: put it in a file under core/testdata/generators/
 * and register it in core/testdata/index.ts. It appears in the QA Test Data node automatically.
 */
export interface FieldGenerator {
	id: string;
	name: string;
	description: string;
	category:
		| 'Person'
		| 'Internet'
		| 'Location'
		| 'Finance'
		| 'Identifiers'
		| 'Numbers'
		| 'Date & Time'
		| 'Text'
		| 'Company';
	generate(ctx: GeneratorContext): unknown;
}
