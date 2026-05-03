import React, { useState } from "react";
import { 
  useListAttentionRules, 
  getListAttentionRulesQueryKey,
  useCreateAttentionRule,
  useUpdateAttentionRule,
  useDeleteAttentionRule,
  useRecordAttentionCharge,
  AttentionRule,
  AttentionRuleAction,
  getGetWalletQueryKey,
  getListEarningEventsQueryKey,
  getGetDashboardSummaryQueryKey,
  getGetAttentionEarningsQueryKey,
} from "@workspace/api-client-react";

type RuleAction = AttentionRuleAction;
import { useQueryClient } from "@tanstack/react-query";
import { Eye, Plus, Pencil, Trash2, Shield, DollarSign, Ban } from "lucide-react";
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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";

export default function Attention() {
  const queryClient = useQueryClient();
  const { data: rules, isLoading } = useListAttentionRules({
    query: { queryKey: getListAttentionRulesQueryKey() }
  });

  const createRule = useCreateAttentionRule();
  const updateRule = useUpdateAttentionRule();
  const deleteRule = useDeleteAttentionRule();
  const recordCharge = useRecordAttentionCharge();

  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingRule, setEditingRule] = useState<AttentionRule | null>(null);
  
  const [formData, setFormData] = useState<{
    name: string;
    context: string;
    action: RuleAction;
    priceCents: number;
    active: boolean;
  }>({
    name: "",
    context: "",
    action: AttentionRuleAction.charge,
    priceCents: 100,
    active: true
  });

  const handleOpenDialog = (rule?: AttentionRule) => {
    if (rule) {
      setEditingRule(rule);
      setFormData({
        name: rule.name,
        context: rule.context,
        action: rule.action,
        priceCents: rule.priceCents,
        active: rule.active
      });
    } else {
      setEditingRule(null);
      setFormData({
        name: "",
        context: "",
        action: AttentionRuleAction.charge,
        priceCents: 100,
        active: true
      });
    }
    setIsDialogOpen(true);
  };

  const handleSave = () => {
    if (!formData.name || !formData.context) {
      toast.error("Name and context are required");
      return;
    }

    if (editingRule) {
      updateRule.mutate(
        { id: editingRule.id, data: formData },
        {
          onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: getListAttentionRulesQueryKey() });
            toast.success("Rule updated");
            setIsDialogOpen(false);
          },
          onError: () => toast.error("Failed to update rule")
        }
      );
    } else {
      createRule.mutate(
        { data: formData },
        {
          onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: getListAttentionRulesQueryKey() });
            toast.success("Rule created");
            setIsDialogOpen(false);
          },
          onError: () => toast.error("Failed to create rule")
        }
      );
    }
  };

  const handleToggleActive = (rule: AttentionRule) => {
    updateRule.mutate(
      { id: rule.id, data: { active: !rule.active } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getListAttentionRulesQueryKey() });
          toast.success(rule.active ? "Rule deactivated" : "Rule activated");
        }
      }
    );
  };

  const handleRecordCharge = (rule: AttentionRule) => {
    if (rule.action !== AttentionRuleAction.charge) {
      toast.error('Only "Charge" rules can record paid impressions.');
      return;
    }
    if (!rule.active) {
      toast.error("Activate this rule first.");
      return;
    }
    const advertisers = ["Patagonia", "Stripe", "Linear", "Notion", "Arc Browser"];
    const advertiser = advertisers[Math.floor(Math.random() * advertisers.length)];
    recordCharge.mutate(
      { id: rule.id, data: { advertiserName: advertiser } },
      {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getGetWalletQueryKey() });
          queryClient.invalidateQueries({ queryKey: getListEarningEventsQueryKey({ limit: 25 }) });
          queryClient.invalidateQueries({ queryKey: getGetDashboardSummaryQueryKey() });
          queryClient.invalidateQueries({ queryKey: getGetAttentionEarningsQueryKey({ days: 30 }) });
          toast.success(`${advertiser} paid $${(rule.priceCents / 100).toFixed(2)} for "${rule.name}"`);
        },
        onError: () => toast.error("Could not record charge"),
      },
    );
  };

  const handleDelete = (id: string) => {
    if (window.confirm("Delete this rule?")) {
      deleteRule.mutate(
        { id },
        {
          onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: getListAttentionRulesQueryKey() });
            toast.success("Rule deleted");
          }
        }
      );
    }
  };

  const ActionIcon = ({ action }: { action: string }) => {
    switch (action) {
      case 'block': return <Ban className="h-4 w-4 text-destructive" />;
      case 'charge': return <DollarSign className="h-4 w-4 text-primary" />;
      case 'allow': return <Shield className="h-4 w-4 text-green-500" />;
      default: return <Eye className="h-4 w-4" />;
    }
  };

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Attention Rules</h1>
          <p className="text-muted-foreground mt-2">
            Set the price for your attention. Block noise, charge for access, or allow specific contexts.
          </p>
        </div>
        <Button onClick={() => handleOpenDialog()}>
          <Plus className="h-4 w-4 mr-2" />
          New Rule
        </Button>
      </div>

      {isLoading ? (
        <div className="space-y-4">
          {[1, 2, 3].map(i => <Skeleton key={i} className="h-24 w-full" />)}
        </div>
      ) : rules?.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="flex flex-col items-center justify-center p-12 text-center">
            <Eye className="h-12 w-12 text-muted-foreground mb-4" />
            <h3 className="text-xl font-bold">No rules yet</h3>
            <p className="text-muted-foreground mt-2 max-w-sm">
              Your attention is currently unpriced. Create rules to start monetizing access to your feed and inbox.
            </p>
            <Button onClick={() => handleOpenDialog()} className="mt-6">
              Create First Rule
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4">
          {rules?.map((rule) => (
            <Card key={rule.id} className={!rule.active ? "opacity-60" : ""}>
              <CardContent className="p-6 flex flex-col md:flex-row gap-4 items-start md:items-center justify-between">
                <div className="flex items-start gap-4">
                  <div className="mt-1 h-10 w-10 rounded-full bg-secondary flex items-center justify-center">
                    <ActionIcon action={rule.action} />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-bold text-lg">{rule.name}</h3>
                      <Badge variant="outline" className="capitalize">{rule.action}</Badge>
                    </div>
                    <p className="text-muted-foreground text-sm mt-1 flex items-center gap-2">
                      <span className="font-mono bg-muted px-1.5 py-0.5 rounded text-xs">{rule.context}</span>
                      {rule.action === 'charge' && (
                        <span className="text-primary font-medium">
                          ${(rule.priceCents / 100).toFixed(2)}
                        </span>
                      )}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-4 ml-14 md:ml-0 w-full md:w-auto">
                  <div className="flex items-center gap-2 mr-auto md:mr-4">
                    <Switch 
                      checked={rule.active} 
                      onCheckedChange={() => handleToggleActive(rule)} 
                      disabled={updateRule.isPending}
                    />
                    <span className="text-sm font-medium">{rule.active ? 'Active' : 'Paused'}</span>
                  </div>
                  {rule.action === AttentionRuleAction.charge && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleRecordCharge(rule)}
                      disabled={!rule.active || recordCharge.isPending}
                      title="Simulate an advertiser paying this rule's price"
                    >
                      <DollarSign className="h-4 w-4 mr-1" />
                      Charge
                    </Button>
                  )}
                  <Button variant="ghost" size="icon" onClick={() => handleOpenDialog(rule)}>
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <Button variant="ghost" size="icon" onClick={() => handleDelete(rule.id)} className="text-destructive hover:text-destructive hover:bg-destructive/10">
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingRule ? "Edit Rule" : "Create Attention Rule"}</DialogTitle>
            <DialogDescription>
              Define how your AI agent handles incoming requests for your attention.
            </DialogDescription>
          </DialogHeader>
          
          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label>Rule Name</Label>
              <Input 
                value={formData.name} 
                onChange={e => setFormData({ ...formData, name: e.target.value })}
                placeholder="e.g. Work hours, Recruiters, Unknown senders"
              />
            </div>
            
            <div className="grid gap-2">
              <Label>Context Match</Label>
              <Input 
                value={formData.context} 
                onChange={e => setFormData({ ...formData, context: e.target.value })}
                placeholder="e.g. *recruit*, domain:linkedin, after:18:00"
              />
            </div>

            <div className="grid gap-2">
              <Label>Action</Label>
              <Select 
                value={formData.action} 
                onValueChange={(v) =>
                  setFormData({ ...formData, action: v as RuleAction })
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={AttentionRuleAction.charge}>Charge Money</SelectItem>
                  <SelectItem value={AttentionRuleAction.block}>Block Completely</SelectItem>
                  <SelectItem value={AttentionRuleAction.allow}>Allow Freely</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {formData.action === 'charge' && (
              <div className="grid gap-2">
                <Label>Price (USD)</Label>
                <div className="relative">
                  <span className="absolute left-3 top-2.5 text-muted-foreground">$</span>
                  <Input 
                    type="number" 
                    className="pl-7"
                    min={0.01}
                    step={0.01}
                    value={(formData.priceCents / 100).toString()} 
                    onChange={e => setFormData({ ...formData, priceCents: Math.round(parseFloat(e.target.value) * 100) || 0 })}
                  />
                </div>
              </div>
            )}
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setIsDialogOpen(false)}>Cancel</Button>
            <Button onClick={handleSave} disabled={createRule.isPending || updateRule.isPending}>Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}