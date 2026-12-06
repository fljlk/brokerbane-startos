import { sdk } from './sdk'

// Both volumes: brokerbane's data (database, sealed vault, letters) and the
// package's store.json. Secrets stay encrypted in the backup.
export const { createBackup, restoreInit } = sdk.setupBackups(
  async ({ effects }) => sdk.Backups.ofVolumes('main', 'startos'),
)
