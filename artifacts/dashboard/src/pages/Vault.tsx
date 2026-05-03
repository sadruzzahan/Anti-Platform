import React, { useState } from "react";
import {
  useListVaultConnections,
  getListVaultConnectionsQueryKey,
  useCreateVaultConnection,
  useUpdateVaultConnection,
  useDeleteVaultConnection,
  useListVaultIntegrations,
  getListVaultIntegrationsQueryKey,
  useConnectVaultIntegration,
  useSyncVaultConnection,
  VaultConnection,
  VaultDeleteResult,
} from "@workspace/api-client-react";

type ApiError = { payload?: { error?: string }; message?: string };
const errorMessage = (err: unknown, fallback: string): string => {
  if (typeof err === "object" && err !== null) {
    const e = err as ApiError;
    return e.payload?.error ?? e.message ?? fallback;
  }
  return fallback;
};
import { useQueryClient } from "@tanstack/react-query";
import {
  Database,
  Plus,
  Trash2,
  PauseCircle,
  PlayCircle,
  Link as LinkIcon,
  Layers,
  RefreshCw,
  ShieldCheck,
  ShieldAlert,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { format } from "date-fns";

const PLATFORM_DATA_CATEGORIES: Record<string, string[]> = {
  twitter: ["Posts", "Followers", "DMs", "Likes", "Bookmarks"],
  instagram: ["Photos", "Stories", "Followers", "DMs", "Saved"],
  linkedin: ["Profile", "Connections", "Posts", "Messages", "Endorsements"],
  google: ["Gmail messages", "Threads", "Labels"],
  github: ["Repos", "Followers", "Following", "Gists"],
  amazon: ["Orders", "Reviews", "Wishlist", "Browsing", "Returns"],
  discord: ["Servers (guilds)", "Linked accounts", "Profile"],
};

const dataCategoriesFor = (platform: string): string[] =>
  PLATFORM_DATA_CATEGORIES[platform.toLowerCase()] ?? [
    "Profile",
    "Activity",
    "Content",
  ];

export default function Vault() {
  const queryClient = useQueryClient();
  const { data: connections, isLoading } = useListVaultConnections({
    query: { queryKey: getListVaultConnectionsQueryKey() },
  });
  const { data: integrations } = useListVaultIntegrations({
    query: { queryKey: getListVaultIntegrationsQueryKey() },
  });

  const createConnection = useCreateVaultConnection();
  const updateConnection = useUpdateVaultConnection();
  const deleteConnection = useDeleteVaultConnection();
  const connectIntegration = useConnectVaultIntegration();
  const syncConnection = useSyncVaultConnection();

  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [formData, setFormData] = useState({
    platform: "twitter",
    accountLabel: "",
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: getListVaultConnectionsQueryKey() });
    queryClient.invalidateQueries({ queryKey: getListVaultIntegrationsQueryKey() });
  };

  const handleConnectOAuth = (provider: "gmail" | "github" | "discord") => {
    connectIntegration.mutate(
      { provider },
      {
        onSuccess: (row) => {
          invalidate();
          toast.success(
            `Connected ${provider}: ${row.dataPointsCount.toLocaleString()} data points imported`,
          );
        },
        onError: (err) => {
          toast.error(
            errorMessage(
              err,
              "Failed to connect. Make sure the integration is set up in Replit.",
            ),
          );
        },
      },
    );
  };

  const handleSync = (id: string) => {
    syncConnection.mutate(
      { id },
      {
        onSuccess: (row) => {
          invalidate();
          toast.success(
            `Sync complete — ${row.dataPointsCount.toLocaleString()} data points`,
          );
        },
        onError: (err) => {
          toast.error(errorMessage(err, "Sync failed"));
        },
      },
    );
  };

  const handleCreate = () => {
    if (!formData.accountLabel) {
      toast.error("Account label is required");
      return;
    }

    createConnection.mutate(
      { data: { ...formData, status: "connected" } },
      {
        onSuccess: () => {
          invalidate();
          toast.success("Connection added to vault");
          setIsDialogOpen(false);
          setFormData({ platform: "twitter", accountLabel: "" });
        },
        onError: () => toast.error("Failed to create connection"),
      },
    );
  };

  const handleToggleStatus = (conn: VaultConnection) => {
    const newStatus = conn.status === "paused" ? "connected" : "paused";
    updateConnection.mutate(
      { id: conn.id, data: { status: newStatus } },
      {
        onSuccess: () => {
          invalidate();
          toast.success(`Connection ${newStatus}`);
        },
      },
    );
  };

  const handleRevoke = (conn: VaultConnection) => {
    const msg = conn.provider
      ? `This will attempt to revoke the ${conn.provider} OAuth grant and delete all locally synced data. Continue?`
      : "Remove this connection and delete all synced data?";
    if (!window.confirm(msg)) return;
    deleteConnection.mutate(
      { id: conn.id },
      {
        onSuccess: (result: VaultDeleteResult) => {
          invalidate();
          const rev = result.revocation;
          if (!rev) {
            toast.success("Connection removed and data deleted.");
          } else if (rev.status === "revoked") {
            toast.success(
              `${rev.provider} OAuth grant revoked at upstream provider. Data deleted.`,
            );
          } else if (rev.status === "unsupported") {
            const url = rev.revocationUrl ?? "https://replit.com/account#connections";
            window.open(url, "_blank", "noopener,noreferrer");
            toast.warning(
              `Local ${rev.provider} data deleted. Opened the revoke page in a new tab — confirm there to fully revoke the OAuth grant.`,
              { duration: 9000 },
            );
          } else {
            toast.error(
              `Data deleted, but upstream revoke failed: ${rev.reason ?? "unknown error"}.`,
              { duration: 8000 },
            );
          }
        },
        onError: (err) => {
          toast.error(errorMessage(err, "Failed to remove connection"));
        },
      },
    );
  };

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Data Vault</h1>
          <p className="text-muted-foreground mt-2">
            Connect platforms to securely extract, encrypt, and store your personal data locally.
          </p>
        </div>
        <Button variant="outline" onClick={() => setIsDialogOpen(true)}>
          <Plus className="h-4 w-4 mr-2" />
          Manual entry
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Connect a real account</CardTitle>
          <CardDescription>
            Link via Replit-managed OAuth. We pull live data into your vault — no
            credentials stored here.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3 md:grid-cols-3">
          {(integrations ?? []).map((it) => (
            <div
              key={it.provider}
              className="flex items-center justify-between border rounded-md p-4"
            >
              <div className="flex items-center gap-3">
                <div className="h-10 w-10 rounded bg-secondary flex items-center justify-center uppercase font-bold text-sm">
                  {it.displayName.substring(0, 2)}
                </div>
                <div>
                  <div className="font-medium">{it.displayName}</div>
                  <div className="text-xs text-muted-foreground flex items-center gap-1">
                    {it.available ? (
                      <>
                        <ShieldCheck className="h-3 w-3 text-green-600" /> OAuth ready
                      </>
                    ) : (
                      <>
                        <ShieldAlert className="h-3 w-3 text-amber-600" /> Not configured
                      </>
                    )}
                  </div>
                </div>
              </div>
              {it.available ? (
                <Button
                  size="sm"
                  disabled={
                    connectIntegration.isPending &&
                    connectIntegration.variables?.provider === it.provider
                  }
                  onClick={() =>
                    handleConnectOAuth(
                      it.provider as "gmail" | "github" | "discord",
                    )
                  }
                >
                  <LinkIcon className="h-3.5 w-3.5 mr-1.5" />
                  Connect
                </Button>
              ) : (
                <Button size="sm" variant="outline" asChild>
                  <a
                    href="https://replit.com/account#connections"
                    target="_blank"
                    rel="noreferrer"
                  >
                    <LinkIcon className="h-3.5 w-3.5 mr-1.5" />
                    Set up OAuth
                  </a>
                </Button>
              )}
            </div>
          ))}
          {!integrations && (
            <>
              <Skeleton className="h-20" />
              <Skeleton className="h-20" />
              <Skeleton className="h-20" />
            </>
          )}
        </CardContent>
      </Card>

      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-48 w-full" />
          ))}
        </div>
      ) : connections?.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center p-12 text-center">
            <Database className="h-12 w-12 text-muted-foreground mb-4" />
            <h3 className="text-xl font-bold">Your vault is empty</h3>
            <p className="text-muted-foreground mt-2 max-w-sm">
              Connect your first platform to start claiming ownership of your data.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {connections?.map((conn) => (
            <Card
              key={conn.id}
              className={`flex flex-col ${conn.status === "paused" ? "opacity-70" : ""}`}
            >
              <CardHeader className="pb-4">
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 rounded bg-secondary flex items-center justify-center uppercase font-bold text-sm">
                      {conn.platform.substring(0, 2)}
                    </div>
                    <div>
                      <CardTitle className="text-lg capitalize">
                        {conn.platform}
                      </CardTitle>
                      <CardDescription>{conn.accountLabel}</CardDescription>
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    <Badge
                      variant={conn.status === "connected" ? "default" : "secondary"}
                      className="capitalize"
                    >
                      {conn.status}
                    </Badge>
                    {conn.provider && (
                      <Badge variant="outline" className="text-[10px] gap-1">
                        <ShieldCheck className="h-2.5 w-2.5" /> OAuth
                      </Badge>
                    )}
                  </div>
                </div>
              </CardHeader>
              <CardContent className="flex-1 space-y-4">
                <div className="bg-muted/50 rounded-md p-4">
                  <div className="text-3xl font-bold">
                    {conn.dataPointsCount.toLocaleString()}
                  </div>
                  <div className="text-sm text-muted-foreground font-medium">
                    data points secured
                  </div>
                </div>
                <div>
                  <div className="flex items-center gap-1.5 text-xs uppercase tracking-wider font-bold text-muted-foreground mb-2">
                    <Layers className="h-3.5 w-3.5" /> Data Categories
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {dataCategoriesFor(conn.platform).map((cat) => (
                      <Badge key={cat} variant="outline" className="font-normal">
                        {cat}
                      </Badge>
                    ))}
                  </div>
                </div>
                <p className="text-xs text-muted-foreground">
                  Connected on {format(new Date(conn.connectedAt), "MMM dd, yyyy")}
                  {conn.lastSyncedAt && (
                    <>
                      {" "}
                      · last synced{" "}
                      {format(new Date(conn.lastSyncedAt), "MMM dd, HH:mm")}
                    </>
                  )}
                </p>
              </CardContent>
              <div className="p-4 border-t flex items-center justify-between gap-2 mt-auto">
                {conn.provider ? (
                  <Button
                    variant="outline"
                    size="sm"
                    className="flex-1"
                    disabled={
                      syncConnection.isPending &&
                      syncConnection.variables?.id === conn.id
                    }
                    onClick={() => handleSync(conn.id)}
                  >
                    <RefreshCw
                      className={`h-4 w-4 mr-2 ${syncConnection.isPending && syncConnection.variables?.id === conn.id ? "animate-spin" : ""}`}
                    />
                    Sync now
                  </Button>
                ) : (
                  <Button
                    variant="outline"
                    size="sm"
                    className="flex-1"
                    onClick={() => handleToggleStatus(conn)}
                  >
                    {conn.status === "paused" ? (
                      <>
                        <PlayCircle className="h-4 w-4 mr-2" /> Resume Sync
                      </>
                    ) : (
                      <>
                        <PauseCircle className="h-4 w-4 mr-2" /> Pause Sync
                      </>
                    )}
                  </Button>
                )}
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                  onClick={() => handleRevoke(conn)}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Manual Entry</DialogTitle>
            <DialogDescription>
              Track a platform that doesn't yet support OAuth. No data will be
              synced — use the OAuth connectors above for live data.
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label>Platform</Label>
              <Select
                value={formData.platform}
                onValueChange={(v) => setFormData({ ...formData, platform: v })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="twitter">X / Twitter</SelectItem>
                  <SelectItem value="instagram">Instagram</SelectItem>
                  <SelectItem value="linkedin">LinkedIn</SelectItem>
                  <SelectItem value="amazon">Amazon</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="grid gap-2">
              <Label>Account Label</Label>
              <Input
                value={formData.accountLabel}
                onChange={(e) =>
                  setFormData({ ...formData, accountLabel: e.target.value })
                }
                placeholder="e.g. @johndoe or personal email"
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setIsDialogOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleCreate} disabled={createConnection.isPending}>
              <LinkIcon className="h-4 w-4 mr-2" />
              Add to Vault
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
