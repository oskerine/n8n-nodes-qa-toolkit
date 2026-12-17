import type { FieldGenerator } from '../types';

export const personGenerators: FieldGenerator[] = [
	{
		id: 'firstName',
		name: 'First Name',
		category: 'Person',
		description: 'Given name',
		generate: (c) => c.persona().firstName,
	},
	{
		id: 'lastName',
		name: 'Last Name',
		category: 'Person',
		description: 'Family name',
		generate: (c) => c.persona().lastName,
	},
	{
		id: 'fullName',
		name: 'Full Name',
		category: 'Person',
		description: 'First and last name',
		generate: (c) => c.persona().firstName + ' ' + c.persona().lastName,
	},
	{
		id: 'username',
		name: 'Username',
		category: 'Person',
		description: 'Lowercase username derived from the name',
		generate: (c) => c.persona().username,
	},
	{
		id: 'email',
		name: 'Email',
		category: 'Person',
		description:
			'Email on a reserved test domain (example.com by default), consistent with the name',
		generate: (c) => c.persona().username + '@' + c.options.emailDomain,
	},
	{
		id: 'phone',
		name: 'Phone (Fictional)',
		category: 'Person',
		description: 'US number in the fictional 555-01XX range',
		generate: (c) => '+1-' + c.rng.int(201, 989) + '-555-01' + c.rng.digits(2),
	},
	{
		id: 'birthDate',
		name: 'Birth Date',
		category: 'Person',
		description: 'Date of birth for an adult aged 18-80 (YYYY-MM-DD)',
		generate: (c) => {
			const year = new Date().getUTCFullYear() - c.rng.int(18, 80);
			const d = new Date(Date.UTC(year, c.rng.int(0, 11), c.rng.int(1, 28)));
			return d.toISOString().slice(0, 10);
		},
	},
	{
		id: 'jobTitle',
		name: 'Job Title',
		category: 'Person',
		description: 'Job title',
		generate: (c) =>
			c.rng.pick([
				'QA Engineer',
				'Software Engineer',
				'Product Manager',
				'Data Analyst',
				'DevOps Engineer',
				'Designer',
				'Support Specialist',
				'SRE',
			]),
	},
];
