# Updating the upstream version

Upstream is [brokerbane](https://github.com/fljlk/brokerbane), which publishes no image: the manifest builds the `Dockerfile` of the git submodule `upstream-project/`, so the submodule's commit is the pin.

## Determining the upstream version

Upstream has no tags or releases yet, so "latest" is the head of `main`:

```sh
git -C upstream-project fetch && git -C upstream-project log --oneline -1 origin/main
git -C upstream-project rev-parse HEAD   # the current pin
```

Once upstream tags releases, pin to the newest release tag instead. Dependabot opens a weekly PR when the submodule falls behind `main`; that PR moves only the pointer, so push the rest of the steps below to its branch.

## Applying the bump

1. **Move the submodule:** `git -C upstream-project checkout <commit>`, then `git add upstream-project`.
2. **Re-check what the package relies on**, which can change without breaking the build:
   - the Dockerfile's user (uid and gid 1000, named `brokerbane`), port `8080` and entrypoint, against `startos/utils.ts` and `startos/main.ts`;
   - the `serve` and `vault reset` commands (and the `reset` confirmation it reads from stdin), `/healthz`, and the `BROKERBANE_IN_CONTAINER`, `BROKERBANE_TRUSTED_PROXIES` and `BROKERBANE_MS_CLIENT_ID` variables;
   - that `LICENSE` and `web/assets/favicon.svg` still exist, since the symlinks point there.
3. **Set the version** in `startos/versions/current.ts` to `<version in upstream-project/pyproject.toml>:0`, or raise the `:N` revision when that version did not change, and commit it with the submodule pointer (`npm test` checks the two agree).
