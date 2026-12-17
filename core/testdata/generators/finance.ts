import { CARD_BRANDS, CURRENCIES } from '../data';
import { luhnCheckDigit } from '../random';
import type { FieldGenerator, GeneratorContext } from '../types';

function brandId(c: GeneratorContext): string {
	const b = c.options.cardBrand;
	return b && b !== 'random' && CARD_BRANDS[b] ? b : c.rng.pick(Object.keys(CARD_BRANDS));
}

export function cardNumber(c: GeneratorContext, brand: string): string {
	const def = CARD_BRANDS[brand];
	const prefix = c.rng.pick(def.prefixes);
	const body = prefix + c.rng.digits(def.length - prefix.length - 1);
	return body + luhnCheckDigit(body);
}

export const financeGenerators: FieldGenerator[] = [
	{
		id: 'creditCardNumber',
		name: 'Card Number (Test)',
		category: 'Finance',
		description: 'Random Luhn-valid card number for test environments (brand set in options)',
		generate: (c) => cardNumber(c, brandId(c)),
	},
	{
		id: 'creditCard',
		name: 'Card (Object, Test)',
		category: 'Finance',
		description: 'Object with brand, number (Luhn-valid), expiry (MM/YY, in the future) and cvv',
		generate: (c) => {
			const brand = brandId(c);
			const year = (new Date().getUTCFullYear() + c.rng.int(1, 5)) % 100;
			return {
				brand: CARD_BRANDS[brand].name,
				number: cardNumber(c, brand),
				expiry: String(c.rng.int(1, 12)).padStart(2, '0') + '/' + String(year).padStart(2, '0'),
				cvv: c.rng.digits(brand === 'amex' ? 4 : 3),
			};
		},
	},
	{
		id: 'amount',
		name: 'Amount',
		category: 'Finance',
		description: 'Money amount between Float Min and Float Max with 2 decimals',
		generate: (c) => c.rng.float(c.options.floatMin, c.options.floatMax, 2),
	},
	{
		id: 'currency',
		name: 'Currency Code',
		category: 'Finance',
		description: 'ISO 4217 currency code',
		generate: (c) => c.rng.pick(CURRENCIES),
	},
];
