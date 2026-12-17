import type {
	IDataObject,
	IExecuteFunctions,
	IHttpRequestMethods,
	INodeExecutionData,
	INodeType,
	INodeTypeDescription,
} from 'n8n-workflow';
import { NodeConnectionTypes, NodeOperationError, sleep } from 'n8n-workflow';
import { parseEndpoints, Requester, runSla } from '../../core/sla';

export class QaSlaMonitor implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'QA SLA Monitor',
		name: 'qaSlaMonitor',
		icon: { light: 'file:qaSlaMonitor.svg', dark: 'file:qaSlaMonitor.dark.svg' },
		group: ['transform'],
		version: 1,
		subtitle: '={{$parameter["attempts"] + " attempts per endpoint"}}',
		description:
			'Probe a list of URLs several times and report availability, error rate and p50/p95/p99 latency',
		defaults: {
			name: 'QA SLA Monitor',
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
						name: 'Probe Endpoints',
						value: 'probe',
						action: 'Probe endpoints',
						description: 'Measure availability and latency of endpoints',
					},
				],
				default: 'probe',
			},
			{
				displayName: 'Endpoints',
				name: 'endpoints',
				type: 'string',
				typeOptions: { rows: 5 },
				default: '',
				required: true,
				placeholder: 'https://api.example.com/health\nCheckout | https://shop.example.com/api/ping',
				description:
					'One URL per line. Optionally name it: "Name | https://example.com/health". Lines starting with # are ignored.',
			},
			{
				displayName: 'Method',
				name: 'method',
				type: 'options',
				options: [
					{ name: 'GET', value: 'GET' },
					{ name: 'HEAD', value: 'HEAD' },
				],
				default: 'GET',
				required: true,
			},
			{
				displayName: 'Attempts per Endpoint',
				name: 'attempts',
				type: 'number',
				typeOptions: { minValue: 1, maxValue: 1000 },
				default: 5,
				required: true,
			},
			{
				displayName: 'Expected Status',
				name: 'expectedStatus',
				type: 'string',
				default: '2xx,3xx',
				required: true,
				description: 'Status codes that count as success, e.g. 200, 2xx, 200-299, !503',
			},
			{
				displayName: 'Availability Target (%)',
				name: 'availabilityTarget',
				type: 'number',
				typeOptions: { minValue: 0, maxValue: 100, numberPrecision: 3 },
				default: 99,
				required: true,
				description: 'An endpoint breaks its SLA when the share of successful attempts is lower',
			},
			{
				displayName: 'P95 Latency Budget (Ms)',
				name: 'maxP95Ms',
				type: 'number',
				typeOptions: { minValue: 0 },
				default: 0,
				required: true,
				description:
					'An endpoint breaks its SLA when p95 latency is higher. 0 disables the latency check.',
			},
			{
				displayName: 'Output',
				name: 'output',
				type: 'options',
				options: [
					{
						name: 'Endpoints and Summary',
						value: 'all',
						description: 'One item per endpoint plus a final summary item',
					},
					{ name: 'Endpoints Only', value: 'endpoints' },
					{ name: 'Summary Only', value: 'summary' },
				],
				default: 'all',
				required: true,
			},
			{
				displayName: 'Options',
				name: 'options',
				type: 'collection',
				placeholder: 'Add Option',
				default: {},
				options: [
					{
						displayName: 'Delay Between Attempts (Ms)',
						name: 'delayMs',
						type: 'number',
						typeOptions: { minValue: 0 },
						default: 0,
					},
					{
						displayName: 'Ignore SSL Issues (Insecure)',
						name: 'ignoreSsl',
						type: 'boolean',
						default: false,
						description:
							'Whether to accept invalid or self-signed TLS certificates (useful for staging)',
					},
					{
						displayName: 'Include Raw Samples',
						name: 'includeSamples',
						type: 'boolean',
						default: false,
						description:
							'Whether to include every attempt (status, latency, error) in endpoint items',
					},
					{
						displayName: 'Timeout (Ms)',
						name: 'timeoutMs',
						type: 'number',
						typeOptions: { minValue: 1 },
						default: 10000,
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
				const options = this.getNodeParameter('options', i, {}) as IDataObject;
				const ignoreSsl = options.ignoreSsl === true;
				const request: Requester = async ({ url, method, timeoutMs }) => {
					const res = await this.helpers.httpRequest({
						url,
						method: method as IHttpRequestMethods,
						timeout: timeoutMs,
						returnFullResponse: true,
						ignoreHttpStatusErrors: true,
						skipSslCertificateValidation: ignoreSsl,
						encoding: 'text',
						json: false,
					});
					return { statusCode: Number(res.statusCode) };
				};
				const { endpoints, summary } = await runSla(
					{
						endpoints: parseEndpoints(this.getNodeParameter('endpoints', i) as string),
						method: this.getNodeParameter('method', i, 'GET') as string,
						attempts: this.getNodeParameter('attempts', i, 5) as number,
						expectedStatus: this.getNodeParameter('expectedStatus', i, '2xx,3xx') as string,
						availabilityTarget: this.getNodeParameter('availabilityTarget', i, 99) as number,
						maxP95Ms: this.getNodeParameter('maxP95Ms', i, 0) as number,
						timeoutMs: (options.timeoutMs as number | undefined) ?? 10000,
						delayMs: (options.delayMs as number | undefined) ?? 0,
					},
					request,
					sleep,
				);
				const output = this.getNodeParameter('output', i, 'all') as string;
				if (output !== 'summary') {
					for (const e of endpoints) {
						const json = { ...e } as Partial<typeof e>;
						if (options.includeSamples !== true) delete json.samples;
						out.push({ json: json as unknown as IDataObject, pairedItem: { item: i } });
					}
				}
				if (output !== 'endpoints')
					out.push({ json: summary as unknown as IDataObject, pairedItem: { item: i } });
			} catch (error) {
				if (this.continueOnFail()) {
					out.push({ json: { error: (error as Error).message }, pairedItem: { item: i } });
					continue;
				}
				throw new NodeOperationError(this.getNode(), error as Error, { itemIndex: i });
			}
		}
		return [out];
	}
}
