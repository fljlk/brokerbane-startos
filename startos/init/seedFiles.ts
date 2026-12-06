import { sdk } from '../sdk'
import { storeJson } from '../fileModels/store.json'

// Seed store.json on install and repair it on every init. A value the user set
// (including an empty client ID) is kept.
export const seedFiles = sdk.setupOnInit(async (effects) => {
  await storeJson.merge(effects, {})
})
