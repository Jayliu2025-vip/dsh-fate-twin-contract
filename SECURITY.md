# Security Policy

## Reporting a vulnerability

Please use a private GitHub security advisory for vulnerability reports. Do not post private DSH material in a public issue.

Provide the smallest synthetic reproduction that demonstrates the problem. Do not include real conversations, profiles, access tokens, workspaces, configuration secrets, or other private data.

## Security boundaries

This plugin is a presentation-only DSH Web GUI skin. Its client bundle has no network access and does not read or change conversations, profiles, workspaces, model configuration, theme preferences, access tokens, or localStorage. A report that observes behavior outside these boundaries should include the DSH version and a synthetic page or configuration sufficient to reproduce it.

