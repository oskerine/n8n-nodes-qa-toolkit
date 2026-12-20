# n8n-nodes-qa-toolkit

[![CI](https://github.com/oskerine/n8n-nodes-qa-toolkit/actions/workflows/ci.yml/badge.svg)](https://github.com/oskerine/n8n-nodes-qa-toolkit/actions/workflows/ci.yml)
[![npm](https://img.shields.io/npm/v/n8n-nodes-qa-toolkit.svg)](https://www.npmjs.com/package/n8n-nodes-qa-toolkit)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)

QA and API-testing nodes for [n8n](https://n8n.io). Turn any workflow into an API check, a contract test, a
prod-vs-staging comparison, an SLA monitor or a test-data factory, without leaving n8n and without extra services.

| Node | What it does |
| --- | --- |
| **QA Assert** | Assert status codes, response time, JSON path values (equals, contains, regex, exists, type, length, numeric comparisons) and JSON Schema. Route items to **Pass** / **Fail** outputs or stop the workflow with a clear error. |
| **QA Diff** | Deep-compare two JSON values. Lists added / removed / changed fields with paths. Ignore paths with wildcards, match arrays by index, ignoring order, or by a key field, numeric tolerance and other comparison rules. |
| **QA SLA Monitor** | Probe a list of URLs N times. Per-endpoint availability, error rate, status-code histogram and min/avg/p50/p90/p95/p99 latency, plus an overall summary and an SLA verdict. |
| **QA Test Data** | Seedable fake data: names, emails (reserved test domains), phones (fictional 555-01XX), UUIDs, numbers, dates, addresses, Luhn-valid **test** card numbers and more. Same seed, same data. |

- **Zero runtime dependencies.** The JSON Schema validator, diff engine, statistics and data generators are built in.
- **No credentials, no accounts, no telemetry.** Nothing leaves your n8n instance except the HTTP probes you configure.
- **Free and open source (MIT).** There is no paid tier.

## Installation

Self-hosted n8n: **Settings > Community Nodes > Install**, enter `n8n-nodes-qa-toolkit`, accept the risk prompt, and install.
See the [community nodes installation guide](https://docs.n8n.io/integrations/community-nodes/installation/).

Manual install (e.g. Docker with a mounted `~/.n8n`):

~~~bash
cd ~/.n8n/nodes
npm install n8n-nodes-qa-toolkit
# restart n8n
~~~

Requires n8n 1.x or 2.x (built against `n8nNodesApiVersion: 1`). Tested on n8n 2.50.

## Nodes

### QA Assert

Add one or more assertions. Every incoming item is checked against all of them.

| Assertion | Parameters | Example |
| --- | --- | --- |
| Status Code | field (default `statusCode`), spec | `200`, `200,201`, `2xx`, `200-299`, `2xx,!204` |
| Response Time | field (default `latencyMs`), max ms | fail when `latencyMs > 800` |
| JSON Path | path, operator, expected value | `body.data[0].id` equals `42`; `headers["content-type"]` contains `json`; `body.email` matches `/^[^@]+@example\.com$/i` |
| JSON Schema | path to validate (empty = whole item), schema | draft-07 / 2020-12 subset, see below |
| Text Match | field (default `body`), mode (`contains` or `regex`), expected text | `body.raw` contains `insufficient funds`; `body.message` matches `/error\s+code/i` |

JSON Path operators: Equals, Does Not Equal, Contains, Does Not Contain, Exists, Does Not Exist, Matches Regex,
Greater/Less Than (or Equal), Is Type (`string`, `number`, `integer`, `boolean`, `object`, `array`, `null`),
Length Equals, Is Empty, Is Not Empty. Expected values are parsed as JSON when possible (`42`, `true`, `{"a":1}`), so `"42"` and `42` both work for numbers.

JSON Schema keywords: `type`, `enum`, `const`, `properties`, `required`, `additionalProperties`, `patternProperties`, `propertyNames`,
`min/maxProperties`, `items` (schema or tuple), `prefixItems`, `contains`, `min/maxItems`, `uniqueItems`, `min/maxLength`, `pattern`,
`format` (email, uuid, date-time, date, time, uri, ipv4, hostname), `minimum`, `maximum`, `exclusiveMinimum/Maximum`, `multipleOf`,
`allOf`, `anyOf`, `oneOf`, `not`, `if/then/else`, `dependentRequired` and local `$ref` (`#/definitions/...`, `#/$defs/...`).

**On Failure**
- *Route to Fail Output* (default): two outputs, **Pass** and **Fail**. Connect Fail to Slack, email or a ticket.
- *Stop Workflow*: one output; the first failing item throws an error such as
  `1 of 2 assertion(s) failed: Adult: Expected age to be >= 18, but it was 14`.

Each item gets a report in the `qa` field (configurable):

~~~json
{
  "passed": false, "total": 4, "passedCount": 1, "failedCount": 3,
  "failures": ["Returns 200: Expected status 200 but got 404", "..."],
  "results": [{ "type": "statusCode", "label": "Returns 200", "passed": false, "actual": 404, "expected": "200", "message": "Expected status 200 but got 404" }]
}
~~~

> Tip: to assert on HTTP status and headers, enable **Options > Response > Include Response Headers and Status** in the HTTP Request node
> (and **Never Error** if you want 4xx/5xx to reach the assertion instead of failing the HTTP node).

### QA Diff

Set **Left (Expected)** and **Right (Actual)**, usually to expressions such as `{{ $json.prod }}` and `{{ $json.staging }}`
or `{{ $('Prod API').item.json.body }}`. Output:

~~~json
{
  "diff": {
    "equal": false, "differenceCount": 5, "added": 2, "removed": 1, "changed": 2, "truncated": false,
    "differences": [
      { "path": "meta.version", "kind": "changed", "left": "2.3.0", "right": "2.4.0-rc1" },
      { "path": "items[0].price", "kind": "changed", "left": 19.99, "right": 21.99 },
      { "path": "items[1]", "kind": "removed", "left": { "id": 2, "sku": "B-2" } },
      { "path": "items[2]", "kind": "added", "right": { "id": 4, "sku": "D-4" } },
      { "path": "discount", "kind": "added", "right": null }
    ]
  }
}
~~~

- **Ignore Paths**: `meta.requestId, items[*].updatedAt` (a path also ignores everything below it).
- **Array Comparison**: By Index, Ignore Order (multiset), or Match by Key Field (e.g. `id`). Paths use the left index.
- **Comparison Rules**: Numeric Tolerance, Ignore Case, Ignore Surrounding Whitespace, Loose Types (`"1"` equals `1`).
- Kinds: `added` (only on the right), `removed` (only on the left), `changed`, `typeChanged`.

Follow it with QA Assert (`diff.equal` equals `true`) to get Pass/Fail routing.

### QA SLA Monitor

~~~text
https://api.example.com/health
Checkout | https://shop.example.com/api/ping
# lines starting with # are ignored
~~~

Parameters: method (GET/HEAD), attempts per endpoint, expected status (default `2xx,3xx`), availability target (%), p95 latency
budget (ms, 0 = off), output (endpoints + summary, endpoints only, summary only). Options: delay between attempts, timeout,
ignore TLS errors, include raw samples. Uses n8n's built-in HTTP helper, so proxy settings of your instance apply.

Endpoint item (real output from the example workflow):

~~~json
{
  "type": "endpoint", "name": "Always 503", "url": "https://httpbin.org/status/503", "method": "GET",
  "attempts": 5, "successes": 0, "failures": 5, "errorRate": 100, "availability": 0,
  "statusCodes": { "503": 5 },
  "latencyMs": { "min": 28, "max": 31, "avg": 29.4, "p50": 29, "p90": 30.6, "p95": 30.8, "p99": 30.96 },
  "errors": ["Unexpected status 503 (expected 2xx)"],
  "slaMet": false, "slaViolations": ["availability 0% < target 99%"]
}
~~~

The summary item (`"type": "summary"`) has totals, overall availability and percentiles, `slaMet` and `failingEndpoints`.
Run it from a Schedule Trigger and send the Fail branch of a QA Assert (`slaMet` equals `true`) to your alert channel.
Percentiles use linear interpolation (same as NumPy's default). Latency is measured around n8n's HTTP call, so it includes DNS/TLS.

### QA Test Data

Choose the number of items, a seed (0 = random) and the fields: output name plus generator. Dots in names create nested objects
(`customer.email`). Without fields you get `id, firstName, lastName, email, phone, createdAt`.

Generators: UUID, Sequence Number, Integer, Decimal Number, Boolean, Date, Date Time, Unix Timestamp, First/Last/Full Name, Username,
Email, Phone (Fictional), Birth Date, Job Title, URL, IPv4 Address, Password, User Agent, Street Address, City, Postal Code,
Country, Country Code, Address (Object), Latitude, Longitude, Card Number (Test), Card (Object, Test), Amount, Currency Code,
Company Name, Sentence, Word.

- **Deterministic**: item *N* is the same for a given seed even if you change the count. Turn on **Include Meta** to output the seed.
- **Consistent records**: name, username and email of one item match; city, postal code and country match.
- **Safe by design**: emails and URLs use RFC 2606 domains (`example.com/org/net`), IPs use RFC 5737 documentation ranges, phone numbers
  use the fictional 555-01XX range. Card numbers are random and pass the Luhn check, for **test environments only**.

## Example workflows

Import any file from [`examples/`](examples) (**Workflows > Import from File**):

| File | Shows |
| --- | --- |
| [`01-qa-assert-api-contract.json`](examples/01-qa-assert-api-contract.json) | HTTP Request to a public API, four assertions incl. JSON Schema, Pass/Fail branches (one item passes, the 404 fails). |
| [`02-qa-diff-prod-vs-staging.json`](examples/02-qa-diff-prod-vs-staging.json) | Compare two responses with ignored paths, key-based array matching and numeric tolerance. |
| [`03-qa-sla-monitor-alert.json`](examples/03-qa-sla-monitor-alert.json) | Probe three endpoints 5x each, route endpoints that break the SLA to an alert branch. |
| [`04-qa-test-data-seeded-users.json`](examples/04-qa-test-data-seeded-users.json) | Generate 5 seeded users and validate them with QA Assert + JSON Schema. |
| [`05-signup-e2e-test.json`](examples/05-signup-e2e-test.json) | Sign-up end-to-end test across all three Oskerine packages: check the sign-up response, wait for the email at the generated test address and record the outcome in TestRail. Covers the "HTTP 200 but no email" failure. Needs `n8n-nodes-mailosaur` and `n8n-nodes-testrail` installed too, and your own test stand, Mailosaur inbox and TestRail run/case IDs. |

Examples 01–04 are executed against a real n8n instance before each release (see [CONTRIBUTING.md](CONTRIBUTING.md#end-to-end-check-in-a-real-n8n)). Example 05 combines all three Oskerine packages and depends on external test services.

## Roadmap

Ideas and contributions are welcome, open an issue to discuss:

- **QA Report**: turn assertion results into JUnit XML, Markdown or HTML (for CI dashboards, Slack and email summaries).
- **QA Contract**: validate responses against an OpenAPI 3 document (status, headers, body schema per operation).
- **QA SSL & DNS Monitor**: certificate expiry, chain and hostname checks; DNS record assertions.
- **QA Load**: small concurrent load tests (RPS, concurrency, ramp-up) with the same latency statistics.
- More assertion types: header assertions, XML/HTML (XPath/CSS selector), array "every/some" checks.
- QA Diff: Equal / Different outputs; text and line diff mode.
- More generators and locales; CSV/JSON export of generated datasets.

## Development

~~~bash
npm ci
npm run build      # compile to dist/
npm run lint       # n8n community node lint rules
npm test           # unit tests (vitest)
npm run dev        # start n8n with the nodes loaded, hot reload
~~~

The code is split into a framework-independent core (`core/`, no n8n imports) and thin n8n node wrappers (`nodes/`).
New assertion types, diff rules and data generators are one file plus one line of registration. See [CONTRIBUTING.md](CONTRIBUTING.md).

## Security and privacy

The nodes don't read environment variables or files and don't call any service except the URLs you configure in QA SLA Monitor.
To report a vulnerability, see [SECURITY.md](SECURITY.md).

## Related Oskerine packages

Each package works on its own; together they cover a full sign-up test in an n8n workflow.

- [n8n-nodes-mailosaur](https://github.com/oskerine/n8n-nodes-mailosaur) — wait for test emails and SMS, extract verification codes and magic links.
- [n8n-nodes-testrail](https://github.com/oskerine/n8n-nodes-testrail) — create runs from CI and submit test results in bulk.

## License

[MIT](LICENSE) © 2026 Al Tikhonou
