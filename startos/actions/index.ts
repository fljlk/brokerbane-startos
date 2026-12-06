import { sdk } from '../sdk'
import { msClientId } from './msClientId'
import { resetPassword } from './resetPassword'

export const actions = sdk.Actions.of()
  .addAction(msClientId)
  .addAction(resetPassword)
