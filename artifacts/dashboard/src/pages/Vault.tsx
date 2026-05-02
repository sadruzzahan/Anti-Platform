import React, { useState } from "react";
import { 
  useListVaultConnections, 
  getListVaultConnectionsQueryKey,
  useCreateVaultConnection,
  useUpdateVaultConnection,
  useDeleteVaultConnection,
  VaultConnection
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Database, Plus, Trash2, PauseCircle, PlayCircle, Link as LinkIcon, Layers } from "lucide-react";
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
  google: ["Search history", "Location", "YouTube watch", "Gmail metadata", "Calendar"],
  amazon: ["Orders", "Reviews", "Wishlist", "Browsing", "Returns"],
  spotify: ["Listening", "Playlists", "Saved tracks", "Top artists", "Podcasts"],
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
    query: { queryKey: getListVaultConnectionsQueryKey() }
  });

  const createConnection = useCreateVaultConnection();
  const updateConnection = useUpdateVaultConnection();
  const deleteConnection = useDeleteVaultConnection();

  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [formData, setFormData] = useState({
    platform: "twitter",
    accountLabel: "",
  });

  const handleCreate = () => {
    if (!formData.accountLabel) {
      toast.error("Account label is required");
      return;
    }

    createConnection.mutate(
      { data: { ...formData, status: "connected" } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListVaultConnectionsQueryKey() });
          toast.success("Connection added to vault");
          setIsDialogOpen(false);
          setFormData({ platform: "twitter", accountLabel: "" });
        },
        onError: () => toast.error("Failed to create connection")
      }
    );
  };

  const handleToggleStatus = (conn: VaultConnection) => {
    const newStatus = conn.status === "paused" ? "connected" : "paused";
    updateConnection.mutate(
      { id: conn.id, data: { status: newStatus } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListVaultConnectionsQueryKey() });
          toast.success(`Connection ${newStatus}`);
        }
      }
    );
  };

  const handleRevoke = (id: string) => {
    if (window.confirm("Are you sure you want to revoke this connection and delete all synced data?")) {
      deleteConnection.mutate(
        { id },
        {
          onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: getListVaultConnectionsQueryKey() });
            toast.success("Connection revoked and data deleted");
          }
        }
      );
    }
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
        <Button onClick={() => setIsDialogOpen(true)}>
          <Plus className="h-4 w-4 mr-2" />
          Add Connection
        </Button>
      </div>

      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map(i => <Skeleton key={i} className="h-48 w-full" />)}
        </div>
      ) : connections?.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center p-12 text-center">
            <Database className="h-12 w-12 text-muted-foreground mb-4" />
            <h3 className="text-xl font-bold">Your vault is empty</h3>
            <p className="text-muted-foreground mt-2 max-w-sm">
              Connect your first platform to start claiming ownership of your data.
            </p>
            <Button onClick={() => setIsDialogOpen(true)} className="mt-6">
              Connect Platform
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {connections?.map((conn) => (
            <Card key={conn.id} className={`flex flex-col ${conn.status === 'paused' ? 'opacity-70' : ''}`}>
              <CardHeader className="pb-4">
                <div className="flex items-start justify-between">
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 rounded bg-secondary flex items-center justify-center uppercase font-bold text-sm">
                      {conn.platform.substring(0, 2)}
                    </div>
                    <div>
                      <CardTitle className="text-lg capitalize">{conn.platform}</CardTitle>
                      <CardDescription>{conn.accountLabel}</CardDescription>
                    </div>
                  </div>
                  <Badge variant={conn.status === 'connected' ? 'default' : 'secondary'} className="capitalize">
                    {conn.status}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="flex-1 space-y-4">
                <div className="bg-muted/50 rounded-md p-4">
                  <div className="text-3xl font-bold">{conn.dataPointsCount.toLocaleString()}</div>
                  <div className="text-sm text-muted-foreground font-medium">data points secured</div>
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
                  Connected on {format(new Date(conn.connectedAt), 'MMM dd, yyyy')}
                </p>
              </CardContent>
              <div className="p-4 border-t flex items-center justify-between gap-2 mt-auto">
                <Button 
                  variant="outline" 
                  size="sm" 
                  className="flex-1"
                  onClick={() => handleToggleStatus(conn)}
                >
                  {conn.status === 'paused' ? (
                    <><PlayCircle className="h-4 w-4 mr-2" /> Resume Sync</>
                  ) : (
                    <><PauseCircle className="h-4 w-4 mr-2" /> Pause Sync</>
                  )}
                </Button>
                <Button 
                  variant="ghost" 
                  size="sm"
                  className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                  onClick={() => handleRevoke(conn.id)}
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
            <DialogTitle>Connect Platform</DialogTitle>
            <DialogDescription>
              Extract your data into your personal vault. This runs entirely in the background.
            </DialogDescription>
          </DialogHeader>
          
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label>Platform</Label>
              <Select 
                value={formData.platform} 
                onValueChange={v => setFormData({ ...formData, platform: v })}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="twitter">X / Twitter</SelectItem>
                  <SelectItem value="instagram">Instagram</SelectItem>
                  <SelectItem value="linkedin">LinkedIn</SelectItem>
                  <SelectItem value="google">Google</SelectItem>
                  <SelectItem value="amazon">Amazon</SelectItem>
                  <SelectItem value="spotify">Spotify</SelectItem>
                </SelectContent>
              </Select>
            </div>
            
            <div className="grid gap-2">
              <Label>Account Label</Label>
              <Input 
                value={formData.accountLabel} 
                onChange={e => setFormData({ ...formData, accountLabel: e.target.value })}
                placeholder="e.g. @johndoe or personal email"
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setIsDialogOpen(false)}>Cancel</Button>
            <Button onClick={handleCreate} disabled={createConnection.isPending}>
              <LinkIcon className="h-4 w-4 mr-2" />
              Connect Securely
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}