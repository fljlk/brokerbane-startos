import { i18n } from '../i18n'
import { sdk } from '../sdk'
import { dataDir, dataMount } from '../utils'

// brokerbane's own `vault reset`. Only while stopped: a running brokerbane
// holds the unlocked vault in memory and could write it back. It runs as root
// because a restored volume can still be root-owned; the `prepare` oneshot
// gives every file back to the service user on the next start.
export const resetPassword = sdk.Action.withoutInput(
  'reset-password',
  async () => ({
    name: i18n('Reset Password'),
    description: i18n(
      'For a forgotten instance password. Discards the password and every stored secret, and signs everyone out. Your people, letters and history stay.',
    ),
    warning: i18n(
      'Mailbox passwords, Microsoft sign-ins and the language model key are deleted for good and must be entered again. Backups made before the reset still open only with the old password.',
    ),
    allowedStatuses: 'only-stopped',
    group: null,
    visibility: 'enabled',
  }),
  async ({ effects }) => {
    await sdk.SubContainer.withTemp(
      effects,
      { imageId: 'brokerbane' },
      dataMount(),
      'vault-reset',
      (sub) =>
        sub.execFail(['brokerbane', '--data', dataDir, 'vault', 'reset'], {
          user: 'root',
          input: 'reset\n',
        }),
    )
    return {
      version: '1',
      title: i18n('Password reset'),
      message: i18n(
        'Start brokerbane and open the Dashboard to choose a new password, then enter your mailbox passwords and model key again.',
      ),
      result: null,
    }
  },
)
