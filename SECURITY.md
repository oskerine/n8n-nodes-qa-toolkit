# Security Policy

## Supported versions

Only the latest released version of `n8n-nodes-qa-toolkit` receives security fixes.

## Reporting a vulnerability

Please **do not** open a public issue. Use GitHub's
[private vulnerability reporting](https://github.com/alxtikhonov/n8n-nodes-qa-toolkit/security/advisories/new)
or email **alasdair.thichonov@outlook.com** with:

- a description and impact,
- steps or a workflow JSON to reproduce,
- the package and n8n versions.

You will get an acknowledgement within 3 working days and a plan within 10. Please give us a reasonable time to release a fix
before public disclosure; reporters are credited in the changelog unless they prefer otherwise.

## Scope notes

- The package has no runtime dependencies, reads no environment variables or files, and stores no credentials.
- QA SLA Monitor sends requests only to URLs configured in the node. "Ignore SSL Issues" disables certificate checks for those
  requests and should be used only for test environments.
- Regular expressions in QA Assert run on your own n8n instance; very complex patterns on large inputs can be slow (ReDoS).
- Card numbers from QA Test Data are random Luhn-valid numbers for test systems, not real cards.
