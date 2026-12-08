# Security Policy

## Reporting a vulnerability

- **In this package** (`startos/`, the actions, CI): use GitHub's **private vulnerability reporting** ("Report a vulnerability" under the Security tab). Please don't open a public issue.
- **In brokerbane itself** (the dashboard, the vault, mail handling): report it to [brokerbane](https://github.com/fljlk/brokerbane/security) the same way.

## What the package decides

- **Trusted proxy:** uvicorn takes the client address and scheme from `X-Forwarded-*` only when they come from the StartOS proxy's address (`sdk.getOsIp`), so a client cannot forge its address to dodge the sign-in throttle. Known upstream gap: brokerbane also reads `X-Forwarded-Proto` directly to set the cookie's `Secure` flag, so a client that bypasses the proxy can mark its own cookie `Secure`; it affects nobody else.
- **Root:** only the `prepare` oneshot (ownership of `/data`) and the Reset Password action (upstream's `vault reset`, in a temporary subcontainer while the service is stopped) run as root. The daemon and the health check run as uid 1000.
- **Secrets:** the package stores none. brokerbane seals its own in a vault keyed by the instance password, which is never set from the environment, so backups hold them encrypted; the database (people, letters, history) is protected only by StartOS's backup encryption. The package ships no Microsoft client ID: each user registers their own app and enters its ID in the Microsoft Sign-in action, which stores it in `store.json`.
- **Supply chain:** the application is a submodule pinned to a commit; this repository's own CI actions are pinned by SHA; Start9's template workflows call Start9's reusable workflows at `@master`, as every package does; gitleaks runs in pre-commit and CI; GitHub's secret scanning with push protection, Dependabot alerts and security updates, and CodeQL are on. `master` takes only signed commits and refuses force-pushes and deletion; `v*` tags cannot be moved or deleted. The SDK bundles `fast-xml-parser`, which `package.json` overrides to a release without the known advisories. Upstream's Dockerfile references its `python:3.12-slim` base by tag and installs Python dependencies by version range, so an image rebuilt from the same commit can differ.
