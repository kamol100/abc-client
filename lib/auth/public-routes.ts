const PUBLIC_EXACT_PATHS = new Set(["/"]);
/** URL prefixes of the pages nobody has to sign in for: `app/(public)` (the `(public)` segment is not in the path) and the few beside it. Add a prefix when you add such a route. */
const PUBLIC_PREFIX_PATHS = [
  "/home",
  "/features",
  "/pricing",
  "/demo-request",
  "/about",
  "/faq",
  // The policy pages (lib/marketing/business.ts).
  "/terms-and-conditions",
  "/return-and-refund-policy",
  "/privacy-policy",
  "/delivery-policy",
  "/pay",
  // A public (publicity) video, shared by link (`app/(public)/watch/[slug]`).
  "/watch",
  // The login page of a hotspot zone (`app/hotspot/[zone]`); the staff screens are `/hotspot-zones` and the like.
  "/hotspot",
  "/forgot-password",
  "/reset-password",
];

function isPrefixPathMatch(pathname: string, prefix: string): boolean {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

export function isPublicPathname(pathname: string): boolean {
  if (PUBLIC_EXACT_PATHS.has(pathname)) return true;
  return PUBLIC_PREFIX_PATHS.some((prefix) => isPrefixPathMatch(pathname, prefix));
}
