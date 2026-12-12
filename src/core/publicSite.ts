/**
 * Canonical base URL for SEO surfaces (canonical link, robots, sitemap).
 * A configured PUBLIC_SITE_URL must be a clean http(s) origin (optional
 * path, no credentials/query/fragment); anything else is ignored.
 * Without configuration, the request Host is used only when it is a
 * syntactically valid hostname[:port], so a crafted Host header cannot
 * inject markup or a foreign scheme into canonical URLs.
 */
const HOST_PATTERN =
  /^(?=.{1,253}$)([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)*[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(:\d{1,5})?$/i;

export function configuredPublicBase(value: string | undefined): string | null {
  if (!value?.trim()) return null;
  let parsed: URL;
  try {
    parsed = new URL(value.trim());
  } catch {
    return null;
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
  if (parsed.username || parsed.password || parsed.search || parsed.hash) return null;
  return parsed.toString().replace(/\/$/, "");
}

export function publicBaseUrl(
  configured: string | undefined,
  protocol: string,
  host: string | undefined,
): string {
  const fromEnv = configuredPublicBase(configured);
  if (fromEnv) return fromEnv;
  const safeProtocol = protocol === "https" ? "https" : "http";
  if (host && HOST_PATTERN.test(host.trim())) return `${safeProtocol}://${host.trim().toLowerCase()}`;
  return "";
}
