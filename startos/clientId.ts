// Pure helpers for the Microsoft client ID, with no imports, so the unit tests
// in test/ can load this file directly.

/** An Entra Application (client) ID: a GUID. */
export const clientIdPattern =
  '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$'

/**
 * What the Microsoft Sign-in action stores: the ID trimmed and lowercased, or
 * null when the field was left empty (Microsoft sign-in off).
 */
export function normalizeClientId(
  raw: string | null | undefined,
): string | null {
  return raw?.trim().toLowerCase() || null
}
