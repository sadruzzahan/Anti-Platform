import React, { useState } from "react";
import { 
  useListMarketplaceListings, 
  getListMarketplaceListingsQueryKey,
  useCreateMarketplaceListing,
  useUpdateMarketplaceListing,
  useDeleteMarketplaceListing,
  useRecordMarketplaceSale,
  MarketplaceListing,
  getGetWalletQueryKey,
  getListEarningEventsQueryKey,
  getGetDashboardSummaryQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Store, Plus, Pencil, Trash2, Tag, FileText, TrendingUp, DollarSign } from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip as RechartsTooltip,
  CartesianGrid,
} from "recharts";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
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
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { format } from "date-fns";

export default function Marketplace() {
  const queryClient = useQueryClient();
  const { data: listings, isLoading } = useListMarketplaceListings({
    query: { queryKey: getListMarketplaceListingsQueryKey() }
  });

  const createListing = useCreateMarketplaceListing();
  const updateListing = useUpdateMarketplaceListing();
  const deleteListing = useDeleteMarketplaceListing();
  const recordSale = useRecordMarketplaceSale();

  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingListing, setEditingListing] = useState<MarketplaceListing | null>(null);
  
  const [formData, setFormData] = useState({
    category: "",
    terms: "",
    priceCents: 5000,
    active: true
  });

  const handleOpenDialog = (listing?: MarketplaceListing) => {
    if (listing) {
      setEditingListing(listing);
      setFormData({
        category: listing.category,
        terms: listing.terms,
        priceCents: listing.priceCents,
        active: listing.active
      });
    } else {
      setEditingListing(null);
      setFormData({
        category: "",
        terms: "",
        priceCents: 5000,
        active: true
      });
    }
    setIsDialogOpen(true);
  };

  const handleSave = () => {
    if (!formData.category || !formData.terms) {
      toast.error("Category and terms are required");
      return;
    }

    if (editingListing) {
      updateListing.mutate(
        { id: editingListing.id, data: formData },
        {
          onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: getListMarketplaceListingsQueryKey() });
            toast.success("Listing updated");
            setIsDialogOpen(false);
          },
          onError: () => toast.error("Failed to update listing")
        }
      );
    } else {
      createListing.mutate(
        { data: formData },
        {
          onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: getListMarketplaceListingsQueryKey() });
            toast.success("Listing published");
            setIsDialogOpen(false);
          },
          onError: () => toast.error("Failed to create listing")
        }
      );
    }
  };

  const handleToggleActive = (listing: MarketplaceListing) => {
    updateListing.mutate(
      { id: listing.id, data: { active: !listing.active } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListMarketplaceListingsQueryKey() });
          toast.success(listing.active ? "Listing hidden" : "Listing live");
        }
      }
    );
  };

  const handleRecordSale = (listing: MarketplaceListing) => {
    if (!listing.active) {
      toast.error("Make this listing live before recording a sale.");
      return;
    }
    const buyers = ["Acme Research", "Polaris Insights", "Northwind Analytics", "Civic Lab"];
    const buyer = buyers[Math.floor(Math.random() * buyers.length)];
    recordSale.mutate(
      { id: listing.id, data: { buyerName: buyer } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListMarketplaceListingsQueryKey() });
          queryClient.invalidateQueries({ queryKey: getGetWalletQueryKey() });
          queryClient.invalidateQueries({ queryKey: getListEarningEventsQueryKey({ limit: 25 }) });
          queryClient.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey() });
          toast.success(`${buyer} bought "${listing.category}" for $${(listing.priceCents / 100).toFixed(2)}`);
        },
        onError: () => toast.error("Could not record sale"),
      },
    );
  };

  const handleDelete = (id: string) => {
    if (window.confirm("Remove this listing from the marketplace?")) {
      deleteListing.mutate(
        { id },
        {
          onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: getListMarketplaceListingsQueryKey() });
            toast.success("Listing removed");
          }
        }
      );
    }
  };

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Data Marketplace</h1>
          <p className="text-muted-foreground mt-2">
            Sell access to subsets of your vault data on your own terms.
          </p>
        </div>
        <Button onClick={() => handleOpenDialog()}>
          <Plus className="h-4 w-4 mr-2" />
          Create Listing
        </Button>
      </div>

      {isLoading ? null : listings && listings.length > 0 ? (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <TrendingUp className="h-5 w-5 text-primary" />
              Earnings History
            </CardTitle>
            <CardDescription>
              Lifetime revenue per listing — total{" "}
              <span className="font-semibold text-foreground">
                ${(listings.reduce((s, l) => s + l.revenueCents, 0) / 100).toFixed(2)}
              </span>{" "}
              across {listings.reduce((s, l) => s + l.dataSoldCount, 0).toLocaleString()} sales.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={listings.map((l) => ({
                    name:
                      l.category.length > 22
                        ? l.category.slice(0, 22) + "…"
                        : l.category,
                    revenue: Number((l.revenueCents / 100).toFixed(2)),
                    sales: l.dataSoldCount,
                  }))}
                  margin={{ top: 8, right: 16, left: 0, bottom: 24 }}
                >
                  <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
                  <XAxis
                    dataKey="name"
                    tick={{ fontSize: 11 }}
                    interval={0}
                    angle={-15}
                    textAnchor="end"
                    height={60}
                  />
                  <YAxis
                    tick={{ fontSize: 11 }}
                    tickFormatter={(v) => `$${v}`}
                  />
                  <RechartsTooltip
                    cursor={{ fill: "hsl(var(--muted))", opacity: 0.4 }}
                    formatter={(v: number, key) =>
                      key === "revenue" ? [`$${v.toFixed(2)}`, "Revenue"] : [v, "Sales"]
                    }
                  />
                  <Bar
                    dataKey="revenue"
                    fill="hsl(var(--primary))"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      ) : null}

      {isLoading ? (
        <div className="space-y-4">
          {[1, 2].map(i => <Skeleton key={i} className="h-32 w-full" />)}
        </div>
      ) : listings?.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center p-12 text-center">
            <Store className="h-12 w-12 text-muted-foreground mb-4" />
            <h3 className="text-xl font-bold">No active listings</h3>
            <p className="text-muted-foreground mt-2 max-w-sm">
              You haven't listed any of your data for sale. Create a listing to let buyers bid on your terms.
            </p>
            <Button onClick={() => handleOpenDialog()} className="mt-6">
              Create Listing
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4">
          {listings?.map((listing) => (
            <Card key={listing.id} className={!listing.active ? "opacity-60" : ""}>
              <CardContent className="p-6 flex flex-col md:flex-row gap-6">
                <div className="flex-1 space-y-4">
                  <div className="flex items-center gap-2">
                    <Tag className="h-5 w-5 text-primary" />
                    <h3 className="font-bold text-xl">{listing.category}</h3>
                    <Badge variant={listing.active ? "default" : "secondary"}>
                      {listing.active ? "Live" : "Hidden"}
                    </Badge>
                  </div>
                  
                  <div className="bg-muted/50 p-3 rounded-md text-sm border">
                    <div className="flex items-center gap-2 text-muted-foreground mb-1 font-medium">
                      <FileText className="h-4 w-4" /> Usage Terms
                    </div>
                    <p>{listing.terms}</p>
                  </div>
                  
                  <p className="text-xs text-muted-foreground">
                    Listed {format(new Date(listing.createdAt), 'MMM dd, yyyy')}
                  </p>
                </div>

                <div className="flex flex-row md:flex-col items-center justify-between md:justify-start gap-4 md:w-48 border-t md:border-t-0 md:border-l pt-4 md:pt-0 md:pl-6">
                  <div className="text-center md:text-right w-full">
                    <div className="text-xs text-muted-foreground uppercase tracking-wider font-bold mb-1">Asking Price</div>
                    <div className="text-3xl font-bold text-primary">${(listing.priceCents / 100).toFixed(2)}</div>
                  </div>
                  
                  <div className="flex items-center gap-2 w-full justify-end">
                    <div className="flex items-center gap-2 mr-auto">
                      <Switch 
                        checked={listing.active} 
                        onCheckedChange={() => handleToggleActive(listing)} 
                      />
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleRecordSale(listing)}
                      disabled={!listing.active || recordSale.isPending}
                      title="Simulate a sale of this listing"
                    >
                      <DollarSign className="h-4 w-4 mr-1" />
                      Sell
                    </Button>
                    <Button variant="ghost" size="icon" onClick={() => handleOpenDialog(listing)}>
                      <Pencil className="h-4 w-4" />
                    </Button>
                    <Button variant="ghost" size="icon" onClick={() => handleDelete(listing.id)} className="text-destructive hover:bg-destructive/10 hover:text-destructive">
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{editingListing ? "Edit Listing" : "Create Data Listing"}</DialogTitle>
            <DialogDescription>
              Package a subset of your vault data and set your price and terms.
            </DialogDescription>
          </DialogHeader>
          
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label>Data Category</Label>
              <Input 
                value={formData.category} 
                onChange={e => setFormData({ ...formData, category: e.target.value })}
                placeholder="e.g. Anonymized Browsing History (30d)"
              />
            </div>
            
            <div className="grid gap-2">
              <Label>Strict Usage Terms</Label>
              <Textarea 
                value={formData.terms} 
                onChange={e => setFormData({ ...formData, terms: e.target.value })}
                placeholder="e.g. Research purposes only. No reselling. No de-anonymization attempts. Expires after 90 days."
                className="min-h-[100px]"
              />
            </div>

            <div className="grid gap-2">
              <Label>Asking Price (USD)</Label>
              <div className="relative">
                <span className="absolute left-3 top-2.5 text-muted-foreground">$</span>
                <Input 
                  type="number" 
                  className="pl-7"
                  min={1}
                  step={1}
                  value={(formData.priceCents / 100).toString()} 
                  onChange={e => setFormData({ ...formData, priceCents: Math.round(parseFloat(e.target.value) * 100) || 0 })}
                />
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setIsDialogOpen(false)}>Cancel</Button>
            <Button onClick={handleSave} disabled={createListing.isPending || updateListing.isPending}>
              {editingListing ? "Save Changes" : "Publish Listing"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}