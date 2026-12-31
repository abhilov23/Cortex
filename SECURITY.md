# Security Policy

## Reporting a Vulnerability

Please do **not** open a public GitHub issue for security vulnerabilities.

Instead, report suspected vulnerabilities privately via GitHub Security Advisories on `https://github.com/abhilov23/Cortex/security/advisories/new` with:

- Affected package and file path
- Steps to reproduce or proof-of-concept
- Expected vs actual behavior and impact

## Local-First Security Guarantees

- **Cortex Studio** binds to `127.0.0.1` by default and never transmits memory or trace data externally.
- External connector keys (`SUPERMEMORY_API_KEY`, `MEM0_API_KEY`, LLM provider keys) are read strictly server-side from environment variables and never exposed by `/api/connectors`.
- Automatic PII redaction (`redactSensitiveText`) can be enabled on `Cortex({ redactor })` and is enabled by default in Studio and MCP.
