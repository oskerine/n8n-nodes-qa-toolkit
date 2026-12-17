import { describe, expect, it } from 'vitest';
import { QaAssert } from '../nodes/QaAssert/QaAssert.node';
import { QaDiff } from '../nodes/QaDiff/QaDiff.node';
import { QaSlaMonitor } from '../nodes/QaSlaMonitor/QaSlaMonitor.node';
import { QaTestData } from '../nodes/QaTestData/QaTestData.node';
import pkg from '../package.json';

describe('node descriptions', () => {
	const nodes = [new QaAssert(), new QaDiff(), new QaSlaMonitor(), new QaTestData()];
	it('are registered in package.json and consistently named', () => {
		for (const n of nodes) {
			const cls = n.constructor.name;
			expect(n.description.name).toBe(cls.charAt(0).toLowerCase() + cls.slice(1));
			expect(n.description.displayName.startsWith('QA ')).toBe(true);
			expect(pkg.n8n.nodes).toContain('dist/nodes/' + cls + '/' + cls + '.node.js');
		}
	});
	it('have unique property names at each level of the assertion collection', () => {
		const assertion = new QaAssert().description.properties.find((p) => p.name === 'assertions');
		const values = (assertion?.options?.[0] as { values: Array<{ name: string }> }).values.map(
			(v) => v.name,
		);
		expect(new Set(values).size).toBe(values.length);
	});
});
