/**
 * FilterPresetBar — Save, recall, and share named filter combinations.
 *
 * Usage:
 *   <FilterPresetBar
 *     page="loans"
 *     currentFilters={loanFilters}
 *     onApply={(filters) => setLoanFilters(filters)}
 *   />
 */
import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Bookmark, ChevronDown, Plus, Trash2, Pencil, Share2, Lock } from "lucide-react";
import { toast } from "sonner";

interface FilterPresetBarProps {
  page: string;
  currentFilters: Record<string, unknown>;
  onApply: (filters: Record<string, unknown>) => void;
}

export function FilterPresetBar({ page, currentFilters, onApply }: FilterPresetBarProps) {
  const utils = trpc.useUtils();
  const [saveDialogOpen, setSaveDialogOpen] = useState(false);
  const [renameDialogOpen, setRenameDialogOpen] = useState(false);
  const [presetName, setPresetName] = useState("");
  const [saveAsShared, setSaveAsShared] = useState(false);
  const [renamingId, setRenamingId] = useState<number | null>(null);
  const [renamingName, setRenamingName] = useState("");

  const { data: presets = [], isLoading } = trpc.filterPresets.list.useQuery({ page });

  const saveMutation = trpc.filterPresets.save.useMutation({
    onSuccess: (res) => {
      utils.filterPresets.list.invalidate({ page });
      setSaveDialogOpen(false);
      setPresetName("");
      setSaveAsShared(false);
      toast.success(res.isShared ? `Preset "${res.name}" saved and shared with your team` : `Filter preset "${res.name}" saved`);
    },
    onError: (err) => toast.error(err.message),
  });

  const renameMutation = trpc.filterPresets.rename.useMutation({
    onSuccess: () => {
      utils.filterPresets.list.invalidate({ page });
      setRenameDialogOpen(false);
      toast.success("Preset renamed");
    },
    onError: (err) => toast.error(err.message),
  });

  const toggleShareMutation = trpc.filterPresets.toggleShare.useMutation({
    onSuccess: (res) => {
      utils.filterPresets.list.invalidate({ page });
      toast.success(res.isShared ? "Preset shared with your team" : "Preset is now private");
    },
    onError: (err) => toast.error(err.message),
  });

  const deleteMutation = trpc.filterPresets.delete.useMutation({
    onSuccess: () => {
      utils.filterPresets.list.invalidate({ page });
      toast.success("Preset deleted");
    },
    onError: (err) => toast.error(err.message),
  });

  const handleSave = () => {
    if (!presetName.trim()) return;
    saveMutation.mutate({ page, name: presetName.trim(), filters: currentFilters, isShared: saveAsShared });
  };

  const handleRename = () => {
    if (!renamingId || !renamingName.trim()) return;
    renameMutation.mutate({ id: renamingId, name: renamingName.trim() });
  };

  const openRename = (id: number, name: string) => {
    setRenamingId(id);
    setRenamingName(name);
    setRenameDialogOpen(true);
  };

  // Separate own presets from shared-by-others
  const ownPresets = presets.filter((p) => p.ownedByMe);
  const sharedByOthers = presets.filter((p) => !p.ownedByMe && p.isShared);

  return (
    <>
      <div className="flex items-center gap-2">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="sm" className="gap-1.5 h-8 text-xs">
              <Bookmark className="h-3.5 w-3.5" />
              Presets
              {presets.length > 0 && (
                <span className="ml-0.5 rounded-full bg-primary/10 text-primary px-1.5 py-0 text-[10px] font-semibold leading-4">
                  {presets.length}
                </span>
              )}
              <ChevronDown className="h-3 w-3 opacity-60" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-64">
            {/* My presets */}
            <DropdownMenuLabel className="text-xs text-muted-foreground">My Presets</DropdownMenuLabel>
            {isLoading && <DropdownMenuItem disabled>Loading…</DropdownMenuItem>}
            {!isLoading && ownPresets.length === 0 && (
              <DropdownMenuItem disabled className="text-xs text-muted-foreground">
                No presets saved yet
              </DropdownMenuItem>
            )}
            {ownPresets.map((preset) => (
              <DropdownMenuItem
                key={preset.id}
                className="flex items-center justify-between group cursor-pointer pr-1"
                onSelect={(e) => {
                  const target = e.target as HTMLElement;
                  if (target.closest("[data-action]")) return;
                  onApply(preset.filters);
                  toast.success(`Applied: ${preset.name}`);
                }}
              >
                <span className="flex items-center gap-1.5 flex-1 truncate">
                  <span className="truncate text-sm">{preset.name}</span>
                  {preset.isShared && (
                    <Badge variant="secondary" className="text-[10px] px-1 py-0 h-4 shrink-0">
                      <Share2 className="h-2.5 w-2.5 mr-0.5" />Shared
                    </Badge>
                  )}
                </span>
                <span className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity ml-1 shrink-0">
                  {/* Share/unshare toggle */}
                  <span
                    data-action="share"
                    className={`p-0.5 rounded cursor-pointer ${preset.isShared ? "text-blue-500 hover:text-blue-700" : "text-muted-foreground hover:text-blue-500"}`}
                    title={preset.isShared ? "Unshare" : "Share with team"}
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleShareMutation.mutate({ id: preset.id, isShared: !preset.isShared });
                    }}
                  >
                    {preset.isShared ? <Share2 className="h-3 w-3" /> : <Lock className="h-3 w-3" />}
                  </span>
                  <span
                    data-action="rename"
                    className="p-0.5 hover:text-primary rounded cursor-pointer"
                    onClick={(e) => {
                      e.stopPropagation();
                      openRename(preset.id, preset.name);
                    }}
                  >
                    <Pencil className="h-3 w-3" />
                  </span>
                  <span
                    data-action="delete"
                    className="p-0.5 hover:text-destructive rounded cursor-pointer"
                    onClick={(e) => {
                      e.stopPropagation();
                      deleteMutation.mutate({ id: preset.id });
                    }}
                  >
                    <Trash2 className="h-3 w-3" />
                  </span>
                </span>
              </DropdownMenuItem>
            ))}

            {/* Shared by teammates */}
            {sharedByOthers.length > 0 && (
              <>
                <DropdownMenuSeparator />
                <DropdownMenuLabel className="text-xs text-muted-foreground">Shared by Team</DropdownMenuLabel>
                {sharedByOthers.map((preset) => (
                  <DropdownMenuItem
                    key={preset.id}
                    className="flex items-center gap-1.5 cursor-pointer"
                    onSelect={() => {
                      onApply(preset.filters);
                      toast.success(`Applied: ${preset.name}`);
                    }}
                  >
                    <Share2 className="h-3.5 w-3.5 text-blue-400 shrink-0" />
                    <span className="truncate text-sm">{preset.name}</span>
                  </DropdownMenuItem>
                ))}
              </>
            )}

            <DropdownMenuSeparator />
            <DropdownMenuItem
              onSelect={() => setSaveDialogOpen(true)}
              className="text-xs font-medium gap-1.5"
            >
              <Plus className="h-3.5 w-3.5" />
              Save current filters as preset
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {/* Save preset dialog */}
      <Dialog open={saveDialogOpen} onOpenChange={setSaveDialogOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Save Filter Preset</DialogTitle>
          </DialogHeader>
          <div className="py-2 space-y-4">
            <Input
              placeholder="e.g. Active Bridge Loans"
              value={presetName}
              onChange={(e) => setPresetName(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleSave()}
              autoFocus
            />
            <div className="flex items-center justify-between rounded-lg border px-3 py-2.5">
              <div className="space-y-0.5">
                <Label htmlFor="share-toggle" className="text-sm font-medium cursor-pointer">
                  Share with team
                </Label>
                <p className="text-xs text-muted-foreground">
                  All officers on your tenant can see and apply this preset
                </p>
              </div>
              <Switch
                id="share-toggle"
                checked={saveAsShared}
                onCheckedChange={setSaveAsShared}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSaveDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleSave}
              disabled={!presetName.trim() || saveMutation.isPending}
            >
              {saveAsShared ? "Save & Share" : "Save Preset"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Rename preset dialog */}
      <Dialog open={renameDialogOpen} onOpenChange={setRenameDialogOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Rename Preset</DialogTitle>
          </DialogHeader>
          <div className="py-2">
            <Input
              placeholder="Preset name"
              value={renamingName}
              onChange={(e) => setRenamingName(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleRename()}
              autoFocus
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRenameDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleRename}
              disabled={!renamingName.trim() || renameMutation.isPending}
            >
              Rename
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
