/**
 * Prevents browsers and shared proxies from caching authenticated or private API responses.
 */
export function noStore(_req, res, next) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Pragma", "no-cache");
  next();
}
