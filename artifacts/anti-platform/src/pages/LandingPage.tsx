import Navbar from "@/components/landing/Navbar";
import Hero from "@/components/landing/Hero";
import Manifesto from "@/components/landing/Manifesto";
import Pillars from "@/components/landing/Pillars";
import Pricing from "@/components/landing/Pricing";
import Waitlist from "@/components/landing/Waitlist";
import Footer from "@/components/landing/Footer";
import { SEO, SITE_URL, SITE_NAME } from "@/components/seo/SEO";

export default function LandingPage() {
  return (
    <div className="min-h-[100dvh] flex flex-col w-full bg-background text-foreground overflow-x-hidden selection:bg-primary selection:text-primary-foreground">
      <SEO
        title="The Anti-Platform"
        description="Own your data. Rent your attention. Run your own AI agent. The consent-based replacement for the surveillance internet."
        path="/"
        jsonLd={{
          "@context": "https://schema.org",
          "@type": "WebPage",
          name: `${SITE_NAME} — Home`,
          url: `${SITE_URL}/`,
          description:
            "Own your data. Rent your attention. Run your own AI agent.",
          isPartOf: {
            "@type": "WebSite",
            url: `${SITE_URL}/`,
            name: SITE_NAME,
          },
        }}
      />
      <Navbar />
      <main id="main" className="flex-1 w-full">
        <Hero />
        <Manifesto />
        <Pillars />
        <Pricing />
        <Waitlist />
      </main>
      <Footer />
    </div>
  );
}
