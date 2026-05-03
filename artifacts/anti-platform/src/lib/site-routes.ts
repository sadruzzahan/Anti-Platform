/**
 * Single source of truth for every public route the app exposes. Used by:
 *  - The wouter router (so we can map paths to components),
 *  - The Footer / Navbar legal-link sets,
 *  - The build-time sitemap.xml generator.
 *
 * Adding a new public route? Add it here and it shows up everywhere that
 * matters automatically.
 */
export interface SiteRoute {
  path: string;
  /** Per-route sitemap weight, 0.0-1.0. */
  priority: number;
  /** Sitemap change frequency hint. */
  changefreq:
    | "always"
    | "hourly"
    | "daily"
    | "weekly"
    | "monthly"
    | "yearly"
    | "never";
  /** Footer/nav label. */
  label: string;
  /** Group used to render the footer link columns. */
  group: "primary" | "legal";
}

export const SITE_ROUTES: ReadonlyArray<SiteRoute> = [
  { path: "/", priority: 1.0, changefreq: "weekly", label: "Home", group: "primary" },
  { path: "/security", priority: 0.6, changefreq: "monthly", label: "Security", group: "primary" },
  { path: "/contact", priority: 0.6, changefreq: "monthly", label: "Contact", group: "primary" },
  { path: "/privacy", priority: 0.7, changefreq: "monthly", label: "Privacy Policy", group: "legal" },
  { path: "/terms", priority: 0.7, changefreq: "monthly", label: "Terms of Service", group: "legal" },
  { path: "/cookies", priority: 0.5, changefreq: "monthly", label: "Cookie Notice", group: "legal" },
  { path: "/dpa", priority: 0.4, changefreq: "yearly", label: "Data Processing Addendum", group: "legal" },
];

export const LEGAL_ROUTES = SITE_ROUTES.filter((r) => r.group === "legal");
export const PRIMARY_ROUTES = SITE_ROUTES.filter((r) => r.group === "primary");
