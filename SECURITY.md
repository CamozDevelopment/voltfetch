# Security policy

## Supported versions

Security fixes are applied to the latest minor release in the current major line (e.g. `0.x`).

## Reporting a vulnerability

Please **do not** open a public GitHub issue for security reports.

Instead, contact the maintainers privately (open a draft security advisory on GitHub if the repository supports it, or email the address listed in the repository profile once published).

Include:

- Description of the issue and impact
- Steps to reproduce (proof-of-concept if possible)
- Affected versions / environments (Node, browser, Workers, etc.)

We aim to acknowledge within a few business days.

## Scope & expectations

VoltFetch implements **URL- and pattern-based** controls (allow/block hosts, literal private IP checks, redirect handling, response size limits). It does **not** perform DNS resolution for outbound requests; therefore it **cannot** block a public hostname that resolves to a private IP without additional infrastructure (e.g. custom resolver, egress proxy).

Treat documented limitations as part of your threat model for SSRF-sensitive workloads.

## Secure usage tips

- Prefer **`allowedDomains`** for outbound calls driven by user input.
- Enable **`blockPrivateIPs`** when URLs may contain literal IPs.
- Keep **`maxRedirects`** and **`maxResponseSize`** set appropriately for untrusted endpoints.
- Use **`fetch`** injection in tests to avoid hitting real networks.
