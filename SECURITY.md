# Security

## Reporting a vulnerability

Please report security problems **privately**, not in a public issue:

- **This site or any tool listed on it:** [open a private report](https://github.com/7oolguy/DoneForYou/security/advisories/new)
  (GitHub → Security → Report a vulnerability). Name the tool and version.

Include what you found, how to reproduce it, and what an attacker could do with it.
I'll reply in the report, keep you posted while it's fixed, and credit you in the release notes if you want.

## What is in scope

- The site (https://7oolguy.github.io/DoneForYou/) and its build.
- The latest release of each tool listed in `src/data/tools.ts`.
- Downloads: a release asset that doesn't match its published SHA-256 checksum is always a security issue.

Older releases are fixed by shipping a new version, not by patching old ones.
