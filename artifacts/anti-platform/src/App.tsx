import { useEffect } from "react";
import { Switch, Route, Router as WouterRouter, useLocation } from "wouter";
import { trackPageview } from "@/lib/analytics";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/not-found";
import LandingPage from "@/pages/LandingPage";
import PrivacyPage from "@/pages/legal/Privacy";
import TermsPage from "@/pages/legal/Terms";
import CookiesPage from "@/pages/legal/Cookies";
import DPAPage from "@/pages/legal/DPA";
import SecurityPage from "@/pages/legal/Security";
import ContactPage from "@/pages/legal/Contact";
import ConsentBanner from "@/components/consent/ConsentBanner";

const queryClient = new QueryClient();

/**
 * Fires a Plausible pageview on every client-side route change. Wrapped in
 * its own component so the `useLocation` hook lives inside <WouterRouter>.
 * Safe before consent — `trackPageview` is a no-op until analytics loads.
 */
function PageviewTracker() {
  const [location] = useLocation();
  useEffect(() => {
    trackPageview();
  }, [location]);
  return null;
}

function Router() {
  return (
    <Switch>
      <Route path="/" component={LandingPage} />
      <Route path="/privacy" component={PrivacyPage} />
      <Route path="/terms" component={TermsPage} />
      <Route path="/cookies" component={CookiesPage} />
      <Route path="/dpa" component={DPAPage} />
      <Route path="/security" component={SecurityPage} />
      <Route path="/contact" component={ContactPage} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
          <a
            href="#main"
            className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[100] focus:px-3 focus:py-2 focus:bg-primary focus:text-primary-foreground focus:rounded-none"
          >
            Skip to content
          </a>
          <PageviewTracker />
          <Router />
          <ConsentBanner />
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
