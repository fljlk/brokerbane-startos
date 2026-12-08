// Pure helpers for the Microsoft client ID, with no imports, so the unit tests
// in test/ can load this file directly.

/** An Entra Application (client) ID: a GUID. What store.json holds. */
export const clientIdPattern =
  '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'

/**
 * What the action's field accepts: the same GUID, with spaces around it
 * allowed because a pasted ID often carries one. normalizeClientId trims them.
 */
export const clientIdInputPattern = `^\\s*${clientIdPattern.slice(1, -1)}\\s*$`

/**
 * What the Microsoft Sign-in action stores: the ID trimmed and lowercased, or
 * null when the field was left empty (Microsoft sign-in off).
 */
export function normalizeClientId(
  raw: string | null | undefined,
): string | null {
  return raw?.trim().toLowerCase() || null
}
