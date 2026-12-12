/**
 * Parses CORS_ORIGIN into a list of exact origins. Entries must be
 * http(s) origins with no path/query/fragment and no credentials;
 * "*" is dropped because this API sends credentials, and a wildcard
 * with credentials would either break browsers or reflect any site.
 * Invalid entries are ignored rather than widening access.
 */
export function parseCorsOrigins(value: string | undefined): string[] {
  if (!value) return [];
  const origins: string[] = [];
  for (const entry of value.split(",")) {
    const candidate = entry.trim();
    if (!candidate || candidate.includes("*")) continue;
    let parsed: URL;
    try {
      parsed = new URL(candidate);
    } catch {
      continue;
    }
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") continue;
    if (parsed.username || parsed.password) continue;
    if (parsed.pathname !== "/" || parsed.search || parsed.hash) continue;
    if (!origins.includes(parsed.origin)) origins.push(parsed.origin);
  }
  return origins;
}
