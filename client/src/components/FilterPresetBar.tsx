/**
 * FilterPresetBar — Save and recall named filter combinations.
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
import { Bookmark, ChevronDown, Plus, Trash2, Pencil } from "lucide-react";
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
  const [renamingId, setRenamingId] = useState<number | null>(null);
  const [renamingName, setRenamingName] = useState("");

  const { data: presets = [], isLoading } = trpc.filterPresets.list.useQuery({ page });

  const saveMutation = trpc.filterPresets.save.useMutation({
    onSuccess: () => {
      utils.filterPresets.list.invalidate({ page });
      setSaveDialogOpen(false);
      setPresetName("");
      toast.success("Filter preset saved");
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

  const deleteMutation = trpc.filterPresets.delete.useMutation({
    onSuccess: () => {
      utils.filterPresets.list.invalidate({ page });
      toast.success("Preset deleted");
    },
    onError: (err) => toast.error(err.message),
  });

  const handleSave = () => {
    if (!presetName.trim()) return;
    saveMutation.mutate({ page, name: presetName.trim(), filters: currentFilters });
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

  return (
    <>
      <div className="flex items-center gap-2">
        {/* Preset dropdown */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="sm" className="gap-1.5 h-8 text-xs">
              <Bookmark className="h-3.5 w-3.5" />
              Presets
              <ChevronDown className="h-3 w-3 opacity-60" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="w-56">
            <DropdownMenuLabel className="text-xs text-muted-foreground">Saved Presets</DropdownMenuLabel>
            {isLoading && (
              <DropdownMenuItem disabled>Loading…</DropdownMenuItem>
            )}
            {!isLoading && presets.length === 0 && (
              <DropdownMenuItem disabled className="text-xs text-muted-foreground">
                No presets saved yet
              </DropdownMenuItem>
            )}
            {presets.map((preset) => (
              <DropdownMenuItem
                key={preset.id}
                className="flex items-center justify-between group cursor-pointer"
                onSelect={(e) => {
                  // Don't apply if clicking action buttons
                  const target = e.target as HTMLElement;
                  if (target.closest("[data-action]")) return;
                  onApply(preset.filters);
                  toast.success(`Applied preset: ${preset.name}`);
                }}
              >
                <span className="flex-1 truncate text-sm">{preset.name}</span>
                <span className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                  <span
                    data-action="rename"
                    className="p-0.5 hover:text-primary rounded"
                    onClick={(e) => {
                      e.stopPropagation();
                      openRename(preset.id, preset.name);
                    }}
                  >
                    <Pencil className="h-3 w-3" />
                  </span>
                  <span
                    data-action="delete"
                    className="p-0.5 hover:text-destructive rounded"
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
          <div className="py-2">
            <Input
              placeholder="e.g. Active Bridge Loans"
              value={presetName}
              onChange={(e) => setPresetName(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleSave()}
              autoFocus
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSaveDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleSave}
              disabled={!presetName.trim() || saveMutation.isPending}
            >
              Save Preset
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
