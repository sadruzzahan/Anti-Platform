import { Link } from "wouter";
import { LEGAL_ROUTES, PRIMARY_ROUTES } from "@/lib/site-routes";
import { clearConsent } from "@/lib/analytics";

export default function Footer() {
  const year = new Date().getFullYear();
  return (
    <footer className="bg-background border-t border-border py-12 md:py-16">
      <div className="container mx-auto px-6">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-12 mb-16">
          <div className="md:col-span-2">
            <Link
              href="/"
              className="font-serif text-2xl font-medium tracking-tight mb-6 block"
            >
              The Anti-Platform.
            </Link>
            <p className="text-muted-foreground text-sm max-w-sm mb-6 leading-relaxed">
              The consent-based replacement for the surveillance internet. You
              are the platform.
            </p>
            <p className="text-xs font-mono text-muted-foreground/60">
              SYSTEM v0.1.0-BETA
            </p>
          </div>

          <div>
            <h4 className="font-medium text-sm tracking-wider uppercase mb-6 text-foreground">
              Protocol
            </h4>
            <ul className="space-y-4 text-sm text-muted-foreground">
              <li>
                <a
                  href="/#manifesto"
                  className="hover:text-primary transition-colors"
                >
                  Manifesto
                </a>
              </li>
              <li>
                <a
                  href="/#pillars"
                  className="hover:text-primary transition-colors"
                >
                  Architecture
                </a>
              </li>
              <li>
                <a
                  href="/#pricing"
                  className="hover:text-primary transition-colors"
                >
                  Economics
                </a>
              </li>
              {PRIMARY_ROUTES.filter((r) => r.path !== "/").map((r) => (
                <li key={r.path}>
                  <Link
                    href={r.path}
                    className="hover:text-primary transition-colors"
                  >
                    {r.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h4 className="font-medium text-sm tracking-wider uppercase mb-6 text-foreground">
              Legal
            </h4>
            <ul className="space-y-4 text-sm text-muted-foreground">
              {LEGAL_ROUTES.map((r) => (
                <li key={r.path}>
                  <Link
                    href={r.path}
                    className="hover:text-primary transition-colors"
                  >
                    {r.label}
                  </Link>
                </li>
              ))}
              <li>
                <button
                  type="button"
                  onClick={() => {
                    clearConsent();
                    window.location.reload();
                  }}
                  className="hover:text-primary transition-colors text-left"
                >
                  Reset cookie choices
                </button>
              </li>
            </ul>
          </div>
        </div>

        <div className="pt-8 border-t border-border flex flex-col md:flex-row items-center justify-between gap-4">
          <p className="text-xs text-muted-foreground">
            &copy; {year} Anti-Platform Labs. All rights reserved.
          </p>
          <div className="flex items-center gap-6 text-xs font-mono text-muted-foreground">
            <span>SECURE VAULT: OFFLINE</span>
            <span>AGENT: ASLEEP</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
