import type { ReactNode } from "react";
import Navbar from "@/components/landing/Navbar";
import Footer from "@/components/landing/Footer";
import { SEO } from "@/components/seo/SEO";

interface LegalPageProps {
  /** Used in <title>, <h1>, breadcrumbs. */
  title: string;
  /** Plain-language summary for OG/description and the page subtitle. */
  description: string;
  /** Canonical URL path, e.g. "/privacy". */
  path: string;
  /** ISO date string this version of the policy took effect. */
  effective: string;
  children: ReactNode;
}

/**
 * Shared chrome for every legal/info page: navbar + footer, hero header,
 * narrow prose container, per-route SEO. Content is plain JSX so each page
 * can use real headings and paragraphs (better for crawlers and a11y) than
 * shoving HTML into a markdown blob.
 */
export default function LegalPage({
  title,
  description,
  path,
  effective,
  children,
}: LegalPageProps) {
  const effectiveLabel = new Date(effective).toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
  return (
    <div className="min-h-[100dvh] flex flex-col w-full bg-background text-foreground selection:bg-primary selection:text-primary-foreground">
      <SEO title={title} description={description} path={path} />
      <Navbar />
      <main id="main" className="flex-1 w-full pt-32 md:pt-40 pb-16 md:pb-24">
        <div className="container mx-auto px-6 max-w-3xl">
          <p className="font-mono text-xs text-muted-foreground/70 uppercase tracking-widest mb-4">
            Legal · Effective {effectiveLabel}
          </p>
          <h1 className="font-serif text-4xl md:text-5xl font-medium tracking-tight mb-6">
            {title}
          </h1>
          <p className="text-lg text-muted-foreground leading-relaxed mb-12">
            {description}
          </p>
          <article className="prose prose-invert prose-headings:font-serif prose-headings:font-medium prose-headings:tracking-tight prose-h2:text-2xl prose-h2:mt-12 prose-h2:mb-4 prose-h3:text-lg prose-h3:mt-8 prose-h3:mb-3 prose-p:leading-relaxed prose-p:text-foreground/90 prose-li:text-foreground/90 prose-strong:text-foreground prose-a:text-primary prose-a:no-underline hover:prose-a:underline max-w-none">
            {children}
          </article>
          <p className="mt-16 pt-8 border-t border-border text-xs font-mono text-muted-foreground/60">
            Questions about this document? <a href="/contact" className="text-primary hover:underline">Contact us</a>.
          </p>
        </div>
      </main>
      <Footer />
    </div>
  );
}
