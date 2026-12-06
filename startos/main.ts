import { storeJson } from './fileModels/store.json'
import { i18n } from './i18n'
import { sdk } from './sdk'
import { dataDir, dataMount, runUid, runUser, uiPort } from './utils'

export const main = sdk.setupMain(async ({ effects }) => {
  // Re-runs main (restarting brokerbane) when the Microsoft Sign-in action
  // changes the client ID.
  const msClientId = await storeJson.read((s) => s.msClientId).const(effects)

  // StartOS's HTTP proxy reaches the container from the server's bridge
  // address and sends X-Forwarded-For / X-Forwarded-Proto, having stripped any
  // a client sent. Trusting that address alone gives brokerbane the real
  // client address for its sign-in throttle, and https for its cookies.
  const osIp = await sdk.getOsIp(effects)

  const env: Record<string, string> = {
    BROKERBANE_IN_CONTAINER: '1',
    BROKERBANE_TRUSTED_PROXIES: osIp,
  }
  if (msClientId) env.BROKERBANE_MS_CLIENT_ID = msClientId

  const sub = sdk.SubContainer.of(
    effects,
    { imageId: 'brokerbane' },
    dataMount(),
    'brokerbane',
  )

  return (
    sdk.Daemons.of(effects)
      // StartOS mounts volumes root-owned; the image runs as uid 1000.
      .addOneshot('prepare', {
        subcontainer: sub,
        exec: {
          command: [
            'sh',
            '-c',
            `chown -R ${runUid}:${runUid} ${dataDir} && chmod 700 ${dataDir}`,
          ],
          user: 'root',
        },
        requires: [],
      })
      .addDaemon('primary', {
        subcontainer: sub,
        exec: {
          command: [
            'brokerbane',
            '--data',
            dataDir,
            'serve',
            '--host',
            '0.0.0.0',
            '--port',
            String(uiPort),
          ],
          user: runUser,
          env,
        },
        ready: {
          display: i18n('Dashboard'),
          gracePeriod: 60_000,
          // /healthz answers 503 when the database is not writable (its
          // other check reads a file inside the image). checkWebUrl would
          // pass on a 503; urlopen raises on it, so the exit code carries it.
          fn: async () => {
            const res = await sub.exec(
              [
                'python',
                '-c',
                `import urllib.request; urllib.request.urlopen('http://127.0.0.1:${uiPort}/healthz', timeout=4)`,
              ],
              { user: runUser, timeout: 5_000 },
            )
            return res.exitCode === 0
              ? { result: 'success', message: i18n('The dashboard is ready') }
              : {
                  result: 'failure',
                  message: i18n(
                    'The dashboard is not responding, or brokerbane cannot write its database. Check the logs: a full disk is the usual cause.',
                  ),
                }
          },
        },
        requires: ['prepare'],
      })
  )
})
