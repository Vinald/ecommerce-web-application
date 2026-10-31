export const BUSINESS_NAME = "Nald Store";
export const BUSINESS_SHORT_NAME = "Nald Store";

// Optional contact details shown on the Contact page (blank = hidden).
export const CONTACT_EMAIL = process.env.NEXT_PUBLIC_CONTACT_EMAIL || "";
export const CONTACT_PHONE = process.env.NEXT_PUBLIC_CONTACT_PHONE || "";
export const BUSINESS_HOURS = process.env.NEXT_PUBLIC_BUSINESS_HOURS || "";

// Public address of the storefront (no trailing slash): used for canonical URLs, the sitemap, and share previews.
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "");
