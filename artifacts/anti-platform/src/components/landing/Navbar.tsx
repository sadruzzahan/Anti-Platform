import { Link } from "wouter";
import { motion, useScroll, useTransform } from "framer-motion";
import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";

export default function Navbar() {
  const { scrollY } = useScroll();
  const [isScrolled, setIsScrolled] = useState(false);

  useEffect(() => {
    return scrollY.onChange((latest) => {
      setIsScrolled(latest > 50);
    });
  }, [scrollY]);

  return (
    <motion.header
      className={`fixed top-0 left-0 right-0 z-50 transition-colors duration-300 ${
        isScrolled ? "bg-background/80 backdrop-blur-md border-b border-border" : "bg-transparent border-transparent"
      }`}
      initial={{ y: -100 }}
      animate={{ y: 0 }}
      transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
    >
      <div className="container mx-auto px-6 h-20 flex items-center justify-between">
        <Link href="/" className="font-serif text-xl font-medium tracking-tight hover:text-primary transition-colors">
          The Anti-Platform.
        </Link>

        <nav className="hidden md:flex items-center gap-8 text-sm font-medium text-muted-foreground">
          <a href="#manifesto" className="hover:text-foreground transition-colors">Manifesto</a>
          <a href="#pillars" className="hover:text-foreground transition-colors">Architecture</a>
          <a href="#pricing" className="hover:text-foreground transition-colors">Economics</a>
        </nav>

        <Button asChild variant="default" className="rounded-none bg-foreground text-background hover:bg-primary hover:text-primary-foreground transition-all">
          <a href="#waitlist">Join the Waitlist</a>
        </Button>
      </div>
    </motion.header>
  );
}