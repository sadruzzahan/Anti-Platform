import React, { useState } from "react";
import {
  useGetWallet,
  getGetWalletQueryKey,
  useListEarningEvents,
  getListEarningEventsQueryKey,
  useListPayouts,
  getListPayoutsQueryKey,
  useConnectPayoutMethod,
  useDisconnectPayoutMethod,
  useRequestPayout,
  type PayoutMethodConnectType,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import {
  Wallet as WalletIcon,
  Banknote,
  CreditCard,
  Plug,
  Unplug,
  ArrowDownToLine,
  Eye,
  Store,
  Hourglass,
  CheckCircle2,
  XCircle,
} from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import {
  getGetDashboardSummaryQueryKey,
  getGetAttentionEarningsQueryKey,
} from "@workspace/api-client-react";

const formatCurrency = (cents: number) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(
    cents / 100,
  );

export default function Wallet() {
  const queryClient = useQueryClient();
  const { data: wallet, isLoading: loadingWallet } = useGetWallet({
    query: { queryKey: getGetWalletQueryKey() },
  });
  const { data: events, isLoading: loadingEvents } = useListEarningEvents(
    { limit: 25 },
    { query: { queryKey: getListEarningEventsQueryKey({ limit: 25 }) } },
  );
  const { data: payouts, isLoading: loadingPayouts } = useListPayouts({
    query: { queryKey: getListPayoutsQueryKey() },
  });

  const connectMethod = useConnectPayoutMethod();
  const disconnectMethod = useDisconnectPayoutMethod();
  const requestPayout = useRequestPayout();

  const [connectOpen, setConnectOpen] = useState(false);
  const [withdrawOpen, setWithdrawOpen] = useState(false);
  const [methodForm, setMethodForm] = useState<{
    type: PayoutMethodConnectType;
    label: string;
    last4: string;
  }>({ type: "stripe", label: "Stripe Connect (Express)", last4: "" });
  const [withdrawAmount, setWithdrawAmount] = useState("");

  const invalidateWalletAndDashboard = () => {
    queryClient.invalidateQueries({ queryKey: getGetWalletQueryKey() });
    queryClient.invalidateQueries({
      queryKey: getListEarningEventsQueryKey({ limit: 25 }),
    });
    queryClient.invalidateQueries({ queryKey: getListPayoutsQueryKey() });
    queryClient.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey() });
    queryClient.invalidateQueries({
      queryKey: getGetAttentionEarningsQueryKey({ days: 30 }),
    });
  };

  const handleConnect = () => {
    if (!methodForm.label.trim()) {
      toast.error("Give your payout destination a name.");
      return;
    }
    connectMethod.mutate(
      {
        data: {
          type: methodForm.type,
          label: methodForm.label.trim(),
          last4: methodForm.last4.trim() || null,
        },
      },
      {
        onSuccess: () => {
          toast.success("Payout method connected");
          invalidateWalletAndDashboard();
          setConnectOpen(false);
        },
        onError: () => toast.error("Could not connect payout method"),
      },
    );
  };

  const handleDisconnect = () => {
    if (!window.confirm("Disconnect your payout destination?")) return;
    disconnectMethod.mutate(undefined, {
      onSuccess: () => {
        toast.success("Payout method removed");
        invalidateWalletAndDashboard();
      },
      onError: () => toast.error("Could not disconnect"),
    });
  };

  const openWithdraw = () => {
    if (!wallet?.payoutMethod) {
      toast.error("Connect a payout method first.");
      return;
    }
    if ((wallet?.balanceCents ?? 0) < 100) {
      toast.error("Need at least $1.00 of available balance.");
      return;
    }
    setWithdrawAmount(((wallet?.balanceCents ?? 0) / 100).toFixed(2));
    setWithdrawOpen(true);
  };

  const handleWithdraw = () => {
    const cents = Math.round(parseFloat(withdrawAmount) * 100);
    if (!Number.isFinite(cents) || cents < 100) {
      toast.error("Minimum withdrawal is $1.00");
      return;
    }
    requestPayout.mutate(
      { data: { amountCents: cents } },
      {
        onSuccess: () => {
          toast.success(`Sent ${formatCurrency(cents)} to your payout method`);
          invalidateWalletAndDashboard();
          setWithdrawOpen(false);
        },
        onError: (err: unknown) => {
          const message =
            (err as { message?: string })?.message ?? "Withdrawal failed";
          toast.error(message);
        },
      },
    );
  };

  const method = wallet?.payoutMethod ?? null;

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Wallet</h1>
        <p className="text-muted-foreground mt-2">
          Real money from real buyers. Connect a payout destination to withdraw
          what you've earned.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Card className="bg-primary text-primary-foreground md:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-sm font-medium">
              Available Balance
            </CardTitle>
            <WalletIcon className="h-4 w-4 opacity-75" />
          </CardHeader>
          <CardContent>
            {loadingWallet ? (
              <Skeleton className="h-10 w-40 bg-primary-foreground/20" />
            ) : (
              <div className="text-4xl font-bold">
                {formatCurrency(wallet?.balanceCents ?? 0)}
              </div>
            )}
            <div className="flex flex-wrap gap-x-6 gap-y-2 mt-3 text-xs opacity-90">
              <div>
                Lifetime earned:{" "}
                <span className="font-semibold">
                  {formatCurrency(wallet?.lifetimeEarnedCents ?? 0)}
                </span>
              </div>
              <div>
                Pending payouts:{" "}
                <span className="font-semibold">
                  {formatCurrency(wallet?.pendingPayoutCents ?? 0)}
                </span>
              </div>
            </div>
            <Button
              variant="secondary"
              className="mt-5"
              onClick={openWithdraw}
              disabled={
                !method ||
                method.status !== "connected" ||
                (wallet?.balanceCents ?? 0) < 100
              }
            >
              <ArrowDownToLine className="h-4 w-4 mr-2" />
              Withdraw
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2 space-y-0">
            <CardTitle className="text-sm font-medium">Payout Method</CardTitle>
            <CreditCard className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent className="space-y-3">
            {loadingWallet ? (
              <Skeleton className="h-16 w-full" />
            ) : method ? (
              <>
                <div className="flex items-start gap-3">
                  <div className="h-10 w-10 rounded-md bg-secondary flex items-center justify-center">
                    {method.type === "stripe" ? (
                      <Plug className="h-5 w-5" />
                    ) : (
                      <Banknote className="h-5 w-5" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="font-medium truncate">{method.label}</div>
                    <div className="text-xs text-muted-foreground">
                      {method.last4 ? `•••• ${method.last4} · ` : ""}
                      <Badge
                        variant={
                          method.status === "connected"
                            ? "default"
                            : "secondary"
                        }
                        className="ml-1"
                      >
                        {method.status}
                      </Badge>
                    </div>
                  </div>
                </div>
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setMethodForm({
                        type: method.type as PayoutMethodConnectType,
                        label: method.label,
                        last4: method.last4 ?? "",
                      });
                      setConnectOpen(true);
                    }}
                  >
                    Update
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={handleDisconnect}
                    className="text-destructive hover:text-destructive"
                  >
                    <Unplug className="h-3.5 w-3.5 mr-1" /> Disconnect
                  </Button>
                </div>
              </>
            ) : (
              <>
                <p className="text-sm text-muted-foreground">
                  No payout destination yet. Connect Stripe Connect or a bank
                  account to receive your earnings.
                </p>
                <Button onClick={() => setConnectOpen(true)} className="w-full">
                  <Plug className="h-4 w-4 mr-2" /> Connect Payout Method
                </Button>
              </>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Earning Events</CardTitle>
          <CardDescription>
            Every time someone paid for your data or attention.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {loadingEvents ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-14 w-full" />
              ))}
            </div>
          ) : events && events.length > 0 ? (
            <div className="divide-y">
              {events.map((e) => (
                <div
                  key={e.id}
                  className="flex items-center gap-4 py-3 first:pt-0 last:pb-0"
                >
                  <div
                    className={`h-9 w-9 rounded-full flex items-center justify-center ${
                      e.source === "attention"
                        ? "bg-primary/10 text-primary"
                        : "bg-secondary text-secondary-foreground"
                    }`}
                  >
                    {e.source === "attention" ? (
                      <Eye className="h-4 w-4" />
                    ) : (
                      <Store className="h-4 w-4" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="font-medium truncate">{e.description}</div>
                    <div className="text-xs text-muted-foreground">
                      {e.payerName} ·{" "}
                      {format(new Date(e.createdAt), "MMM dd, yyyy h:mm a")}
                    </div>
                  </div>
                  <div className="text-right font-mono font-semibold">
                    +{formatCurrency(e.amountCents)}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground py-8 text-center">
              No earnings yet. Set attention rules or list data to start.
            </p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Payouts</CardTitle>
          <CardDescription>Withdrawals sent to your destination.</CardDescription>
        </CardHeader>
        <CardContent>
          {loadingPayouts ? (
            <Skeleton className="h-20 w-full" />
          ) : payouts && payouts.length > 0 ? (
            <div className="divide-y">
              {payouts.map((p) => {
                const Icon =
                  p.status === "paid"
                    ? CheckCircle2
                    : p.status === "failed"
                      ? XCircle
                      : Hourglass;
                const tone =
                  p.status === "paid"
                    ? "text-green-600"
                    : p.status === "failed"
                      ? "text-destructive"
                      : "text-muted-foreground";
                return (
                  <div key={p.id} className="flex items-center gap-4 py-3">
                    <Icon className={`h-5 w-5 ${tone}`} />
                    <div className="flex-1 min-w-0">
                      <div className="font-medium">
                        {formatCurrency(p.amountCents)} to {p.destinationLabel}
                      </div>
                      <div className="text-xs text-muted-foreground">
                        {format(new Date(p.createdAt), "MMM dd, yyyy h:mm a")}
                        {p.failureReason ? ` · ${p.failureReason}` : ""}
                      </div>
                    </div>
                    <Badge
                      variant={p.status === "paid" ? "default" : "secondary"}
                    >
                      {p.status}
                    </Badge>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground py-8 text-center">
              No payouts yet.
            </p>
          )}
        </CardContent>
      </Card>

      <Dialog open={connectOpen} onOpenChange={setConnectOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Connect Payout Method</DialogTitle>
            <DialogDescription>
              Pick where your earnings should land. Stripe Connect onboards in
              one click; bank/PayPal you label yourself.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label>Type</Label>
              <Select
                value={methodForm.type}
                onValueChange={(v) =>
                  setMethodForm({
                    ...methodForm,
                    type: v as PayoutMethodConnectType,
                  })
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="stripe">Stripe Connect</SelectItem>
                  <SelectItem value="bank">Bank account (ACH)</SelectItem>
                  <SelectItem value="paypal">PayPal</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-2">
              <Label>Label</Label>
              <Input
                value={methodForm.label}
                onChange={(e) =>
                  setMethodForm({ ...methodForm, label: e.target.value })
                }
                placeholder="e.g. Stripe Connect (Express)"
              />
            </div>
            <div className="grid gap-2">
              <Label>Last 4 (optional)</Label>
              <Input
                value={methodForm.last4}
                onChange={(e) =>
                  setMethodForm({
                    ...methodForm,
                    last4: e.target.value.replace(/\D/g, "").slice(0, 4),
                  })
                }
                placeholder="4242"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConnectOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleConnect} disabled={connectMethod.isPending}>
              Connect
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={withdrawOpen} onOpenChange={setWithdrawOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Withdraw Earnings</DialogTitle>
            <DialogDescription>
              Sending to{" "}
              <span className="font-medium">
                {method?.label}
                {method?.last4 ? ` •••• ${method.last4}` : ""}
              </span>
              . Available: {formatCurrency(wallet?.balanceCents ?? 0)}.
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-2 py-4">
            <Label>Amount (USD)</Label>
            <div className="relative">
              <span className="absolute left-3 top-2.5 text-muted-foreground">
                $
              </span>
              <Input
                type="number"
                min={1}
                step="0.01"
                className="pl-7"
                value={withdrawAmount}
                onChange={(e) => setWithdrawAmount(e.target.value)}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setWithdrawOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleWithdraw} disabled={requestPayout.isPending}>
              Withdraw
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
