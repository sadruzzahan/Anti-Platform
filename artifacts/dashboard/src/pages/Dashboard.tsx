import React from "react";
import { 
  useGetDashboardSummary, 
  getGetDashboardSummaryQueryKey,
  useGetAttentionEarnings,
  getGetAttentionEarningsQueryKey,
  useGetVaultActivity,
  getGetVaultActivityQueryKey,
  useGetWallet,
  getGetWalletQueryKey,
} from "@workspace/api-client-react";
import { format } from "date-fns";
import { 
  Activity, 
  Database, 
  Eye, 
  Store, 
  TrendingUp,
  ShieldAlert,
  ArrowRight,
  ShieldCheck,
  Link as LinkIcon
} from "lucide-react";
import { Link } from "wouter";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Area, AreaChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

export default function Dashboard() {
  const { data: summary, isLoading: isLoadingSummary } = useGetDashboardSummary({
    query: { queryKey: getGetDashboardSummaryQueryKey() }
  });

  const { data: earnings, isLoading: isLoadingEarnings } = useGetAttentionEarnings({ days: 30 }, {
    query: { queryKey: getGetAttentionEarningsQueryKey({ days: 30 }) }
  });

  const { data: activities, isLoading: isLoadingActivities } = useGetVaultActivity({ limit: 5 }, {
    query: { queryKey: getGetVaultActivityQueryKey({ limit: 5 }) }
  });

  const { data: wallet, isLoading: isLoadingWallet } = useGetWallet({
    query: { queryKey: getGetWalletQueryKey() }
  });

  const formatCurrency = (cents: number, currency: string = 'USD') => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: currency,
    }).format(cents / 100);
  };

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Command Center</h1>
        <p className="text-muted-foreground mt-2">
          Your data is secure. You are in control of who accesses it and at what price.
        </p>
      </div>

      {/* Metrics Grid */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {/* Vault Stats */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-sm font-medium">Vault Connections</CardTitle>
            <Database className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            {isLoadingSummary ? (
              <Skeleton className="h-8 w-16" />
            ) : (
              <div className="text-2xl font-bold">{summary?.vault.connectionsCount || 0}</div>
            )}
            <p className="text-xs text-muted-foreground mt-1">
              {isLoadingSummary ? (
                <Skeleton className="h-3 w-24" />
              ) : (
                `${(summary?.vault.dataPointsCount || 0).toLocaleString()} data points secured`
              )}
            </p>
          </CardContent>
        </Card>

        {/* Attention Stats */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-sm font-medium">Active Rules</CardTitle>
            <Eye className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            {isLoadingSummary ? (
              <Skeleton className="h-8 w-16" />
            ) : (
              <div className="text-2xl font-bold">{summary?.attention.activeRulesCount || 0}</div>
            )}
            <p className="text-xs text-muted-foreground mt-1">
              Attention pricing rules active
            </p>
          </CardContent>
        </Card>

        {/* Marketplace Stats */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-sm font-medium">Data Sold</CardTitle>
            <Store className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            {isLoadingSummary ? (
              <Skeleton className="h-8 w-16" />
            ) : (
              <div className="text-2xl font-bold">{summary?.marketplace.dataSoldCount || 0}</div>
            )}
            <p className="text-xs text-muted-foreground mt-1">
              From {summary?.marketplace.activeListingsCount || 0} active listings
            </p>
          </CardContent>
        </Card>

        {/* Wallet Balance */}
        <Link href="/wallet" className="block group">
          <Card className="bg-primary text-primary-foreground transition-shadow group-hover:shadow-lg h-full">
            <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
              <CardTitle className="text-sm font-medium">Available Balance</CardTitle>
              <TrendingUp className="h-4 w-4 opacity-75" />
            </CardHeader>
            <CardContent>
              {isLoadingWallet ? (
                <Skeleton className="h-8 w-24 bg-primary-foreground/20" />
              ) : (
                <div className="text-2xl font-bold">
                  {formatCurrency(wallet?.balanceCents ?? 0, wallet?.currency || 'USD')}
                </div>
              )}
              <p className="text-xs opacity-75 mt-1 flex items-center gap-1">
                {isLoadingWallet ? null : (
                  <>
                    Lifetime {formatCurrency(wallet?.lifetimeEarnedCents ?? 0, wallet?.currency || 'USD')} ·
                  </>
                )}{" "}
                Withdraw <ArrowRight className="h-3 w-3" />
              </p>
            </CardContent>
          </Card>
        </Link>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-7">
        {/* Chart */}
        <Card className="lg:col-span-4">
          <CardHeader>
            <CardTitle>Attention Revenue</CardTitle>
            <CardDescription>Your earnings over the last 30 days</CardDescription>
          </CardHeader>
          <CardContent>
            {isLoadingEarnings ? (
              <div className="h-[300px] flex items-center justify-center">
                <Skeleton className="h-full w-full" />
              </div>
            ) : earnings?.points && earnings.points.length > 0 ? (
              <div className="h-[300px]">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart
                    data={earnings.points}
                    margin={{ top: 10, right: 10, left: 0, bottom: 0 }}
                  >
                    <defs>
                      <linearGradient id="colorEarnings" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="hsl(var(--primary))" stopOpacity={0.3} />
                        <stop offset="95%" stopColor="hsl(var(--primary))" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <XAxis 
                      dataKey="date" 
                      tickFormatter={(val) => format(new Date(val), 'MMM dd')}
                      stroke="hsl(var(--muted-foreground))"
                      fontSize={12}
                      tickLine={false}
                      axisLine={false}
                    />
                    <YAxis 
                      tickFormatter={(val) => `$${(val / 100).toFixed(0)}`}
                      stroke="hsl(var(--muted-foreground))"
                      fontSize={12}
                      tickLine={false}
                      axisLine={false}
                    />
                    <Tooltip 
                      formatter={(value: number) => [`$${(value / 100).toFixed(2)}`, 'Earnings']}
                      labelFormatter={(label) => format(new Date(label), 'MMMM dd, yyyy')}
                      contentStyle={{ backgroundColor: 'hsl(var(--card))', borderColor: 'hsl(var(--border))' }}
                    />
                    <Area 
                      type="monotone" 
                      dataKey="amountCents" 
                      stroke="hsl(var(--primary))" 
                      fillOpacity={1} 
                      fill="url(#colorEarnings)" 
                      strokeWidth={2}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="h-[300px] flex flex-col items-center justify-center text-center p-4 border border-dashed rounded-md bg-muted/20">
                <Activity className="h-10 w-10 text-muted-foreground mb-4" />
                <h3 className="text-lg font-medium">No earnings yet</h3>
                <p className="text-sm text-muted-foreground max-w-sm mt-1">
                  Connect your accounts and set attention rules to start earning from advertisers.
                </p>
                <Link href="/attention" className="mt-4">
                  <Button size="sm">Set Rules</Button>
                </Link>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Activity Feed */}
        <Card className="lg:col-span-3">
          <CardHeader>
            <CardTitle>Recent Activity</CardTitle>
            <CardDescription>Latest events in your vault</CardDescription>
          </CardHeader>
          <CardContent>
            {isLoadingActivities ? (
              <div className="space-y-4">
                {[1, 2, 3, 4].map(i => (
                  <div key={i} className="flex gap-3">
                    <Skeleton className="h-8 w-8 rounded-full" />
                    <div className="space-y-2 flex-1">
                      <Skeleton className="h-4 w-full" />
                      <Skeleton className="h-3 w-24" />
                    </div>
                  </div>
                ))}
              </div>
            ) : activities && activities.length > 0 ? (
              <div className="space-y-6">
                {activities.map((event) => (
                  <div key={event.id} className="flex gap-3">
                    <div className="mt-0.5">
                      {event.eventType === 'connected' ? (
                        <div className="h-8 w-8 rounded-full bg-green-500/10 text-green-600 flex items-center justify-center">
                          <LinkIcon className="h-4 w-4" />
                        </div>
                      ) : event.eventType === 'data_sold' || event.eventType === 'rule_triggered' ? (
                        <div className="h-8 w-8 rounded-full bg-primary/10 text-primary flex items-center justify-center">
                          <Store className="h-4 w-4" />
                        </div>
                      ) : event.eventType === 'revoked' ? (
                        <div className="h-8 w-8 rounded-full bg-destructive/10 text-destructive flex items-center justify-center">
                          <ShieldAlert className="h-4 w-4" />
                        </div>
                      ) : (
                        <div className="h-8 w-8 rounded-full bg-secondary text-secondary-foreground flex items-center justify-center">
                          <ShieldCheck className="h-4 w-4" />
                        </div>
                      )}
                    </div>
                    <div className="flex flex-col">
                      <p className="text-sm font-medium">{event.message}</p>
                      <div className="flex items-center gap-2 mt-1">
                        <span className="text-xs font-medium px-1.5 py-0.5 rounded-sm bg-secondary text-secondary-foreground uppercase tracking-wider">
                          {event.platform}
                        </span>
                        <span className="text-xs text-muted-foreground">
                          {format(new Date(event.createdAt), 'MMM dd, h:mm a')}
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="h-full min-h-[200px] flex flex-col items-center justify-center text-center p-4">
                <ShieldCheck className="h-10 w-10 text-muted-foreground mb-4" />
                <h3 className="text-lg font-medium">Quiet in the vault</h3>
                <p className="text-sm text-muted-foreground max-w-sm mt-1">
                  Connect your accounts to start syncing data.
                </p>
                <Link href="/vault" className="mt-4">
                  <Button size="sm" variant="outline">Go to Vault</Button>
                </Link>
              </div>
            )}
          </CardContent>
          {activities && activities.length > 0 && (
            <CardFooter className="pt-2 border-t mt-4">
              <Link href="/vault" className="w-full">
                <Button variant="ghost" className="w-full justify-between">
                  View all vault activity
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
            </CardFooter>
          )}
        </Card>
      </div>
    </div>
  );
}