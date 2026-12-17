import type { INodeProperties, INodePropertyOptions } from 'n8n-workflow';
import type { ParamSpec } from '../../core/params';
import type { Registrable } from '../../core/registry';

/**
 * Turn framework-independent ParamSpecs into n8n properties that are shown only for
 * one value of a selector field (e.g. assertion "type").
 */
export function specsToProperties(
	selector: string,
	selectorValue: string,
	specs: ParamSpec[],
): INodeProperties[] {
	return specs.map((spec) => {
		const show: Record<string, Array<string | number | boolean>> = { [selector]: [selectorValue] };
		if (spec.showWhen) show[spec.showWhen.param] = spec.showWhen.values;
		const prop: INodeProperties = {
			displayName: spec.displayName,
			name: spec.name,
			type: spec.type,
			default: spec.default,
			description: spec.description,
			displayOptions: { show },
		};
		if (spec.placeholder) prop.placeholder = spec.placeholder;
		if (spec.type === 'options')
			prop.options = (spec.options ?? []).map((o) => ({
				name: o.name,
				value: o.value,
				description: o.description,
			}));
		if (spec.type === 'json') prop.typeOptions = { rows: 6 };
		return prop;
	});
}

/** Options list for a registry (keeps registration order). */
export function registryOptions(items: Registrable[]): INodePropertyOptions[] {
	return items.map((i) => ({ name: i.name, value: i.id, description: i.description }));
}

/** Merge properties that share a name (same param used by several definitions). */
export function dedupeProperties(props: INodeProperties[]): INodeProperties[] {
	const seen = new Map<string, INodeProperties>();
	for (const p of props) {
		const existing = seen.get(p.name);
		if (!existing) {
			seen.set(p.name, p);
			continue;
		}
		const a = existing.displayOptions?.show ?? {};
		const b = p.displayOptions?.show ?? {};
		for (const k of Object.keys(b)) {
			a[k] = Array.from(new Set([...(a[k] ?? []), ...(b[k] ?? [])])) as (typeof a)[string];
		}
	}
	return Array.from(seen.values());
}
