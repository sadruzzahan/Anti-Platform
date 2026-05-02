import React, { useEffect, useState } from "react";
import { 
  useGetAgentPreferences, 
  getGetAgentPreferencesQueryKey,
  useCreateAgentPreferences,
  useUpdateAgentPreferences,
  useDeleteAgentPreferences,
  AgentPreferencesTone,
  ApiError,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Bot, Plus, X, RotateCcw, Save, Clock, DollarSign } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";

export default function Agent() {
  const queryClient = useQueryClient();
  
  const { data: preferences, isLoading, isError, error } = useGetAgentPreferences({
    query: {
      queryKey: getGetAgentPreferencesQueryKey(),
      retry: false // Don't retry on 404
    }
  });

  const createAgent = useCreateAgentPreferences();
  const updateAgent = useUpdateAgentPreferences();
  const deleteAgent = useDeleteAgentPreferences();

  const [goals, setGoals] = useState<string[]>([]);
  const [values, setValues] = useState<string[]>([]);
  const [filters, setFilters] = useState<string[]>([]);
  const [tone, setTone] = useState<AgentPreferencesTone>("direct");
  const [hourlyRateDollars, setHourlyRateDollars] = useState<number>(150);
  const [minimumEngagementMinutes, setMinimumEngagementMinutes] = useState<number>(15);

  const [newGoal, setNewGoal] = useState("");
  const [newValue, setNewValue] = useState("");
  const [newFilter, setNewFilter] = useState("");

  const isNotInitialized =
    isError && error instanceof ApiError && error.status === 404;

  useEffect(() => {
    if (preferences) {
      setGoals(preferences.goals || []);
      setValues(preferences.values || []);
      setFilters(preferences.filters || []);
      setTone(preferences.tone || "direct");
      setHourlyRateDollars((preferences.hourlyRateCents ?? 0) / 100);
      setMinimumEngagementMinutes(preferences.minimumEngagementMinutes ?? 0);
    }
  }, [preferences]);

  const handleSave = () => {
    const data = {
      goals,
      values,
      filters,
      tone,
      hourlyRateCents: Math.max(0, Math.round(hourlyRateDollars * 100)),
      minimumEngagementMinutes: Math.max(0, Math.round(minimumEngagementMinutes)),
    };
    
    if (isNotInitialized) {
      createAgent.mutate({ data }, {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getGetAgentPreferencesQueryKey() });
          toast.success("Agent preferences initialized.");
        },
        onError: () => toast.error("Failed to initialize agent.")
      });
    } else {
      updateAgent.mutate({ data }, {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getGetAgentPreferencesQueryKey() });
          toast.success("Agent preferences updated.");
        },
        onError: () => toast.error("Failed to update agent.")
      });
    }
  };

  const handleReset = () => {
    if (window.confirm("Are you sure you want to reset all agent preferences? This cannot be undone.")) {
      deleteAgent.mutate(undefined, {
        onSuccess: () => {
          queryClient.invalidateQueries({ queryKey: getGetAgentPreferencesQueryKey() });
          setGoals([]);
          setValues([]);
          setFilters([]);
          setTone("direct");
          setHourlyRateDollars(150);
          setMinimumEngagementMinutes(15);
          toast.success("Agent preferences reset.");
        },
        onError: () => toast.error("Failed to reset agent.")
      });
    }
  };

  const addItem = (setter: React.Dispatch<React.SetStateAction<string[]>>, value: string, resetValue: () => void) => {
    if (value.trim()) {
      setter(prev => [...prev, value.trim()]);
      resetValue();
    }
  };

  const removeItem = (setter: React.Dispatch<React.SetStateAction<string[]>>, index: number) => {
    setter(prev => prev.filter((_, i) => i !== index));
  };

  if (isLoading) {
    return (
      <div className="space-y-8">
        <Skeleton className="h-10 w-48" />
        <Card>
          <CardHeader><Skeleton className="h-6 w-32" /></CardHeader>
          <CardContent><Skeleton className="h-32 w-full" /></CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">AI Agent</h1>
          <p className="text-muted-foreground mt-2">
            Configure how your personal AI represents you, negotiates on your behalf, and filters incoming requests.
          </p>
        </div>
        <div className="flex gap-2">
          {!isNotInitialized && (
            <Button variant="outline" onClick={handleReset} disabled={deleteAgent.isPending}>
              <RotateCcw className="h-4 w-4 mr-2" />
              Reset
            </Button>
          )}
          <Button onClick={handleSave} disabled={createAgent.isPending || updateAgent.isPending}>
            <Save className="h-4 w-4 mr-2" />
            {isNotInitialized ? "Initialize Agent" : "Save Changes"}
          </Button>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Card className="md:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Clock className="h-5 w-5" />
              Time-Value Settings
            </CardTitle>
            <CardDescription>
              Anchor what your time is worth. Your agent uses these to set defaults
              for attention pricing and to refuse engagements that aren't worth it.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-6 sm:grid-cols-2">
            <div className="grid gap-2">
              <Label className="flex items-center gap-1.5">
                <DollarSign className="h-3.5 w-3.5 text-muted-foreground" />
                Hourly rate (USD)
              </Label>
              <div className="relative">
                <span className="absolute left-3 top-2.5 text-muted-foreground">$</span>
                <Input
                  type="number"
                  className="pl-7"
                  min={0}
                  step={1}
                  value={hourlyRateDollars}
                  onChange={(e) =>
                    setHourlyRateDollars(parseFloat(e.target.value) || 0)
                  }
                />
              </div>
              <p className="text-xs text-muted-foreground">
                Used to derive default per-message charges (e.g. $
                {((hourlyRateDollars * minimumEngagementMinutes) / 60).toFixed(2)}{" "}
                per {minimumEngagementMinutes}-min engagement).
              </p>
            </div>
            <div className="grid gap-2">
              <Label className="flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5 text-muted-foreground" />
                Minimum engagement (minutes)
              </Label>
              <Input
                type="number"
                min={0}
                step={1}
                value={minimumEngagementMinutes}
                onChange={(e) =>
                  setMinimumEngagementMinutes(parseInt(e.target.value, 10) || 0)
                }
              />
              <p className="text-xs text-muted-foreground">
                Smaller asks get auto-batched or refused. Set to 0 to allow micro-interactions.
              </p>
            </div>
          </CardContent>
        </Card>

        <Card className="md:col-span-2">
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Bot className="h-5 w-5" />
              Communication Tone
            </CardTitle>
            <CardDescription>How should your AI communicate with platforms and advertisers?</CardDescription>
          </CardHeader>
          <CardContent>
            <Select
              value={tone}
              onValueChange={(val) => setTone(val as AgentPreferencesTone)}
            >
              <SelectTrigger className="w-[200px]">
                <SelectValue placeholder="Select tone" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="direct">Direct & Professional</SelectItem>
                <SelectItem value="friendly">Friendly & Approachable</SelectItem>
                <SelectItem value="formal">Formal & Strict</SelectItem>
                <SelectItem value="playful">Playful & Sarcastic</SelectItem>
              </SelectContent>
            </Select>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Agent Goals</CardTitle>
            <CardDescription>What should your AI optimize for when negotiating data sales?</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex gap-2">
              <Input 
                value={newGoal} 
                onChange={e => setNewGoal(e.target.value)} 
                placeholder="e.g. Maximize revenue" 
                onKeyDown={e => e.key === 'Enter' && addItem(setGoals, newGoal, () => setNewGoal(""))}
              />
              <Button type="button" variant="secondary" onClick={() => addItem(setGoals, newGoal, () => setNewGoal(""))}>
                <Plus className="h-4 w-4" />
              </Button>
            </div>
            <div className="space-y-2">
              {goals.length === 0 ? (
                <p className="text-sm text-muted-foreground italic">No goals defined.</p>
              ) : (
                goals.map((g, i) => (
                  <div key={i} className="flex items-center justify-between bg-muted/50 px-3 py-2 rounded-md text-sm border">
                    <span>{g}</span>
                    <Button variant="ghost" size="icon" className="h-6 w-6 text-muted-foreground hover:text-destructive" onClick={() => removeItem(setGoals, i)}>
                      <X className="h-3 w-3" />
                    </Button>
                  </div>
                ))
              )}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Core Values</CardTitle>
            <CardDescription>Principles your AI must never compromise on.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex gap-2">
              <Input 
                value={newValue} 
                onChange={e => setNewValue(e.target.value)} 
                placeholder="e.g. Never share health data" 
                onKeyDown={e => e.key === 'Enter' && addItem(setValues, newValue, () => setNewValue(""))}
              />
              <Button type="button" variant="secondary" onClick={() => addItem(setValues, newValue, () => setNewValue(""))}>
                <Plus className="h-4 w-4" />
              </Button>
            </div>
            <div className="space-y-2">
              {values.length === 0 ? (
                <p className="text-sm text-muted-foreground italic">No values defined.</p>
              ) : (
                values.map((v, i) => (
                  <div key={i} className="flex items-center justify-between bg-muted/50 px-3 py-2 rounded-md text-sm border">
                    <span>{v}</span>
                    <Button variant="ghost" size="icon" className="h-6 w-6 text-muted-foreground hover:text-destructive" onClick={() => removeItem(setValues, i)}>
                      <X className="h-3 w-3" />
                    </Button>
                  </div>
                ))
              )}
            </div>
          </CardContent>
        </Card>

        <Card className="md:col-span-2">
          <CardHeader>
            <CardTitle>Strict Filters</CardTitle>
            <CardDescription>Topics, domains, or entities to automatically block.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex gap-2 max-w-md">
              <Input 
                value={newFilter} 
                onChange={e => setNewFilter(e.target.value)} 
                placeholder="e.g. Political ads" 
                onKeyDown={e => e.key === 'Enter' && addItem(setFilters, newFilter, () => setNewFilter(""))}
              />
              <Button type="button" variant="secondary" onClick={() => addItem(setFilters, newFilter, () => setNewFilter(""))}>
                <Plus className="h-4 w-4" />
              </Button>
            </div>
            <div className="flex flex-wrap gap-2 mt-4">
              {filters.length === 0 ? (
                <p className="text-sm text-muted-foreground italic">No filters defined.</p>
              ) : (
                filters.map((f, i) => (
                  <div key={i} className="flex items-center gap-1.5 bg-background border px-3 py-1.5 rounded-full text-sm shadow-sm">
                    <span>{f}</span>
                    <button onClick={() => removeItem(setFilters, i)} className="text-muted-foreground hover:text-destructive rounded-full p-0.5">
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}