export const DEFAULT_LANG = 'en_US'

const dict = {
  // main.ts, interfaces.ts
  Dashboard: 0,
  'The dashboard is ready': 1,
  'The dashboard is not responding, or brokerbane cannot write its database. Check the logs: a full disk is the usual cause.': 2,
  'The brokerbane dashboard. Choose your instance password on the first visit, then sign in with it: it also unlocks the vault, which locks again on every restart.': 3,

  // actions/msClientId.ts
  'Microsoft Sign-in': 4,
  'Connects Outlook.com and Hotmail mailboxes without a password, through a Microsoft Entra app you register yourself. Off until you enter its client ID; empty turns it off again. Saving restarts brokerbane, which locks the vault.': 5,
  'Client ID': 6,
  "The Application (client) ID of your own Microsoft Entra app, registered as a public client for personal Microsoft accounts. brokerbane's README explains how, under Your mailbox.": 7,
  'Must look like 00000000-0000-0000-0000-000000000000.': 8,

  // actions/resetPassword.ts
  'Reset Password': 9,
  'For a forgotten instance password. Discards the password and every stored secret, and signs everyone out. Your people, letters and history stay.': 10,
  'Mailbox passwords, Microsoft sign-ins and the language model key are deleted for good and must be entered again. Backups made before the reset still open only with the old password.': 11,
  'Password reset': 12,
  'Start brokerbane and open the Dashboard to choose a new password, then enter your mailbox passwords and model key again.': 13,
} as const

/**
 * Plumbing. DO NOT EDIT.
 */
export type I18nKey = keyof typeof dict
export type LangDict = Record<(typeof dict)[I18nKey], string>
export default dict
