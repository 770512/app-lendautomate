import { useState } from "react";
import { SuperAdminLayout } from "@/components/SuperAdminLayout";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter
} from "@/components/ui/dialog";
import { toast } from "sonner";
import { Plus, Pencil, Eye, EyeOff, Settings } from "lucide-react";

const categoryColors: Record<string, string> = {
  email: "bg-blue-900/50 text-blue-400 border-blue-700",
  integrations: "bg-violet-900/50 text-violet-400 border-violet-700",
  features: "bg-emerald-900/50 text-emerald-400 border-emerald-700",
  limits: "bg-amber-900/50 text-amber-400 border-amber-700",
  security: "bg-red-900/50 text-red-400 border-red-700",
  general: "bg-slate-800 text-slate-400 border-slate-700",
};

export default function PlatformConfig() {
  
  const utils = trpc.useUtils();
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [showForm, setShowForm] = useState(false);
  const [revealedKeys, setRevealedKeys] = useState<Set<number>>(new Set());
  const [form, setForm] = useState({
    configKey: "", configValue: "", valueType: "string" as "string" | "number" | "boolean" | "json",
    category: "general", label: "", description: "", isSecret: false,
  });
  const [editingId, setEditingId] = useState<number | null>(null);

  const { data: configs, isLoading } = trpc.superAdmin.listConfig.useQuery({
    category: categoryFilter !== "all" ? categoryFilter : undefined,
  });

  const upsertMutation = trpc.superAdmin.upsertConfig.useMutation({
    onSuccess: () => {
      utils.superAdmin.listConfig.invalidate();
      setShowForm(false);
      setEditingId(null);
      setForm({ configKey: "", configValue: "", valueType: "string", category: "general", label: "", description: "", isSecret: false });
      toast.success("Configuration saved");
    },
    onError: (e) => toast.error(e.message),
  });

  const categories = ["all", "general", "email", "integrations", "features", "limits", "security"];

  const groupedConfigs = configs?.reduce((acc, c) => {
    const cat = c.category ?? "general";
    if (!acc[cat]) acc[cat] = [];
    acc[cat].push(c);
    return acc;
  }, {} as Record<string, typeof configs>);

  return (
    <SuperAdminLayout>
      <div className="p-8">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-2xl font-bold text-white">Platform Configuration</h1>
            <p className="text-slate-400 text-sm mt-1">Global settings, feature flags, and integration credentials</p>
          </div>
          <Button onClick={() => { setEditingId(null); setShowForm(true); }} className="bg-violet-600 hover:bg-violet-700">
            <Plus className="w-4 h-4 mr-2" /> Add Config
          </Button>
        </div>

        {/* Category Filter */}
        <div className="flex gap-2 mb-6 flex-wrap">
          {categories.map(cat => (
            <Button
              key={cat}
              size="sm"
              variant={categoryFilter === cat ? "default" : "outline"}
              onClick={() => setCategoryFilter(cat)}
              className={categoryFilter === cat
                ? "bg-violet-600 hover:bg-violet-700 text-white"
                : "border-slate-700 text-slate-400 hover:text-white capitalize"
              }
            >
              {cat}
            </Button>
          ))}
        </div>

        {isLoading ? (
          <div className="text-center py-8 text-slate-400">Loading configuration...</div>
        ) : !configs || configs.length === 0 ? (
          <div className="text-center py-16 text-slate-400">
            <Settings className="w-12 h-12 mx-auto mb-4 opacity-30" />
            <p>No configuration entries yet.</p>
            <Button onClick={() => setShowForm(true)} className="mt-4 bg-violet-600 hover:bg-violet-700">
              Add First Config
            </Button>
          </div>
        ) : (
          <div className="space-y-6">
            {Object.entries(groupedConfigs ?? {}).map(([category, items]) => (
              <Card key={category} className="bg-slate-900 border-slate-800">
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm font-medium text-slate-300 flex items-center gap-2">
                    <Badge className={`text-xs capitalize ${categoryColors[category] ?? categoryColors.general}`}>
                      {category}
                    </Badge>
                    <span className="text-slate-500 text-xs">{items?.length} entries</span>
                  </CardTitle>
                </CardHeader>
                <CardContent className="p-0">
                  <table className="w-full">
                    <thead>
                      <tr className="border-b border-slate-800">
                        <th className="text-left text-xs text-slate-400 font-medium px-5 py-2">Key</th>
                        <th className="text-left text-xs text-slate-400 font-medium px-4 py-2">Label</th>
                        <th className="text-left text-xs text-slate-400 font-medium px-4 py-2">Value</th>
                        <th className="text-left text-xs text-slate-400 font-medium px-4 py-2">Type</th>
                        <th className="text-right text-xs text-slate-400 font-medium px-5 py-2">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {items?.map((config) => (
                        <tr key={config.id} className="border-b border-slate-800/50 hover:bg-slate-800/30">
                          <td className="px-5 py-3">
                            <code className="text-xs text-violet-300 bg-violet-900/20 px-1.5 py-0.5 rounded">
                              {config.configKey}
                            </code>
                          </td>
                          <td className="px-4 py-3">
                            <p className="text-sm text-slate-300">{config.label}</p>
                            {config.description && (
                              <p className="text-xs text-slate-500 mt-0.5">{config.description}</p>
                            )}
                          </td>
                          <td className="px-4 py-3">
                            {config.isSecret ? (
                              <div className="flex items-center gap-2">
                                <span className="text-sm text-slate-300 font-mono">
                                  {revealedKeys.has(config.id) ? config.configValue : "••••••••"}
                                </span>
                                <button
                                  onClick={() => setRevealedKeys(prev => {
                                    const next = new Set(prev);
                                    next.has(config.id) ? next.delete(config.id) : next.add(config.id);
                                    return next;
                                  })}
                                  className="text-slate-500 hover:text-slate-300"
                                >
                                  {revealedKeys.has(config.id) ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                                </button>
                              </div>
                            ) : (
                              <span className="text-sm text-slate-300 font-mono truncate max-w-[200px] block">
                                {config.configValue}
                              </span>
                            )}
                          </td>
                          <td className="px-4 py-3">
                            <Badge variant="outline" className="text-[10px] border-slate-700 text-slate-400">
                              {config.valueType}
                            </Badge>
                          </td>
                          <td className="px-5 py-3 text-right">
                            <Button
                              size="sm"
                              variant="ghost"
                              className="text-slate-400 hover:text-white h-7 px-2"
                              onClick={() => {
                                setEditingId(config.id);
                                setForm({
                                  configKey: config.configKey,
                                  configValue: config.configValue,
                                  valueType: (config.valueType as "string" | "number" | "boolean" | "json") ?? "string",
                                  category: config.category ?? "general",
                                  label: config.label ?? "",
                                  description: config.description ?? "",
                                  isSecret: config.isSecret ?? false,
                                });
                                setShowForm(true);
                              }}
                            >
                              <Pencil className="w-3.5 h-3.5 mr-1" /> Edit
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>

      {/* Add/Edit Config Dialog */}
      <Dialog open={showForm} onOpenChange={(open) => { if (!open) { setShowForm(false); setEditingId(null); } }}>
        <DialogContent className="bg-slate-900 border-slate-700 text-white max-w-lg">
          <DialogHeader>
            <DialogTitle>{editingId ? "Edit Configuration" : "Add Configuration"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-slate-300 text-xs">Config Key</Label>
                <Input
                  value={form.configKey}
                  onChange={e => setForm(f => ({ ...f, configKey: e.target.value }))}
                  placeholder="smtp_host"
                  disabled={!!editingId}
                  className="mt-1 bg-slate-800 border-slate-700 text-white disabled:opacity-60"
                />
              </div>
              <div>
                <Label className="text-slate-300 text-xs">Category</Label>
                <Select value={form.category} onValueChange={v => setForm(f => ({ ...f, category: v }))}>
                  <SelectTrigger className="mt-1 bg-slate-800 border-slate-700 text-white">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-slate-800 border-slate-700">
                    {categories.filter(c => c !== "all").map(c => (
                      <SelectItem key={c} value={c} className="capitalize">{c}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div>
              <Label className="text-slate-300 text-xs">Label</Label>
              <Input value={form.label} onChange={e => setForm(f => ({ ...f, label: e.target.value }))}
                placeholder="SMTP Host" className="mt-1 bg-slate-800 border-slate-700 text-white" />
            </div>
            <div>
              <Label className="text-slate-300 text-xs">Value</Label>
              <Textarea value={form.configValue} onChange={e => setForm(f => ({ ...f, configValue: e.target.value }))}
                placeholder="Enter value..." rows={3}
                className="mt-1 bg-slate-800 border-slate-700 text-white font-mono text-sm resize-none" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <Label className="text-slate-300 text-xs">Value Type</Label>
                <Select value={form.valueType} onValueChange={v => setForm(f => ({ ...f, valueType: v as "string" | "number" | "boolean" | "json" }))}>
                  <SelectTrigger className="mt-1 bg-slate-800 border-slate-700 text-white">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-slate-800 border-slate-700">
                    <SelectItem value="string">String</SelectItem>
                    <SelectItem value="number">Number</SelectItem>
                    <SelectItem value="boolean">Boolean</SelectItem>
                    <SelectItem value="json">JSON</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="flex items-end pb-0.5">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.isSecret}
                    onChange={e => setForm(f => ({ ...f, isSecret: e.target.checked }))}
                    className="w-4 h-4 rounded border-slate-600 bg-slate-800"
                  />
                  <span className="text-sm text-slate-300">Secret / Sensitive</span>
                </label>
              </div>
            </div>
            <div>
              <Label className="text-slate-300 text-xs">Description (optional)</Label>
              <Input value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
                placeholder="Brief description of this config" className="mt-1 bg-slate-800 border-slate-700 text-white" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => { setShowForm(false); setEditingId(null); }} className="text-slate-400">Cancel</Button>
            <Button
              onClick={() => upsertMutation.mutate(form)}
              disabled={!form.configKey || !form.label || !form.configValue || upsertMutation.isPending}
              className="bg-violet-600 hover:bg-violet-700"
            >
              {upsertMutation.isPending ? "Saving..." : "Save Config"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </SuperAdminLayout>
  );
}
