# AGENTS.md

This is a StartOS service-package repository — it builds a `.s9pk` for StartOS.

Develop it inside a StartOS packaging workspace created by `start-cli s9pk init-workspace`,
which provides the packaging guide and agent context one level up. If you're reading this in a
bare clone with no workspace, the full guide is at <https://docs.start9.com/packaging>.

## This package

- **Upstream is the submodule `upstream-project/`**, pinned to a commit (`UPDATING.md`). Never
  edit it: a change brokerbane needs goes upstream. `LICENSE` and `icon.svg` are symlinks into
  it; never replace them with copies.
- **Checks** are listed in `CONTRIBUTING.md`; CI runs `check`, `lint`, `format:check` and
  `npm test`. `make` rewrites `startos/` with prettier: commit the result.
- **`main.ts` and the Docker rehearsal move together.** `test/docker/test_package.sh` copies
  the command, user, environment, `prepare` oneshot and health check from `startos/main.ts`,
  and the Reset Password action's command; change both in the same commit.
- **The trusted proxy is the security boundary.** `BROKERBANE_TRUSTED_PROXIES` must stay the
  single address from `sdk.getOsIp`: widening it lets any client forge `X-Forwarded-For` and
  dodge the sign-in throttle.
- **Never commit** secrets or anything naming a real server, domain, address or home folder.
  The gitleaks pre-commit hook enforces the rules in `.gitleaks.local.toml` when present.
