import React from "react";
import { Link, useLocation } from "wouter";
import {
  LayoutDashboard,
  Bot,
  Eye,
  Database,
  Store,
  Wallet,
  Settings,
  Menu,
  LogOut,
} from "lucide-react";
import { useClerk, useUser } from "@clerk/react";
import { useGetCurrentUser } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

const NAV_ITEMS = [
  { href: "/", label: "Overview", icon: LayoutDashboard },
  { href: "/agent", label: "AI Agent", icon: Bot },
  { href: "/attention", label: "Attention Rules", icon: Eye },
  { href: "/vault", label: "Data Vault", icon: Database },
  { href: "/marketplace", label: "Marketplace", icon: Store },
  { href: "/wallet", label: "Wallet", icon: Wallet },
  { href: "/settings", label: "Settings", icon: Settings },
];

export function AppLayout({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();
  const { data: user, isLoading, isError } = useGetCurrentUser();
  const { user: clerkUser } = useUser();
  const { signOut } = useClerk();
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false);

  const handleSignOut = async () => {
    await signOut({ redirectUrl: `${import.meta.env.BASE_URL}sign-in` });
  };

  const displayName =
    user?.displayName ??
    clerkUser?.fullName ??
    clerkUser?.primaryEmailAddress?.emailAddress ??
    "";
  const email =
    user?.email ?? clerkUser?.primaryEmailAddress?.emailAddress ?? "";

  if (isError) {
    return (
      <div className="flex h-screen items-center justify-center p-4 bg-background">
        <Alert variant="destructive" className="max-w-md">
          <AlertTitle>System Starting</AlertTitle>
          <AlertDescription>
            The Anti-Platform backend is spinning up. Please wait a moment and refresh.
          </AlertDescription>
        </Alert>
      </div>
    );
  }

  const NavLinks = () => (
    <div className="flex flex-col gap-1 w-full">
      {NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        const isActive = location === item.href || (item.href !== "/" && location.startsWith(item.href));
        return (
          <Link
            key={item.href}
            href={item.href}
            className={`flex items-center gap-3 px-3 py-2 rounded-md transition-all text-sm font-medium ${
              isActive
                ? "bg-primary text-primary-foreground"
                : "text-foreground hover:bg-secondary hover:text-secondary-foreground"
            }`}
            onClick={() => setMobileMenuOpen(false)}
          >
            <Icon className="h-4 w-4" />
            {item.label}
          </Link>
        );
      })}
    </div>
  );

  const UserPanel = () => (
    <div className="flex flex-col gap-3">
      {isLoading ? (
        <div className="flex items-center gap-3">
          <Skeleton className="h-10 w-10 rounded-full" />
          <div className="space-y-2">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-3 w-32" />
          </div>
        </div>
      ) : displayName ? (
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-full bg-secondary flex items-center justify-center text-sm font-bold text-secondary-foreground shrink-0">
            {displayName.charAt(0).toUpperCase()}
          </div>
          <div className="flex flex-col overflow-hidden flex-1">
            <span className="text-sm font-medium truncate">{displayName}</span>
            <span className="text-xs text-muted-foreground truncate">{email}</span>
          </div>
        </div>
      ) : null}
      <Button
        variant="outline"
        size="sm"
        onClick={handleSignOut}
        data-testid="button-sign-out"
        className="w-full justify-start gap-2"
      >
        <LogOut className="h-4 w-4" />
        Sign out
      </Button>
    </div>
  );

  return (
    <div className="flex min-h-screen w-full bg-background text-foreground">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex w-64 flex-col border-r bg-card/50 backdrop-blur-sm sticky top-0 h-screen">
        <div className="p-6">
          <div className="flex items-center gap-2 font-bold text-xl tracking-tight">
            <div className="h-6 w-6 rounded bg-primary text-primary-foreground flex items-center justify-center text-xs">
              AP
            </div>
            Anti-Platform
          </div>
        </div>
        <div className="flex-1 px-4 py-2 overflow-y-auto">
          <NavLinks />
        </div>
        <div className="p-4 mt-auto border-t">
          <UserPanel />
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-h-screen">
        {/* Mobile Header */}
        <header className="md:hidden flex items-center justify-between p-4 border-b bg-card/50 backdrop-blur-sm sticky top-0 z-50">
          <div className="flex items-center gap-2 font-bold text-lg tracking-tight">
            <div className="h-6 w-6 rounded bg-primary text-primary-foreground flex items-center justify-center text-xs">
              AP
            </div>
            Anti-Platform
          </div>
          <Sheet open={mobileMenuOpen} onOpenChange={setMobileMenuOpen}>
            <SheetTrigger asChild>
              <Button variant="outline" size="icon" className="h-9 w-9">
                <Menu className="h-5 w-5" />
              </Button>
            </SheetTrigger>
            <SheetContent side="left" className="w-[280px] p-0 flex flex-col">
              <div className="p-6 border-b">
                <div className="flex items-center gap-2 font-bold text-xl tracking-tight">
                  <div className="h-6 w-6 rounded bg-primary text-primary-foreground flex items-center justify-center text-xs">
                    AP
                  </div>
                  Anti-Platform
                </div>
              </div>
              <div className="flex-1 px-4 py-6 overflow-y-auto">
                <NavLinks />
              </div>
              <div className="p-4 border-t">
                <UserPanel />
              </div>
            </SheetContent>
          </Sheet>
        </header>

        {/* Page Content */}
        <main className="flex-1 p-4 md:p-8 lg:p-12 w-full max-w-6xl mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
