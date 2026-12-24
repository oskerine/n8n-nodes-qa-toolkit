# Changelog

All notable changes to this project are documented here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/)
and the project uses [Semantic Versioning](https://semver.org/).

## [Unreleased]

## [0.2.0] - 2026-12-24

- **QA Assert / Text Match**: a new assertion type for text bodies with `contains` and regular-expression matching, JSON path targeting, and clear failures for missing fields, non-strings, empty input and invalid regexes.

## [0.1.1] - 2026-12-17

- Lock file synced so npm ci works on CI.
- Repository links point to the oskerine organization.
- Removed scaffold notes from the repository.
- CI runs on Node.js 22 and 24.
- Publish workflow: npm trusted publishing (OIDC) with provenance, npm >= 11.5.1, no npm token.

## [0.1.0] - 2026-12-17

### Added

- **QA Assert** node: status code, response time, JSON path (15 operators) and JSON Schema assertions; Pass/Fail outputs or stop on failure; per-item report.
- **QA Diff** node: deep JSON diff with ignore paths (wildcards), array strategies (by index, ignore order, by key) and comparison rules (numeric tolerance, ignore case, trim whitespace, loose types).
- **QA SLA Monitor** node: repeated probes per endpoint, availability, error rate, status histogram, min/avg/p50/p90/p95/p99 latency, SLA verdicts and overall summary.
- **QA Test Data** node: 35 seedable generators incl. consistent persons and addresses and Luhn-valid test card numbers.
- Dependency-free core with pluggable registries for assertion types, diff strategies/comparators and generators.
- Example workflows, unit tests, CI and provenance publishing workflow.

[Unreleased]: https://github.com/oskerine/n8n-nodes-qa-toolkit/compare/0.2.0...HEAD
[0.2.0]: https://github.com/oskerine/n8n-nodes-qa-toolkit/compare/0.1.1...0.2.0
[0.1.1]: https://github.com/oskerine/n8n-nodes-qa-toolkit/compare/0.1.0...0.1.1
[0.1.0]: https://github.com/oskerine/n8n-nodes-qa-toolkit/releases/tag/0.1.0
