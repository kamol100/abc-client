/**
 * The business behind the marketing site (ISPTIK, a brand of Webgen Solutions), as its payment
 * gateway and trade licence require it on the website: the address with its postal code, the
 * contact number and the trade licence number, with the owner's name linked to its own site. Shown in the footer of the platform's own site
 * and at the end of each policy page. The address itself is in the language files
 * (`marketing.business.address`), so it reads in Bangla too.
 */
export const BUSINESS = {
  /** The company that owns ISPTIK. A name, so it is not translated. */
  owner: "Webgen Solutions",
  ownerUrl: "https://webgenbd.com",
  phone: "01973611422",
  tradeLicense: "TRAD/DNCC/048078/2025",
} as const;

/** The policy pages, in the order the footer and each page's index list them. */
export const LEGAL_PAGES = [
  { id: "terms", href: "/terms-and-conditions" },
  { id: "refund", href: "/return-and-refund-policy" },
  { id: "privacy", href: "/privacy-policy" },
  { id: "delivery", href: "/delivery-policy" },
] as const;

export type LegalPageId = (typeof LEGAL_PAGES)[number]["id"];
