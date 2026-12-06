<p align="center">
  <img src="icon.svg" alt="brokerbane Logo" width="21%">
</p>

# brokerbane on StartOS

> Everything not listed in this document should behave the same as upstream
> brokerbane. If a feature, setting, or behavior is not mentioned here, the
> upstream documentation is accurate and fully applicable — see the
> Documentation section of `instructions.md` for links.

[brokerbane](https://github.com/fljlk/brokerbane) is a self-hosted data broker remover: a Python (FastAPI) service
with a web dashboard that writes deletion letters, sends them from the user's own mailbox at a paced rate, reads the
replies and tracks every broker. This repository packages it for StartOS.

---

## Table of Contents

- [Image and Container Runtime](#image-and-container-runtime)
- [Volume and Data Layout](#volume-and-data-layout)
- [File Models](#file-models)
- [Dependencies](#dependencies)
- [Network Access and Interfaces](#network-access-and-interfaces)
- [Installation and First-Run Flow](#installation-and-first-run-flow)
- [Actions](#actions)
- [Tasks](#tasks)
- [Health Checks](#health-checks)
- [Backups and Restore](#backups-and-restore)
- [Limitations and Differences](#limitations-and-differences)
- [Quick Reference for AI Consumers](#quick-reference-for-ai-consumers)

---

## Image and Container Runtime

One image, built from upstream's own Dockerfile, runs as a single daemon after a short root step that fixes the data
folder's ownership.

- **Image:** upstream publishes none, so it is built from the `Dockerfile` of the `upstream-project` git submodule,
  pinned to a commit. Architectures: x86_64 and aarch64.
- **Daemon `primary`:** `brokerbane --data /data serve --host 0.0.0.0 --port 8080`, as the image's `brokerbane` user
  (uid 1000), in the subcontainer `brokerbane`.
- **Oneshot `prepare`:** runs as root before every start and gives `/data` to uid 1000 (`chown -R`, `chmod 700`),
  because StartOS mounts volumes root-owned.
- **Environment set by the package:**
  - `BROKERBANE_IN_CONTAINER=1`: brokerbane's container marker (the subcontainer has no `/.dockerenv`).
  - `BROKERBANE_TRUSTED_PROXIES`: the StartOS proxy's address (`sdk.getOsIp`), the only peer whose `X-Forwarded-For`
    and `X-Forwarded-Proto` uvicorn believes.
  - `BROKERBANE_MS_CLIENT_ID`: from the **Microsoft Sign-in** action; unset when the user cleared it.
- Every other `BROKERBANE_*` variable is left unset, so brokerbane uses what is saved in its own Settings page.
  `BROKERBANE_PASSWORD` in particular is never set, so the vault stays locked after a restart until someone signs in.

## Volume and Data Layout

Two volumes: brokerbane's data folder, and the package's own settings file, which the service never sees.

| Volume | Mounted at | Contents |
|---|---|---|
| `main` | `/data` | brokerbane's data folder: `brokerbane.db`, `secrets.json` (the sealed vault), people's folders and letters |
| `startos` | not mounted | `store.json` (see File Models) |

## File Models

The package keeps one settings file; brokerbane's own configuration lives in its database and is edited in the
dashboard.

- `store.json` (`startos` volume, JSON): `{ "msClientId": string | null }`, the client ID of the user's own Microsoft
  Entra app. Every init merges in defaults: a missing or malformed value (not a GUID) becomes `null`, which keeps
  Microsoft sign-in off; unknown keys are kept. `main` reads it reactively, so a change restarts the daemon.

## Dependencies

None.

## Network Access and Interfaces

One web interface, the dashboard, which StartOS proxies over HTTP.

| Interface | Id | Type | Port | Binding |
|---|---|---|---|---|
| Dashboard | `ui` | ui | 8080 | HTTP, proxied by StartOS (TLS terminated by StartOS) |

No proxy authentication: brokerbane has its own sign-in (HttpOnly, `SameSite=Strict` session cookie, `Secure` when the
request arrived over https, and an `X-Brokerbane` header required on every state-changing API call).

## Installation and First-Run Flow

Installing writes the package settings; the first visit to the dashboard sets the instance password, which also
creates the vault.

1. Install seeds `store.json` with no Microsoft client ID: Microsoft sign-in is off until the user enters their own
   app's ID with the **Microsoft Sign-in** action.
2. On the first visit to the Dashboard, the user chooses the instance password. It signs them in and is the key
   (scrypt, then AES-GCM) of the vault in `secrets.json`. The key lives only in memory, hence the lock on every
   restart.

## Actions

Two actions: one sets the Microsoft app for Outlook.com and Hotmail sign-in, the other recovers from a forgotten
password.

### Microsoft Sign-in (`microsoft-sign-in`)

- **When to run it:** to connect Outlook.com or Hotmail mailboxes, after registering your own Microsoft Entra app as
  upstream's README describes ("Your mailbox"); or to turn Microsoft sign-in off again. The package ships no app ID.
- **What it changes:** `msClientId` in `store.json`, which becomes `BROKERBANE_MS_CLIENT_ID`. Empty stores `null` and
  leaves the variable unset.
- **Cost:** instant; a running service restarts, which locks the vault.
- **Repeat safety:** idempotent.
- **Outputs:** none.

### Reset Password (`reset-password`)

- **When to run it:** the instance password is lost. Only while the service is stopped, since a running brokerbane
  holds the unlocked vault in memory and could write it back.
- **What it changes:** runs upstream's `brokerbane vault reset` as root in a temporary subcontainer: the password and
  every vault secret are discarded and all sessions deleted. People, letters and history stay; `prepare` returns file
  ownership to uid 1000 on the next start.
- **Cost:** a few seconds; the user re-enters every mailbox password, Microsoft sign-in and model key.
- **Repeat safety:** idempotent.
- **Outputs:** a message telling the user to start the service and choose a new password.

## Tasks

None.

## Health Checks

One check, on the `primary` daemon, calls brokerbane's own health endpoint inside the container.

- **Dashboard:** runs `python -c "urllib.request.urlopen('http://127.0.0.1:8080/healthz')"` as uid 1000, with a 60 s
  grace period. It fails when nothing answers or when `/healthz` answers 503, which in practice means the database is
  not writable. Check the logs; a full disk is the usual cause.

## Backups and Restore

Both volumes are backed up (`sdk.Backups.ofVolumes('main', 'startos')`). The vault inside stays encrypted under the
instance password in use when the backup was made; the database (people, letters, history) is protected only by the
StartOS backup encryption.

## Limitations and Differences

What differs from running brokerbane with Docker.

1. The instance password is always chosen in the dashboard, never from the environment.
2. Language model, classifier and time-zone settings are set in the dashboard's Settings page, not by actions.
3. A forgotten password is reset with the **Reset Password** action instead of `brokerbane vault reset`.

---

## Quick Reference for AI Consumers

A machine-readable summary of the sections above.

```yaml
package_id: brokerbane
image: built from upstream-project/Dockerfile (git submodule)
architectures: [x86_64, aarch64]
subcontainers: [brokerbane]
volumes:
  main: /data
  startos: not mounted (store.json)
file_models:
  - store.json
startos_managed_env_vars:
  - BROKERBANE_IN_CONTAINER
  - BROKERBANE_TRUSTED_PROXIES
  - BROKERBANE_MS_CLIENT_ID
dependencies: none
interfaces:
  ui: { type: ui, port: 8080 }
actions:
  - microsoft-sign-in
  - reset-password
tasks: []
health_checks:
  - primary
```
