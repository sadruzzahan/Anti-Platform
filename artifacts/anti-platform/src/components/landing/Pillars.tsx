import { motion } from "framer-motion";
import vaultArt from "@/assets/images/vault-art.png";
import aiAgent from "@/assets/images/ai-agent.png";

const PILLARS = [
  {
    num: "01",
    title: "The Personal Data Vault",
    desc: "All of your data — browsing history, purchase history, location data, health data — is stored encrypted in a vault you control. It never leaves your control without explicit permission. You hold the keys.",
  },
  {
    num: "02",
    title: "The Personal AI Agent",
    desc: "An AI model that lives in your vault and understands your goals, values, and time-value. It acts on your behalf: filtering information, negotiating with platforms, and blocking content that conflicts with your values.",
  },
  {
    num: "03",
    title: "The Attention Economy Interface",
    desc: "Currently: you go to platforms and they show you ads. Anti-Platform: advertisers pay your personal AI for access to your attention. You set a price for your attention. You are compensated.",
  },
  {
    num: "04",
    title: "The Data Marketplace",
    desc: "Sell anonymized, aggregated data on your terms to research institutions and companies. You set the rules on what can be sold. Payments go directly to your embedded wallet.",
  },
  {
    num: "05",
    title: "The Interoperability Layer",
    desc: "An open protocol that makes your personal OS interoperable with every major platform. Platforms that want to reach you must speak to your OS via a standardized interface.",
  },
];

export default function Pillars() {
  return (
    <section id="pillars" className="py-32 md:py-48 bg-background relative overflow-hidden">
      <div className="container mx-auto px-6">
        <motion.div 
          className="max-w-3xl mb-24"
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.8 }}
        >
          <h2 className="text-5xl md:text-7xl font-serif font-medium tracking-tight mb-8">
            The Architecture of <br/><span className="text-primary italic">Independence.</span>
          </h2>
          <p className="text-xl text-muted-foreground font-light">
            The Anti-Platform is a personal operating system for your digital life, built on five core functions.
          </p>
        </motion.div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-24 items-start">
          <div className="flex flex-col gap-16">
            {PILLARS.map((pillar, idx) => (
              <motion.div 
                key={idx}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-100px" }}
                transition={{ duration: 0.6, delay: idx * 0.1 }}
                className="group cursor-default"
              >
                <div className="flex items-baseline gap-6">
                  <span className="text-sm font-mono text-muted-foreground group-hover:text-primary transition-colors mt-2">
                    {pillar.num}
                  </span>
                  <div>
                    <h3 className="text-2xl md:text-3xl font-serif mb-4 group-hover:text-primary transition-colors">
                      {pillar.title}
                    </h3>
                    <p className="text-muted-foreground leading-relaxed">
                      {pillar.desc}
                    </p>
                  </div>
                </div>
                {idx !== PILLARS.length - 1 && (
                  <div className="w-full h-[1px] bg-border mt-16 group-hover:bg-primary/30 transition-colors"></div>
                )}
              </motion.div>
            ))}
          </div>

          <div className="hidden lg:block sticky top-32 space-y-8">
            <motion.div 
              className="aspect-square w-full bg-card border border-border relative overflow-hidden"
              initial={{ opacity: 0, scale: 0.95 }}
              whileInView={{ opacity: 1, scale: 1 }}
              viewport={{ once: true }}
              transition={{ duration: 1 }}
            >
              <img src={vaultArt} alt="Abstract render of an encrypted personal data vault" loading="lazy" decoding="async" width="800" height="800" className="object-cover w-full h-full opacity-80 mix-blend-screen" />
              <div className="absolute inset-0 border border-primary/20 m-4"></div>
            </motion.div>
            
            <motion.div 
              className="aspect-[4/3] w-full bg-card border border-border relative overflow-hidden"
              initial={{ opacity: 0, y: 40 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 1, delay: 0.2 }}
            >
              <img src={aiAgent} alt="Abstract render of a personal AI agent operating on the user's behalf" loading="lazy" decoding="async" width="800" height="600" className="object-cover w-full h-full opacity-70 mix-blend-screen" />
              <div className="absolute inset-0 bg-gradient-to-t from-background to-transparent"></div>
              <div className="absolute bottom-6 left-6 right-6">
                <p className="font-mono text-xs text-primary uppercase tracking-widest">System Status</p>
                <p className="text-sm text-muted-foreground mt-2">Agent active. Filtering noise. Negotiating attention bids.</p>
              </div>
            </motion.div>
          </div>
        </div>
      </div>
    </section>
  );
}