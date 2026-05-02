import { motion } from "framer-motion";

export default function Manifesto() {
  return (
    <section id="manifesto" className="py-32 md:py-48 bg-card border-y border-border">
      <div className="container mx-auto px-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-24">
          <div className="lg:col-span-4">
            <motion.div
              initial={{ opacity: 0, x: -20 }}
              whileInView={{ opacity: 1, x: 0 }}
              viewport={{ once: true, margin: "-100px" }}
              transition={{ duration: 0.8 }}
              className="sticky top-32"
            >
              <h2 className="text-4xl md:text-5xl font-serif tracking-tight mb-6">The Extraction <br/><span className="text-primary italic">Model.</span></h2>
              <div className="w-full h-[1px] bg-border my-8"></div>
              <p className="text-muted-foreground uppercase tracking-widest text-xs font-semibold">
                Section 01 // The Inversion
              </p>
            </motion.div>
          </div>

          <div className="lg:col-span-8">
            <div className="prose prose-invert prose-lg md:prose-xl prose-p:text-muted-foreground prose-headings:font-serif prose-headings:text-foreground prose-headings:font-normal max-w-none">
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-100px" }}
                transition={{ duration: 0.8, delay: 0.2 }}
              >
                <p className="lead text-2xl md:text-3xl text-foreground font-light mb-12 text-balance">
                  Every platform you use — Google, Meta, TikTok, Amazon — is built on the same economic model. You are the product.
                </p>
              </motion.div>

              <motion.div
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-100px" }}
                transition={{ duration: 0.8, delay: 0.3 }}
              >
                <p>
                  Your attention is extracted, packaged, and sold to advertisers. Your data is collected, analyzed, and used to manipulate your behavior. The platform grows richer as your time, focus, and psychological energy are consumed.
                </p>
                <p>
                  This model is not a feature. It is the entire business.
                </p>
              </motion.div>

              <motion.div
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-100px" }}
                transition={{ duration: 0.8, delay: 0.4 }}
                className="my-16 pl-8 border-l-2 border-primary"
              >
                <h3 className="text-3xl font-serif mb-4">The Inversion</h3>
                <p className="text-foreground">
                  The Anti-Platform replaces the extraction model entirely with an economy you control. Instead of platforms capturing your attention, you own the attention marketplace and every platform negotiates access to you.
                </p>
              </motion.div>

              <motion.div
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-100px" }}
                transition={{ duration: 0.8, delay: 0.5 }}
              >
                <p>
                  You become the platform. Every service, every advertiser, every content creator must interface with your personal AI OS — which represents your goals, your preferences, and your time — rather than the reverse.
                </p>
                <p>
                  This is not an ad-blocker. Ad-blockers are defensive tools that block the extraction. The Anti-Platform is a new offensive capability. It is an asset management system for your digital life.
                </p>
              </motion.div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}