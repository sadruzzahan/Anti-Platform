import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";

const TIERS = [
  {
    name: "Free",
    price: "$0",
    period: "forever",
    desc: "The foundation of data sovereignty.",
    features: [
      "Basic encrypted data vault",
      "No AI agent",
      "Limited platform connections",
      "Local storage only",
    ],
    cta: "Join Waitlist",
    variant: "outline" as const,
  },
  {
    name: "Personal",
    price: "$9",
    period: "/mo",
    desc: "Full autonomy and monetization.",
    features: [
      "Full personal AI agent",
      "Unlimited platform connections",
      "Data marketplace access",
      "Attention economy interface",
      "Cloud + local sync",
    ],
    cta: "Join Waitlist",
    variant: "default" as const,
    featured: true,
  },
  {
    name: "Pro",
    price: "$29",
    period: "/mo",
    desc: "For families and power users.",
    features: [
      "Advanced reasoning AI",
      "Family vault sharing",
      "Business data management",
      "Priority API access",
      "White-glove support",
    ],
    cta: "Join Waitlist",
    variant: "outline" as const,
  },
];

export default function Pricing() {
  return (
    <section id="pricing" className="py-32 md:py-48 bg-card border-t border-border">
      <div className="container mx-auto px-6">
        <motion.div 
          className="text-center max-w-3xl mx-auto mb-24"
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.8 }}
        >
          <p className="text-primary font-medium tracking-widest uppercase text-sm mb-6">
            The Economics
          </p>
          <h2 className="text-4xl md:text-6xl font-serif tracking-tight mb-8">
            An investment in <br/>your <span className="italic">attention.</span>
          </h2>
          <p className="text-xl text-muted-foreground font-light text-balance">
            A privacy product that is free is extracting from you elsewhere. We charge a transparent fee so your AI serves only you.
          </p>
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 max-w-6xl mx-auto">
          {TIERS.map((tier, idx) => (
            <motion.div
              key={idx}
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-50px" }}
              transition={{ duration: 0.6, delay: idx * 0.1 }}
              className={`relative flex flex-col p-8 border ${
                tier.featured 
                  ? "border-primary bg-background shadow-2xl shadow-primary/5" 
                  : "border-border bg-card"
              }`}
            >
              {tier.featured && (
                <div className="absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-primary text-primary-foreground text-xs font-bold uppercase tracking-widest py-1 px-4">
                  Standard
                </div>
              )}
              
              <div className="mb-8">
                <h3 className="text-2xl font-serif mb-2">{tier.name}</h3>
                <p className="text-muted-foreground text-sm h-10">{tier.desc}</p>
              </div>

              <div className="mb-8 flex items-baseline gap-1">
                <span className="text-5xl font-serif tracking-tighter">{tier.price}</span>
                <span className="text-muted-foreground">{tier.period}</span>
              </div>

              <div className="flex-1">
                <ul className="space-y-4 mb-8">
                  {tier.features.map((feature, fIdx) => (
                    <li key={fIdx} className="flex items-start gap-3 text-sm">
                      <svg className="w-4 h-4 text-primary mt-0.5 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                      </svg>
                      <span className="text-muted-foreground">{feature}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <Button 
                asChild 
                variant={tier.variant} 
                className={`w-full rounded-none h-12 ${
                  tier.featured ? "bg-primary text-primary-foreground hover:bg-white hover:text-black" : ""
                }`}
              >
                <a href="#waitlist">{tier.cta}</a>
              </Button>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}