import { sdk } from './sdk'

/** The port brokerbane serves the dashboard on, inside the container. */
export const uiPort = 8080

/** The user the image runs as (Dockerfile: uid and gid 1000). */
export const runUser = 'brokerbane'
export const runUid = '1000'

/** brokerbane's data directory inside the container. */
export const dataDir = '/data'

export { clientIdPattern } from './clientId'

/** The `main` volume, which is brokerbane's data directory. */
export const dataMount = () =>
  sdk.Mounts.of().mountVolume({
    volumeId: 'main',
    subpath: null,
    mountpoint: dataDir,
    readonly: false,
  })
