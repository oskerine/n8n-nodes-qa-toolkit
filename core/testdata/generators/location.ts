import type { FieldGenerator } from '../types';

export const locationGenerators: FieldGenerator[] = [
	{
		id: 'street',
		name: 'Street Address',
		category: 'Location',
		description: 'House number and street',
		generate: (c) => c.place().street,
	},
	{
		id: 'city',
		name: 'City',
		category: 'Location',
		description: 'City name',
		generate: (c) => c.place().city,
	},
	{
		id: 'postalCode',
		name: 'Postal Code',
		category: 'Location',
		description: 'Postal code in the format of the record country',
		generate: (c) => c.place().postalCode,
	},
	{
		id: 'country',
		name: 'Country',
		category: 'Location',
		description: 'Country name',
		generate: (c) => c.place().country,
	},
	{
		id: 'countryCode',
		name: 'Country Code',
		category: 'Location',
		description: 'ISO 3166-1 alpha-2 code',
		generate: (c) => c.place().countryCode,
	},
	{
		id: 'address',
		name: 'Address (Object)',
		category: 'Location',
		description: 'Object with street, city, postalCode, country and countryCode',
		generate: (c) => ({ ...c.place() }),
	},
	{
		id: 'latitude',
		name: 'Latitude',
		category: 'Location',
		description: 'Latitude between -90 and 90 (6 decimals)',
		generate: (c) => c.rng.float(-90, 90, 6),
	},
	{
		id: 'longitude',
		name: 'Longitude',
		category: 'Location',
		description: 'Longitude between -180 and 180 (6 decimals)',
		generate: (c) => c.rng.float(-180, 180, 6),
	},
];
