import { storeJson } from '../fileModels/store.json'
import { i18n } from '../i18n'
import { sdk } from '../sdk'
import { clientIdInputPattern, normalizeClientId } from '../clientId'

// Sets BROKERBANE_MS_CLIENT_ID to the user's own Entra app. main.ts reads
// store.json reactively, so a running service restarts with the new value.
export const msClientId = sdk.Action.withInput(
  'microsoft-sign-in',
  {
    name: i18n('Microsoft Sign-in'),
    description: i18n(
      'Connects Outlook.com and Hotmail mailboxes without a password, through a Microsoft Entra app you register yourself. Off until you enter its client ID; empty turns it off again. Saving restarts brokerbane, which locks the vault.',
    ),
    warning: null,
    allowedStatuses: 'any',
    group: null,
    visibility: 'enabled',
  },
  sdk.InputSpec.of({
    clientId: sdk.Value.text({
      name: i18n('Client ID'),
      description: i18n(
        "The Application (client) ID of your own Microsoft Entra app, registered as a public client for personal Microsoft accounts. brokerbane's README explains how, under Your mailbox.",
      ),
      required: false,
      default: null,
      placeholder: '00000000-0000-0000-0000-000000000000',
      patterns: [
        {
          regex: clientIdInputPattern,
          description: i18n(
            'Must look like 00000000-0000-0000-0000-000000000000.',
          ),
        },
      ],
    }),
  }),
  async () => ({
    clientId: (await storeJson.read((s) => s.msClientId).once()) ?? null,
  }),
  async ({ effects, input }) => {
    await storeJson.merge(effects, {
      msClientId: normalizeClientId(input.clientId),
    })
    return null
  },
)
