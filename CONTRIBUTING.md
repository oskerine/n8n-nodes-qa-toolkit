# Contributing to n8n-nodes-qa-toolkit

Thanks for helping! Bug reports, ideas, docs fixes and code are all welcome. By participating you agree to the
[Code of Conduct](CODE_OF_CONDUCT.md).

## Quick start

~~~bash
git clone https://github.com/alxtikhonov/n8n-nodes-qa-toolkit.git
cd n8n-nodes-qa-toolkit
npm ci
npm test && npm run lint && npm run build
npm run dev   # opens n8n at http://localhost:5678 with these nodes loaded
~~~

Node.js 20+ (CI uses the current LTS).

## Project layout

~~~text
core/                      framework-independent logic, never imports n8n
  registry.ts              generic Registry<T> used by every extension point
  params.ts                ParamSpec: UI-agnostic parameter description
  util/                    jsonPath, values (deepEqual...), jsonSchema, statusSpec
  assert/                  assertion engine + assertions/<type>.ts
  diff/                    diff engine + arrayStrategies.ts + comparators.ts
  sla/                     runner (injected HTTP client) + stats (percentiles)
  testdata/                generator engine + generators/<group>.ts + data.ts
nodes/
  shared/params.ts         ParamSpec -> n8n properties adapter
  Qa<Name>/Qa<Name>.node.ts      thin n8n wrapper (parameters in, core call, items out)
  Qa<Name>/Qa<Name>.node.json    codex (categories, docs link)
  Qa<Name>/qa<Name>.svg + qa<Name>.dark.svg   icons
test/                      vitest unit tests (core + node descriptions)
examples/                  importable workflows, also used for the end-to-end check
~~~

Rules that keep the package eligible for n8n verification:

- **No runtime dependencies.** Only `devDependencies` and the `n8n-workflow` peer dependency.
- No environment variables, no file system access, no `setTimeout` (use `sleep` from `n8n-workflow`), no `console` in nodes.
- Node UI and docs in English. `npm run lint` must pass with zero warnings.
- Errors thrown from nodes must be `NodeOperationError` (core code may throw plain `Error`; wrappers convert them).

## How to add a new assertion type

1. Create `core/assert/assertions/myCheck.ts`:

~~~ts
import { str } from '../../params';
import { getPath } from '../../util/jsonPath';
import type { AssertionDefinition } from '../types';

export const headerAssertion: AssertionDefinition = {
	id: 'header',                       // camelCase, stored in workflows: never rename after release
	name: 'Header',
	description: 'A response header exists and contains a value',
	params: [
		{ name: 'headerName', displayName: 'Header Name', type: 'string', default: 'content-type' },
		{ name: 'headerContains', displayName: 'Contains', type: 'string', default: '' },
	],
	evaluate(data, params) {
		const name = str(params, 'headerName').toLowerCase();
		const found = getPath(data, ['headers', name]);
		const value = found.found ? String(found.value) : '';
		const passed = found.found && value.includes(str(params, 'headerContains'));
		return { passed, actual: found.value, message: passed ? 'Header ' + name + ' OK' : 'Header ' + name + ' was ' + (found.found ? value : '(missing)') };
	},
};
~~~

2. Register it in `core/assert/index.ts` (add it to the `registerAll([...])` list).
3. Add tests in `test/assert.test.ts`. Parameter names must be unique across all assertion types
   (`test/nodes.test.ts` checks this). The QA Assert UI is generated from `params`; nothing to change in `nodes/`.

## How to add a diff rule or array strategy

- **Comparator** (values that should count as equal): add a `ValueComparator` to `core/diff/comparators.ts` (or a new file)
  and register it in `comparatorRegistry` in `core/diff/index.ts`. Return `true` for "equal", `undefined` for "not applicable".
- **Array strategy** (how elements are paired): implement `ArrayStrategy.pair()` and register it in `arrayStrategyRegistry`.
  Both appear in the QA Diff node automatically.

## How to add a test-data generator

Add a `FieldGenerator` to one of `core/testdata/generators/*.ts` (or a new group file exported as an array) and register it in
`core/testdata/index.ts`. Use only `ctx.rng` for randomness so seeds stay reproducible, and `ctx.persona()` / `ctx.place()` for
values that must agree within a record. Never generate real-looking personal data that could belong to someone: use reserved
domains and fictional ranges. `test/testdata.test.ts` runs every registered generator.

## How to add a new node

1. Put the logic in `core/<area>/` with unit tests. Keep it free of n8n imports; inject I/O (see `core/sla/runner.ts`,
   which receives an HTTP function and a sleep function).
2. Create `nodes/Qa<Name>/` with `Qa<Name>.node.ts` (class `Qa<Name>`, `name: 'qa<Name>'`, `displayName: 'QA <Name>'`),
   `Qa<Name>.node.json` (copy an existing codex and change `node`), and light/dark SVG icons.
3. Add an `operation` parameter with a single option and an `action` label (required by the n8n lint rules).
4. Add `dist/nodes/Qa<Name>/Qa<Name>.node.js` to `n8n.nodes` in `package.json`. `test/nodes.test.ts` checks naming and registration.
5. Add an example workflow to `examples/`, a README section and a CHANGELOG entry.

## End-to-end check in a real n8n

Unit tests cover the core; before a release we also run the example workflows in n8n:

~~~bash
npm run build && npm pack
mkdir -p /tmp/n8n-e2e/custom && cd /tmp/n8n-e2e/custom && npm init -y && npm install /path/to/n8n-nodes-qa-toolkit-<version>.tgz
export N8N_USER_FOLDER=/tmp/n8n-e2e N8N_CUSTOM_EXTENSIONS=/tmp/n8n-e2e/custom
# packages loaded from a custom extensions folder get the type prefix "CUSTOM." instead of "n8n-nodes-qa-toolkit."
sed 's/"n8n-nodes-qa-toolkit\./"CUSTOM./g' examples/01-qa-assert-api-contract.json > /tmp/wf.json
npx n8n import:workflow --input=/tmp/wf.json
npx n8n execute --id=qaAssertExample1 --rawOutput
~~~

## Pull requests

- One topic per PR; include tests and docs. Run `npm test && npm run lint && npm run build`.
- Use [Conventional Commits](https://www.conventionalcommits.org/) (`feat:`, `fix:`, `docs:`...) and update `CHANGELOG.md` under *Unreleased*.
- Never rename a parameter name or a registry id that has been released: it breaks saved workflows. Add a new node version instead
  (see `.agents/versioning.md`).

## Releases

Maintainers: `npm run release` bumps the version, tags and pushes; the `publish.yml` GitHub Action publishes to npm with provenance.
