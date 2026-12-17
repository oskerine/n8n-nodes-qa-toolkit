import type {
	IDataObject,
	IExecuteFunctions,
	INodeExecutionData,
	INodeProperties,
	INodeType,
	INodeTypeDescription,
} from 'n8n-workflow';
import { NodeConnectionTypes, NodeOperationError } from 'n8n-workflow';
import { assertionRegistry, AssertionConfig, runAssertions } from '../../core/assert';
import { dedupeProperties, registryOptions, specsToProperties } from '../shared/params';

const assertionFields: INodeProperties[] = [
	{
		displayName: 'Type',
		name: 'type',
		type: 'options',
		options: registryOptions(assertionRegistry.list()),
		default: 'statusCode',
	},
	{
		displayName: 'Label',
		name: 'label',
		type: 'string',
		default: '',
		placeholder: 'e.g. User ID is present',
		description: 'Optional name shown in results and error messages',
	},
	...dedupeProperties(
		assertionRegistry.list().flatMap((a) => specsToProperties('type', a.id, a.params)),
	),
];

export class QaAssert implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'QA Assert',
		name: 'qaAssert',
		icon: { light: 'file:qaAssert.svg', dark: 'file:qaAssert.dark.svg' },
		group: ['transform'],
		version: 1,
		subtitle: '={{$parameter["onFailure"] === "stop" ? "Stop on failure" : "Route pass / fail"}}',
		description:
			'Check status codes, response times, JSON values and JSON Schema on incoming items',
		defaults: {
			name: 'QA Assert',
		},
		inputs: [NodeConnectionTypes.Main],
		outputs:
			'={{$parameter["onFailure"] === "stop" ? [{"type":"main"}] : [{"type":"main","displayName":"Pass"},{"type":"main","displayName":"Fail"}]}}',
		usableAsTool: true,
		properties: [
			{
				displayName: 'Operation',
				name: 'operation',
				type: 'options',
				noDataExpression: true,
				options: [
					{
						name: 'Assert',
						value: 'assert',
						action: 'Assert items',
						description: 'Run assertions on every incoming item',
					},
				],
				default: 'assert',
			},
			{
				displayName: 'On Failure',
				name: 'onFailure',
				type: 'options',
				noDataExpression: true,
				options: [
					{
						name: 'Route to Fail Output',
						value: 'route',
						description:
							'Items that pass go to the Pass output, items that fail go to the Fail output',
					},
					{
						name: 'Stop Workflow',
						value: 'stop',
						description: 'Throw an error that lists every failed assertion',
					},
				],
				default: 'route',
				required: true,
			},
			{
				displayName: 'Assertions',
				name: 'assertions',
				type: 'fixedCollection',
				placeholder: 'Add Assertion',
				typeOptions: { multipleValues: true, sortable: true },
				default: {},
				options: [{ displayName: 'Assertion', name: 'assertion', values: assertionFields }],
			},
			{
				displayName: 'Options',
				name: 'options',
				type: 'collection',
				placeholder: 'Add Option',
				default: {},
				options: [
					{
						displayName: 'Include Passed Results',
						name: 'includePassed',
						type: 'boolean',
						default: true,
						description: 'Whether to list passed assertions in the report, not only failures',
					},
					{
						displayName: 'Report Field',
						name: 'reportField',
						type: 'string',
						default: 'qa',
						description:
							'Name of the field that receives the assertion report. Leave empty to output items unchanged.',
					},
				],
			},
		],
	};

	async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
		const items = this.getInputData();
		const onFailure = this.getNodeParameter('onFailure', 0) as string;
		const passed: INodeExecutionData[] = [];
		const failed: INodeExecutionData[] = [];

		for (let i = 0; i < items.length; i++) {
			let stopMessage: { message: string; description: string } | undefined;
			try {
				const raw = this.getNodeParameter('assertions.assertion', i, []) as IDataObject[];
				if (raw.length === 0) {
					throw new NodeOperationError(
						this.getNode(),
						'No assertions configured. Add at least one assertion.',
						{ itemIndex: i },
					);
				}
				const options = this.getNodeParameter('options', i, {}) as IDataObject;
				const reportField = options.reportField === undefined ? 'qa' : String(options.reportField);
				const configs: AssertionConfig[] = raw.map((r) => ({
					type: String(r.type ?? 'statusCode'),
					label: r.label as string | undefined,
					params: r,
				}));
				const report = runAssertions(items[i].json, configs);
				const json: IDataObject = { ...items[i].json };
				if (reportField) {
					json[reportField] = {
						...report,
						results:
							options.includePassed === false
								? report.results.filter((r) => !r.passed)
								: report.results,
					} as unknown as IDataObject;
				}
				const out: INodeExecutionData = { json, pairedItem: { item: i } };
				if (items[i].binary) out.binary = items[i].binary;

				if (report.passed) {
					passed.push(out);
				} else if (onFailure === 'stop') {
					stopMessage = {
						message:
							report.failedCount +
							' of ' +
							report.total +
							' assertion(s) failed: ' +
							report.failures.join('; '),
						description: report.failures.join('\n'),
					};
				} else {
					failed.push(out);
				}
			} catch (error) {
				if (this.continueOnFail()) {
					const target = onFailure === 'stop' ? passed : failed;
					target.push({
						json: { ...items[i].json, error: (error as Error).message },
						pairedItem: { item: i },
					});
					continue;
				}
				throw new NodeOperationError(this.getNode(), error as Error, { itemIndex: i });
			}
			if (stopMessage) {
				if (this.continueOnFail()) {
					passed.push({
						json: { ...items[i].json, error: stopMessage.message },
						pairedItem: { item: i },
					});
					continue;
				}
				throw new NodeOperationError(this.getNode(), stopMessage.message, {
					itemIndex: i,
					description: stopMessage.description,
				});
			}
		}

		return onFailure === 'stop' ? [passed] : [passed, failed];
	}
}
