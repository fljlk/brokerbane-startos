# Contributing

This repository packages [brokerbane](https://github.com/fljlk/brokerbane) for StartOS. Start9's [packaging guide](https://docs.start9.com/packaging) is the authority on how packages are built; this file covers what is particular to this one.

## Setup

You need Linux (WSL2 works), `start-cli` (see the guide's environment setup), Docker usable by your user, GNU make, `openssl`, `jq`, [nvm](https://github.com/nvm-sh/nvm), and for the git hooks `pre-commit` and [gitleaks](https://github.com/gitleaks/gitleaks) (the version in `.github/workflows/ci.yml`).

```sh
start-cli s9pk init-workspace ~/startos-ws     # packages only build inside a workspace
cd ~/startos-ws
git clone --recurse-submodules https://github.com/fljlk/brokerbane-startos.git
cd brokerbane-startos
nvm install && npm ci                          # Node from .nvmrc
pre-commit install
```

In an existing clone, or after pulling a submodule bump: `git submodule update --init`.

Building needs a Docker Buildx builder that exports OCI images, and QEMU to build arm64 on x86:

```sh
docker buildx create --name start9 --driver docker-container --use   # once, if the default builder can't export OCI
docker run --privileged --rm tonistiigi/binfmt --install arm64        # once per boot
```

## Checks

Run from the repository root. CI runs the first four; run them all before a change goes on a server.

```sh
npm run check        # tsc --noEmit
npm run lint         # eslint
npm run format:check # prettier
npm test             # unit tests and README conventions
npm run test:docker  # Docker rehearsal, below
make x86 arm         # brokerbane_x86_64.s9pk and brokerbane_aarch64.s9pk
```

`make` formats `startos/` with prettier before it builds: commit what it changes. To try a build on your own server, sign in with `start-cli auth login` and run `make install`; a same-version reinstall keeps the service's data, so uninstall first to test a fresh install.

### The Docker rehearsal

`test/docker/test_package.sh` builds the image from `upstream-project/` and runs it the way `startos/main.ts` does: the `prepare` oneshot as root on a root-owned volume, then the daemon as uid 1000 with the package's environment and health check. An HAProxy container stands in for the StartOS proxy (TLS on one port, plain HTTP on another, adding `X-Forwarded-*`), at the address passed as `BROKERBANE_TRUSTED_PROXIES`; curl containers at fixed addresses on `10.89.0.0/24` play the clients. Test images are pinned by digest; scratch data goes to `test/docker/.work/` and is removed at the end. It prints PASS, FAIL or KNOWN (an upstream defect, not counted) per check, and exits with the number of failures.

| Group | What it proves |
|---|---|
| T1 | `prepare` gives a root-owned volume to uid 1000; the daemon runs as uid 1000 and becomes healthy |
| T2 | The health command passes while the dashboard is up, and fails when nothing listens or on a 503 |
| T3 | First run through the TLS proxy: password setup, an HttpOnly, SameSite=Strict, Secure cookie, the vault unlocked, the `X-Brokerbane` header enforced, Microsoft sign-in available with a client ID |
| T4 | Sign-in over plain HTTP through the proxy (as over Tor), with a cookie that is not `Secure` |
| T5 | The sign-in throttle sees each client's own address; forged `X-Forwarded-For`, through the proxy or around it, changes nothing |
| T6 | A clean stop on SIGTERM; after a restart the vault is locked, session and data remain, the password unlocks it, and without a client ID Microsoft sign-in is off |
| T7 | The Reset Password action's command, run as root while stopped, then a start: ownership repaired, everyone signed out, a new password set, data kept |
| T8 | A root-owned restored copy of the volume starts, and opens only with the password in use at backup time |

Only a StartOS server can confirm the real proxy and its address (`sdk.getOsIp`), Tor and LAN reachability, the actions and `store.json`, backups through StartOS, and install, update and uninstall.

### On a StartOS server

Sideload the `.s9pk` for the server's architecture (**System, Sideload** in the web UI, or `make install`), then check:

1. **Fresh install:** the service starts and turns healthy; the Dashboard asks for a new instance password.
2. **Dashboard over each address** (LAN, `.local`, Tor if enabled): sign in works. Signing in from another computer and reading the service's logs shows that computer's address, not the proxy's.
3. **Microsoft Sign-in:** a client ID pasted with spaces around it is accepted; the service restarts and the vault locks; in the Dashboard, adding an Outlook.com mailbox offers Microsoft sign-in. Running the action with the field empty turns it off again.
4. **Restart:** data stays, the vault is locked until you sign in.
5. **Reset Password:** refused while running; while stopped it succeeds, and after a start the Dashboard asks for a new password while people and letters remain.
6. **Backup and restore:** back up through StartOS, change something, restore: the change is gone and the password in use at backup time unlocks the vault.
7. **Update:** sideloading a newer build over an installed one keeps the data.
8. **Uninstall, then install again:** everything starts empty, Microsoft sign-in off.

## Commits and pull requests

- **Commits:** small, signed, [Conventional Commits](https://www.conventionalcommits.org/) (`feat:`, `fix:`, `docs:`, `build:`, `ci:`, `test:`, `chore:`), one concern each.
- **Branches:** PRs target `master`; `next` is the iteration branch that the `Sync next` workflow keeps current.
- **Docs:** keep `README.md` and `instructions.md` in step with the code; neither may contain version numbers (`npm test` checks).
- **Never commit** secrets, or anything naming your own server, domain, addresses or home folders. Put rules for those in `.gitleaks.local.toml` (gitignored; see `.gitleaks.toml`). CI scans the full history with `gitleaks git --no-banner --redact --config .gitleaks.toml .`.
- **Upstream bumps** follow [`UPDATING.md`](UPDATING.md).
- **Workflows:** only `ci.yml` is this repository's own. The rest, in `.github/` and `.forgejo/`, are Start9's template: don't edit them. `Tag and Release` and `Release` need Start9's registry secrets, so they are disabled in this repository's Actions settings and run in the Start9-Community fork.
