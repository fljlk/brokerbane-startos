import { FileHelper, z } from '@start9labs/start-sdk'
import { sdk } from '../sdk'
import { clientIdPattern } from '../utils'

// Package-side settings, on the `startos` volume that no subcontainer mounts.
// Every key has a .catch() default, so `merge(effects, {})` seeds and repairs
// the file. msClientId is the user's own Entra app ID; null (the default, and
// what a value that is not a GUID becomes) keeps Microsoft sign-in off.
const shape = z.looseObject({
  msClientId: z
    .string()
    .regex(new RegExp(clientIdPattern))
    .nullable()
    .catch(null),
})

export const storeJson = FileHelper.json(
  { base: sdk.volumes.startos, subpath: '/store.json' },
  shape,
)
