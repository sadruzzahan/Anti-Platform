import { motion, useScroll, useTransform } from "framer-motion";
import { Button } from "@/components/ui/button";
import heroArt from "@/assets/images/hero-art.png";

export default function Hero() {
  const { scrollY } = useScroll();
  const y = useTransform(scrollY, [0, 1000], [0, 300]);
  const opacity = useTransform(scrollY, [0, 500], [1, 0]);

  return (
    <section className="relative min-h-[100dvh] flex items-center pt-20 overflow-hidden">
      {/* Background Image Parallax */}
      <motion.div 
        className="absolute inset-0 z-0 opacity-40"
        style={{ y, opacity }}
      >
        <img
          src={heroArt}
          alt="Abstract representation of personal data ownership and the consent-based replacement for the surveillance internet"
          width="1920"
          height="1080"
          decoding="async"
          fetchPriority="high"
          className="w-full h-full object-cover object-center"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-background/20 via-background/60 to-background" />
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,transparent_0%,var(--background)_100%)] opacity-80" />
      </motion.div>

      <div className="container mx-auto px-6 relative z-10">
        <div className="max-w-4xl">
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.2, ease: [0.22, 1, 0.36, 1] }}
          >
            <p className="text-primary font-medium tracking-widest uppercase text-sm mb-6 flex items-center gap-4">
              <span className="w-12 h-[1px] bg-primary"></span>
              A New Economy
            </p>
          </motion.div>

          <motion.h1 
            className="text-6xl md:text-8xl lg:text-9xl font-serif font-medium leading-[0.9] tracking-tighter text-balance mb-8"
            initial={{ opacity: 0, y: 40 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 1, delay: 0.3, ease: [0.22, 1, 0.36, 1] }}
          >
            You are<br />
            <span className="text-muted-foreground italic">the platform.</span>
          </motion.h1>

          <motion.p 
            className="text-xl md:text-2xl text-muted-foreground max-w-2xl leading-relaxed mb-12 text-balance font-light"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.5, ease: [0.22, 1, 0.36, 1] }}
          >
            Every app negotiates with you. Your personal AI sets the price for your attention. You own your data. The surveillance internet is obsolete.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.7, ease: [0.22, 1, 0.36, 1] }}
            className="flex flex-col sm:flex-row gap-6"
          >
            <Button size="lg" asChild className="rounded-none h-14 px-8 text-base bg-primary text-primary-foreground hover:bg-white hover:text-black transition-colors">
              <a href="#waitlist">Declare Independence</a>
            </Button>
            <Button size="lg" variant="outline" asChild className="rounded-none h-14 px-8 text-base border-muted-foreground/30 hover:bg-muted/50 transition-colors">
              <a href="#manifesto">Read the Manifesto</a>
            </Button>
          </motion.div>
        </div>
      </div>
    </section>
  );
}