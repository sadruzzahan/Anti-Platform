import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Link } from "wouter";
import {
  hasTrackingOptOutSignal,
  loadAnalytics,
  readConsent,
  trackPageview,
  writeConsent,
} from "@/lib/analytics";

/**
 * Footer-pinned consent banner.
 *  - Hidden by default, only visible if no valid choice is stored AND the
 *    user has not signalled DNT/GPC (in which case we silently default to
 *    "necessary").
 *  - "Necessary only" persists the choice and dismisses.
 *  - "Allow analytics" persists and immediately injects the analytics script.
 *  - On mount, if a previous "analytics" opt-in is still valid we re-inject
 *    the script so analytics works across reloads without re-prompting.
 */
export default function ConsentBanner() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const existing = readConsent();
    if (existing) {
      if (existing.choice === "analytics") loadAnalytics();
      return;
    }
    if (hasTrackingOptOutSignal()) {
      // Honour the signal silently — don't badger users who already said no.
      writeConsent("necessary");
      return;
    }
    setVisible(true);
  }, []);

  function accept(choice: "necessary" | "analytics") {
    writeConsent(choice);
    if (choice === "analytics") {
      loadAnalytics();
      // Plausible's manual build doesn't auto-fire on script load. Without
      // this nudge, the very page on which the user opted in would be missing
      // from analytics until they navigated. Wait one tick so the script has
      // attached `window.plausible` before we call it.
      setTimeout(() => trackPageview(), 250);
    }
    setVisible(false);
  }

  return (
    <AnimatePresence>
      {visible ? (
        <motion.div
          role="dialog"
          aria-live="polite"
          aria-label="Cookie and analytics consent"
          className="fixed bottom-0 left-0 right-0 z-[60] border-t border-border bg-background/95 backdrop-blur-md"
          initial={{ y: 80, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 80, opacity: 0 }}
          transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
        >
          <div className="container mx-auto px-6 py-5 flex flex-col md:flex-row items-start md:items-center gap-4 md:gap-6">
            <div className="flex-1 text-sm text-muted-foreground leading-relaxed">
              <p className="text-foreground font-medium mb-1">
                We don't track you. Unless you say so.
              </p>
              <p>
                We only set cookies needed to keep you signed in. If you'd
                like to help us understand which pages people land on, you
                can opt in to privacy-first analytics — no cookies, no IP
                stored, no cross-site tracking. Read the{" "}
                <Link href="/cookies" className="text-primary hover:underline">
                  cookie notice
                </Link>
                .
              </p>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <Button
                type="button"
                variant="outline"
                className="rounded-none"
                onClick={() => accept("necessary")}
              >
                Necessary only
              </Button>
              <Button
                type="button"
                className="rounded-none bg-foreground text-background hover:bg-primary hover:text-primary-foreground"
                onClick={() => accept("analytics")}
              >
                Allow analytics
              </Button>
            </div>
          </div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
