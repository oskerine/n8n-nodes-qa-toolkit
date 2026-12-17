import type {
	IDataObject,
	IExecuteFunctions,
	INodeExecutionData,
	INodeType,
	INodeTypeDescription,
} from 'n8n-workflow';
import { NodeConnectionTypes, NodeOperationError } from 'n8n-workflow';
import { CARD_BRANDS } from '../../core/testdata/data';
import {
	DEFAULT_OPTIONS,
	FieldSpec,
	generateRecords,
	generatorRegistry,
	GeneratorOptions,
	randomSeed,
} from '../../core/testdata';

const generatorOptions = generatorRegistry
	.list()
	.map((g) => ({ name: g.name, value: g.id, description: g.category + ': ' + g.description }))
	.sort((a, b) => a.name.localeCompare(b.name));

export class QaTestData implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'QA Test Data',
		name: 'qaTestData',
		icon: { light: 'file:qaTestData.svg', dark: 'file:qaTestData.dark.svg' },
		group: ['transform'],
		version: 1,
		subtitle: '={{$parameter["count"] + " items"}}',
		description:
			'Generate seedable fake test data: names, emails, UUIDs, numbers, dates, addresses and Luhn-valid test card numbers',
		defaults: {
			name: 'QA Test Data',
		},
		inputs: [NodeConnectionTypes.Main],
		outputs: [NodeConnectionTypes.Main],
		usableAsTool: true,
		properties: [
			{
				displayName: 'Operation',
				name: 'operation',
				type: 'options',
				noDataExpression: true,
				options: [
					{
						name: 'Generate',
						value: 'generate',
						action: 'Generate test data',
						description: 'Generate fake test data items',
					},
				],
				default: 'generate',
			},
			{
				displayName: 'Number of Items',
				name: 'count',
				type: 'number',
				typeOptions: { minValue: 1, maxValue: 100000 },
				default: 10,
				required: true,
			},
			{
				displayName: 'Seed',
				name: 'seed',
				type: 'number',
				default: 0,
				required: true,
				description:
					'Same seed = same data on every run. 0 picks a random seed (it is reported in the output when Include Meta is on).',
			},
			{
				displayName: 'Fields',
				name: 'fields',
				type: 'fixedCollection',
				placeholder: 'Add Field',
				typeOptions: { multipleValues: true, sortable: true },
				default: {},
				description:
					'Fields to generate. If empty: ID, firstName, lastName, email, phone, createdAt.',
				options: [
					{
						displayName: 'Field',
						name: 'field',
						values: [
							{
								displayName: 'Field Name',
								name: 'name',
								type: 'string',
								default: '',
								placeholder: 'e.g. email or customer.email',
								description:
									'Output key. Dots create nested objects. Defaults to the generator name.',
							},
							{
								displayName: 'Generator',
								name: 'generator',
								type: 'options',
								options: generatorOptions,
								default: 'uuid',
							},
						],
					},
				],
			},
			{
				displayName: 'Options',
				name: 'options',
				type: 'collection',
				placeholder: 'Add Option',
				default: {},
				options: [
					{
						displayName: 'Card Brand',
						name: 'cardBrand',
						type: 'options',
						options: [
							{ name: 'Random', value: 'random' },
							...Object.keys(CARD_BRANDS).map((k) => ({ name: CARD_BRANDS[k].name, value: k })),
						],
						default: 'random',
					},
					{
						displayName: 'Date From',
						name: 'dateFrom',
						type: 'string',
						default: '2020-01-01',
						placeholder: '2024-01-01',
					},
					{
						displayName: 'Date To',
						name: 'dateTo',
						type: 'string',
						default: '2030-12-31',
						placeholder: '2025-12-31',
					},
					{
						displayName: 'Decimals',
						name: 'decimals',
						type: 'number',
						typeOptions: { minValue: 0, maxValue: 10 },
						default: 2,
					},
					{
						displayName: 'Email Domain',
						name: 'emailDomain',
						type: 'string',
						default: 'example.com',
						description:
							'Keep a reserved domain (example.com/org/net) so test emails never reach real inboxes',
					},
					{
						displayName: 'Float Max',
						name: 'floatMax',
						type: 'number',
						typeOptions: { numberPrecision: 4 },
						default: 1000,
					},
					{
						displayName: 'Float Min',
						name: 'floatMin',
						type: 'number',
						typeOptions: { numberPrecision: 4 },
						default: 0,
					},
					{
						displayName: 'Include Meta',
						name: 'includeMeta',
						type: 'boolean',
						default: false,
						description:
							'Whether to add a _meta field with the seed and item index (to reproduce a run)',
					},
					{
						displayName: 'Integer Max',
						name: 'intMax',
						type: 'number',
						default: 1000,
					},
					{
						displayName: 'Integer Min',
						name: 'intMin',
						type: 'number',
						default: 0,
					},
				],
			},
		],
	};

	async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
		try {
			const count = this.getNodeParameter('count', 0, 10) as number;
			const seedParam = this.getNodeParameter('seed', 0, 0) as number;
			const seed = seedParam && Number.isFinite(seedParam) ? Math.floor(seedParam) : randomSeed();
			const fields = ((this.getNodeParameter('fields.field', 0, []) as IDataObject[]) ?? []).map(
				(f): FieldSpec => ({
					name: String(f.name ?? '') || String(f.generator),
					generator: String(f.generator),
				}),
			);
			const options = this.getNodeParameter('options', 0, {}) as IDataObject;
			const genOptions: Partial<GeneratorOptions> = {};
			for (const k of Object.keys(DEFAULT_OPTIONS) as Array<keyof GeneratorOptions>) {
				if (options[k] !== undefined && options[k] !== '')
					(genOptions as IDataObject)[k] = options[k];
			}
			const records = generateRecords(fields, count, seed, genOptions);
			return [
				records.map((r, index) => ({
					json: (options.includeMeta === true
						? { ...r, _meta: { seed, index } }
						: r) as IDataObject,
					pairedItem: { item: 0 },
				})),
			];
		} catch (error) {
			if (this.continueOnFail())
				return [[{ json: { error: (error as Error).message }, pairedItem: { item: 0 } }]];
			throw new NodeOperationError(this.getNode(), error as Error);
		}
	}
}
