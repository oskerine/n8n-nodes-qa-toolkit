import type { FieldGenerator } from '../types';

export const internetGenerators: FieldGenerator[] = [
	{
		id: 'url',
		name: 'URL',
		category: 'Internet',
		description: 'HTTPS URL on a reserved example domain',
		generate: (c) =>
			'https://' +
			c.rng.pick(['www.', 'api.', 'app.', '']) +
			c.rng.pick(['example.com', 'example.org', 'example.net']) +
			'/' +
			c.rng.pick(['users', 'orders', 'items', 'docs']) +
			'/' +
			c.rng.int(1, 9999),
	},
	{
		id: 'ipv4',
		name: 'IPv4 Address',
		category: 'Internet',
		description: 'Address from documentation ranges (RFC 5737)',
		generate: (c) => c.rng.pick(['192.0.2.', '198.51.100.', '203.0.113.']) + c.rng.int(1, 254),
	},
	{
		id: 'password',
		name: 'Password',
		category: 'Internet',
		description: '16-character password with upper, lower, digit and symbol',
		generate: (c) => {
			const sets = [
				'ABCDEFGHJKLMNPQRSTUVWXYZ',
				'abcdefghijkmnopqrstuvwxyz',
				'23456789',
				'!@#$%^&*-_',
			];
			const chars = sets.map((s) => c.rng.pick(s.split('')));
			const all = sets.join('').split('');
			while (chars.length < 16) chars.push(c.rng.pick(all));
			for (let i = chars.length - 1; i > 0; i--) {
				const j = c.rng.int(0, i);
				const t = chars[i];
				chars[i] = chars[j];
				chars[j] = t;
			}
			return chars.join('');
		},
	},
	{
		id: 'userAgent',
		name: 'User Agent',
		category: 'Internet',
		description: 'Common browser user agent string',
		generate: (c) =>
			c.rng.pick([
				'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36',
				'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_4) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Safari/605.1.15',
				'Mozilla/5.0 (X11; Linux x86_64; rv:125.0) Gecko/20100101 Firefox/125.0',
				'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148',
			]),
	},
];
