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
  /**
   * Title used by the prerender step. We bake this into the route's HTML so
   * crawlers and social-card fetchers see the right value on the first byte,
   * not just after JS hydration.
   */
  title: string;
  /** Meta description for the prerender step. */
  description: string;
}

export const SITE_ROUTES: ReadonlyArray<SiteRoute> = [
  {
    path: "/",
    priority: 1.0,
    changefreq: "weekly",
    label: "Home",
    group: "primary",
    title: "The Anti-Platform — Own your data. Rent your attention.",
    description:
      "The consent-based replacement for the surveillance internet. Own your data, rent your attention, run your own AI agent.",
  },
  {
    path: "/security",
    priority: 0.6,
    changefreq: "monthly",
    label: "Security",
    group: "primary",
    title: "Security Overview — The Anti-Platform",
    description:
      "Encryption, access controls, sub-processors, and our bug-bounty programme. The technical and organisational measures we take to protect your data.",
  },
  {
    path: "/contact",
    priority: 0.6,
    changefreq: "monthly",
    label: "Contact",
    group: "primary",
    title: "Contact — The Anti-Platform",
    description:
      "Privacy questions, security reports, partnership enquiries — here's how to reach the right person.",
  },
  {
    path: "/privacy",
    priority: 0.7,
    changefreq: "monthly",
    label: "Privacy Policy",
    group: "legal",
    title: "Privacy Policy — The Anti-Platform",
    description:
      "What we collect, what we don't, why, and how to get any of it back or delete it. Plain-language summary up top.",
  },
  {
    path: "/terms",
    priority: 0.7,
    changefreq: "monthly",
    label: "Terms of Service",
    group: "legal",
    title: "Terms of Service — The Anti-Platform",
    description:
      "The agreement between you and Anti-Platform Labs. Plain English where possible, lawyer-grade where required.",
  },
  {
    path: "/cookies",
    priority: 0.5,
    changefreq: "monthly",
    label: "Cookie Notice",
    group: "legal",
    title: "Cookie Notice — The Anti-Platform",
    description:
      "We use the absolute minimum number of cookies necessary to keep you signed in. No advertising cookies. No cross-site tracking. Ever.",
  },
  {
    path: "/dpa",
    priority: 0.4,
    changefreq: "yearly",
    label: "Data Processing Addendum",
    group: "legal",
    title: "Data Processing Addendum — The Anti-Platform",
    description:
      "Data-processing terms that apply when you sign up as an organisation or are subject to GDPR/UK-GDPR/CCPA.",
  },
];

export const LEGAL_ROUTES = SITE_ROUTES.filter((r) => r.group === "legal");
export const PRIMARY_ROUTES = SITE_ROUTES.filter((r) => r.group === "primary");
