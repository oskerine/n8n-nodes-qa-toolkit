import type {
	IDataObject,
	IExecuteFunctions,
	INodeExecutionData,
	INodeType,
	INodeTypeDescription,
} from 'n8n-workflow';
import { NodeConnectionTypes, NodeOperationError } from 'n8n-workflow';
import { arrayStrategyRegistry, comparatorRegistry, diff } from '../../core/diff';
import { splitList } from '../../core/util/jsonPath';
import { toJsonValue } from '../../core/util/values';
import { registryOptions } from '../shared/params';

export class QaDiff implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'QA Diff',
		name: 'qaDiff',
		icon: { light: 'file:qaDiff.svg', dark: 'file:qaDiff.dark.svg' },
		group: ['transform'],
		version: 1,
		subtitle: 'Compare two JSON values',
		description:
			'Deep-compare two JSON values (e.g. prod vs staging responses) and list added, removed and changed fields',
		defaults: {
			name: 'QA Diff',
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
						name: 'Compare',
						value: 'compare',
						action: 'Compare two JSON values',
						description: 'Deep-compare two JSON values',
					},
				],
				default: 'compare',
			},
			{
				displayName: 'Left (Expected)',
				name: 'left',
				type: 'json',
				default: '{}',
				required: true,
				description:
					'Baseline value, usually an expression that returns the JSON of the reference response',
			},
			{
				displayName: 'Right (Actual)',
				name: 'right',
				type: 'json',
				default: '{}',
				required: true,
				description:
					'Value to compare against the baseline. Fields only here are reported as "added".',
			},
			{
				displayName: 'Array Comparison',
				name: 'arrayStrategy',
				type: 'options',
				options: registryOptions(arrayStrategyRegistry.list()),
				default: 'byIndex',
				required: true,
			},
			{
				displayName: 'Key Field',
				name: 'arrayKey',
				type: 'string',
				default: 'id',
				description: 'Field that identifies array objects, e.g. ID or sku',
				required: true,
				displayOptions: { show: { arrayStrategy: ['byKey'] } },
			},
			{
				displayName: 'Options',
				name: 'options',
				type: 'collection',
				placeholder: 'Add Option',
				default: {},
				options: [
					{
						displayName: 'Comparison Rules',
						name: 'comparators',
						type: 'multiOptions',
						options: registryOptions(comparatorRegistry.list()),
						default: [],
						description: 'Extra rules that let slightly different values count as equal',
					},
					{
						displayName: 'Ignore Paths',
						name: 'ignorePaths',
						type: 'string',
						default: '',
						placeholder: 'meta.requestId, items[*].updatedAt',
						description:
							'Comma- or newline-separated paths to skip, including their children. Use * to match any key or index.',
					},
					{
						displayName: 'Max Differences',
						name: 'maxDifferences',
						type: 'number',
						typeOptions: { minValue: 0 },
						default: 100,
						description: 'Stop after this many differences (0 = no limit)',
					},
					{
						displayName: 'Numeric Tolerance',
						name: 'numericTolerance',
						type: 'number',
						typeOptions: { minValue: 0, numberPrecision: 6 },
						default: 0,
						description:
							'Allowed absolute difference between numbers when the Numeric Tolerance rule is selected',
					},
					{
						displayName: 'Output Field',
						name: 'outputField',
						type: 'string',
						default: 'diff',
						description: 'Field that receives the result. Leave empty to output only the result.',
					},
				],
			},
		],
	};

	async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
		const items = this.getInputData();
		const out: INodeExecutionData[] = [];
		for (let i = 0; i < items.length; i++) {
			try {
				const left = toJsonValue(this.getNodeParameter('left', i), 'Left (Expected)');
				const right = toJsonValue(this.getNodeParameter('right', i), 'Right (Actual)');
				const strategy = this.getNodeParameter('arrayStrategy', i, 'byIndex') as string;
				const options = this.getNodeParameter('options', i, {}) as IDataObject;
				const result = diff(left, right, {
					ignorePaths: splitList((options.ignorePaths as string | undefined) ?? ''),
					arrayStrategy: strategy,
					arrayKey:
						strategy === 'byKey'
							? (this.getNodeParameter('arrayKey', i, 'id') as string)
							: undefined,
					comparators: (options.comparators as string[] | undefined) ?? [],
					numericTolerance: (options.numericTolerance as number | undefined) ?? 0,
					maxDifferences: (options.maxDifferences as number | undefined) ?? 100,
				});
				const field = options.outputField === undefined ? 'diff' : String(options.outputField);
				const json: IDataObject = field
					? { ...items[i].json, [field]: result as unknown as IDataObject }
					: (result as unknown as IDataObject);
				out.push({ json, pairedItem: { item: i } });
			} catch (error) {
				if (this.continueOnFail()) {
					out.push({
						json: { ...items[i].json, error: (error as Error).message },
						pairedItem: { item: i },
					});
					continue;
				}
				throw new NodeOperationError(this.getNode(), error as Error, { itemIndex: i });
			}
		}
		return [out];
	}
}
