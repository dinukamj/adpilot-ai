/**
 * Build an absolute base URL from the incoming request's forwarded headers.
 * This makes redirects follow whatever host the user actually reached us on —
 * localhost, a Cloudflare/ngrok tunnel, or a Vercel deploy — with no config.
 */
export function baseUrl(req: Request): string {
  const h = req.headers;
  const host = h.get("x-forwarded-host") || h.get("host") || "localhost:3000";
  const proto = h.get("x-forwarded-proto") || (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}
