import { Link, useLocation } from "wouter";
import { motion, useScroll } from "framer-motion";
import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";

export default function Navbar() {
  const { scrollY } = useScroll();
  const [isScrolled, setIsScrolled] = useState(false);
  const [location] = useLocation();
  const isLanding = location === "/";

  useEffect(() => {
    return scrollY.on("change", (latest) => {
      setIsScrolled(latest > 50);
    });
  }, [scrollY]);

  // On the landing page, in-section anchors are fine. On every other route
  // they have to fully navigate back to "/" first or the browser jumps to a
  // section that isn't in the DOM.
  const anchor = (id: string) => (isLanding ? `#${id}` : `/#${id}`);

  return (
    <motion.header
      className={`fixed top-0 left-0 right-0 z-50 transition-colors duration-300 ${
        isScrolled || !isLanding
          ? "bg-background/80 backdrop-blur-md border-b border-border"
          : "bg-transparent border-transparent"
      }`}
      initial={{ y: -100 }}
      animate={{ y: 0 }}
      transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
    >
      <div className="container mx-auto px-6 h-20 flex items-center justify-between">
        <Link
          href="/"
          className="font-serif text-xl font-medium tracking-tight hover:text-primary transition-colors"
        >
          The Anti-Platform.
        </Link>

        <nav
          aria-label="Primary"
          className="hidden md:flex items-center gap-8 text-sm font-medium text-muted-foreground"
        >
          <a
            href={anchor("manifesto")}
            className="hover:text-foreground transition-colors"
          >
            Manifesto
          </a>
          <a
            href={anchor("pillars")}
            className="hover:text-foreground transition-colors"
          >
            Architecture
          </a>
          <a
            href={anchor("pricing")}
            className="hover:text-foreground transition-colors"
          >
            Economics
          </a>
          <Link
            href="/security"
            className="hover:text-foreground transition-colors"
          >
            Security
          </Link>
        </nav>

        <Button
          asChild
          variant="default"
          className="rounded-none bg-foreground text-background hover:bg-primary hover:text-primary-foreground transition-all"
        >
          <a href={anchor("waitlist")}>Join the Waitlist</a>
        </Button>
      </div>
    </motion.header>
  );
}
