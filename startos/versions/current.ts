import { IMPOSSIBLE, VersionInfo } from '@start9labs/start-sdk'

// brokerbane migrates its own database and vault on start; the package has no
// data of its own to migrate.
export const current = VersionInfo.of({
  version: '0.1.0:2',
  releaseNotes: {
    en_US: 'Initial release of brokerbane for StartOS.',
    es_ES: 'Primera versión de brokerbane para StartOS.',
    de_DE: 'Erste Version von brokerbane für StartOS.',
    pl_PL: 'Pierwsze wydanie brokerbane dla StartOS.',
    fr_FR: 'Première version de brokerbane pour StartOS.',
  },
  migrations: {
    up: async () => {},
    down: IMPOSSIBLE,
  },
})
