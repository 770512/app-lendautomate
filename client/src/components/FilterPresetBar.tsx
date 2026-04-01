/**
 * FilterPresetBar — Save, recall, and share named filter combinations.
 *
 * Sharing modes:
 *   - Private: only the owner sees the preset
 *   - Shared with all: all officers on the tenant can see it
 *   - Shared with specific teams: only members of selected teams see it
 *     (teams are identified by user_roles.scopeId strings, e.g. "lo", "uw")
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
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Bookmark,
  ChevronDown,
  Plus,
  Trash2,
  Pencil,
  Share2,
  Lock,
  Users,
  Globe,
} from "lucide-react";
import { toast } from "sonner";

interface FilterPresetBarProps {
  page: string;
  currentFilters: Record<string, unknown>;
  onApply: (filters: Record<string, unknown>) => void;
}

// Well-known team scopeId values — these match user_roles.scopeId strings
const KNOWN_TEAMS = [
  { id: "lo", label: "Loan Officers" },
  { id: "uw", label: "Underwriters" },
  { id: "processing", label: "Processing" },
  { id: "closing", label: "Closing" },
  { id: "servicing", label: "Servicing" },
];

type ShareScope = "all" | "teams";

export function FilterPresetBar({ page, currentFilters, onApply }: FilterPresetBarProps) {
  const utils = trpc.useUtils();

  // Save dialog
  const [saveDialogOpen, setSaveDialogOpen] = useState(false);
  const [presetName, setPresetName] = useState("");
  const [saveAsShared, setSaveAsShared] = useState(false);
  const [saveShareScope, setSaveShareScope] = useState<ShareScope>("all");
  const [saveTeamIds, setSaveTeamIds] = useState<string[]>([]);

  // Rename dialog
  const [renameDialogOpen, setRenameDialogOpen] = useState(false);
  const [renamingId, setRenamingId] = useState<number | null>(null);
  const [renamingName, setRenamingName] = useState("");

  // Share-scope dialog (for editing an existing preset's share settings)
  const [shareDialogOpen, setShareDialogOpen] = useState(false);
  const [sharingPreset, setSharingPreset] = useState<{
    id: number;
    name: string;
    isShared: boolean;
    sharedWithTeamIds: string[] | null;
  } | null>(null);
  const [shareDialogEnabled, setShareDialogEnabled] = useState(false);
  const [shareDialogScope, setShareDialogScope] = useState<ShareScope>("all");
  const [shareDialogTeamIds, setShareDialogTeamIds] = useState<string[]>([]);

  // Keep a ref to the preset being acted on so the undo callback can reference it
  const [lastToggledPresetId, setLastToggledPresetId] = useState<number | null>(null);

  const { data: presets = [], isLoading } = trpc.filterPresets.list.useQuery({ page });

  const saveMutation = trpc.filterPresets.save.useMutation({
    onSuccess: (res) => {
      utils.filterPresets.list.invalidate({ page });
      setSaveDialogOpen(false);
      setPresetName("");
      setSaveAsShared(false);
      setSaveShareScope("all");
      setSaveTeamIds([]);
      if (res.isShared) {
        const scope =
          res.sharedWithTeamIds?.length
            ? `teams: ${res.sharedWithTeamIds.join(", ")}`
            : "all officers";
        toast.success(`Preset "${res.name}" saved and shared with ${scope}`);
      } else {
        toast.success(`Filter preset "${res.name}" saved`);
      }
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
      setShareDialogOpen(false);

      const scopeLabel = res.isShared
        ? res.sharedWithTeamIds?.length
          ? `teams: ${res.sharedWithTeamIds.join(", ")}`
          : "all officers"
        : null;

      const toastTitle = res.isShared
        ? `Preset shared with ${scopeLabel}`
        : "Preset is now private";
      const toastDesc = res.isShared
        ? "Officers with access can now apply this preset. Click Undo to revert."
        : "This preset is no longer visible to teammates. Click Undo to re-share.";

      const prevId = lastToggledPresetId;
      const prevState = res.prev;

      toast.success(toastTitle, {
        description: toastDesc,
        action: {
          label: "Undo",
          onClick: () => {
            if (prevId === null) return;
            setLastToggledPresetId(prevId);
            toggleShareMutation.mutate({
              id: prevId,
              isShared: prevState.isShared,
              sharedWithTeamIds: prevState.sharedWithTeamIds,
            });
          },
        },
        duration: 5000,
      });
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
    saveMutation.mutate({
      page,
      name: presetName.trim(),
      filters: currentFilters,
      isShared: saveAsShared,
      sharedWithTeamIds:
        saveAsShared && saveShareScope === "teams" ? saveTeamIds : null,
    });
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

  const openShareDialog = (preset: (typeof presets)[0]) => {
    setSharingPreset({
      id: preset.id,
      name: preset.name,
      isShared: preset.isShared,
      sharedWithTeamIds: (preset as any).sharedWithTeamIds ?? null,
    });
    setShareDialogEnabled(preset.isShared);
    const scope = (preset as any).sharedWithTeamIds?.length ? "teams" : "all";
    setShareDialogScope(scope);
    setShareDialogTeamIds((preset as any).sharedWithTeamIds ?? []);
    setShareDialogOpen(true);
  };

  const handleApplyShareDialog = () => {
    if (!sharingPreset) return;
    setLastToggledPresetId(sharingPreset.id);
    toggleShareMutation.mutate({
      id: sharingPreset.id,
      isShared: shareDialogEnabled,
      sharedWithTeamIds:
        shareDialogEnabled && shareDialogScope === "teams"
          ? shareDialogTeamIds
          : null,
    });
  };

  const toggleInList = (
    id: string,
    list: string[],
    setter: (v: string[]) => void
  ) => setter(list.includes(id) ? list.filter((t) => t !== id) : [...list, id]);

  const ownPresets = presets.filter((p) => p.ownedByMe);
  const sharedByOthers = presets.filter((p) => !p.ownedByMe && p.isShared);

  return (
    <TooltipProvider>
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
              <DropdownMenuLabel className="text-xs text-muted-foreground">
                My Presets
              </DropdownMenuLabel>
              {isLoading && (
                <DropdownMenuItem disabled>Loading…</DropdownMenuItem>
              )}
              {!isLoading && ownPresets.length === 0 && (
                <DropdownMenuItem disabled className="text-xs text-muted-foreground">
                  No presets saved yet
                </DropdownMenuItem>
              )}
              {ownPresets.map((preset) => {
                const teamIds = (preset as any).sharedWithTeamIds as string[] | null;
                return (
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
                        <Badge
                          variant="secondary"
                          className="text-[10px] px-1 py-0 h-4 shrink-0"
                        >
                          {teamIds?.length ? (
                            <><Users className="h-2.5 w-2.5 mr-0.5" />{teamIds.join(", ")}</>
                          ) : (
                            <><Globe className="h-2.5 w-2.5 mr-0.5" />All</>
                          )}
                        </Badge>
                      )}
                    </span>
                    <span className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity ml-1 shrink-0">
                      {/* Share toggle with tooltip */}
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <span
                            data-action="share"
                            className={`p-0.5 rounded cursor-pointer ${
                              preset.isShared
                                ? "text-blue-500 hover:text-blue-700"
                                : "text-muted-foreground hover:text-blue-500"
                            }`}
                            onClick={(e) => {
                              e.stopPropagation();
                              openShareDialog(preset);
                            }}
                          >
                            {preset.isShared ? (
                              teamIds?.length ? (
                                <Users className="h-3 w-3" />
                              ) : (
                                <Globe className="h-3 w-3" />
                              )
                            ) : (
                              <Lock className="h-3 w-3" />
                            )}
                          </span>
                        </TooltipTrigger>
                        <TooltipContent side="top" className="text-xs max-w-[200px]">
                          {preset.isShared
                            ? teamIds?.length
                              ? `Shared with: ${teamIds.join(", ")} — click to edit`
                              : "Shared with all officers — click to edit"
                            : "Private — click to share with team"}
                        </TooltipContent>
                      </Tooltip>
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
                );
              })}

              {/* Shared by teammates */}
              {sharedByOthers.length > 0 && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuLabel className="text-xs text-muted-foreground">
                    Shared by Team
                  </DropdownMenuLabel>
                  {sharedByOthers.map((preset) => {
                    const teamIds = (preset as any).sharedWithTeamIds as
                      | string[]
                      | null;
                    return (
                      <DropdownMenuItem
                        key={preset.id}
                        className="flex items-center gap-1.5 cursor-pointer"
                        onSelect={() => {
                          onApply(preset.filters);
                          toast.success(`Applied: ${preset.name}`);
                        }}
                      >
                        {teamIds?.length ? (
                          <Users className="h-3.5 w-3.5 text-blue-400 shrink-0" />
                        ) : (
                          <Globe className="h-3.5 w-3.5 text-blue-400 shrink-0" />
                        )}
                        <span className="truncate text-sm flex-1">{preset.name}</span>
                        {teamIds?.length ? (
                          <Badge
                            variant="secondary"
                            className="ml-auto text-[10px] py-0 px-1 shrink-0"
                          >
                            {teamIds.join(", ")}
                          </Badge>
                        ) : null}
                      </DropdownMenuItem>
                    );
                  })}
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

        {/* ── Save preset dialog ─────────────────────────────────────────── */}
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
                  <Label
                    htmlFor="share-toggle"
                    className="text-sm font-medium cursor-pointer"
                  >
                    Share with team
                  </Label>
                  <p className="text-xs text-muted-foreground">
                    Make this preset visible to colleagues
                  </p>
                </div>
                <Switch
                  id="share-toggle"
                  checked={saveAsShared}
                  onCheckedChange={setSaveAsShared}
                />
              </div>
              {saveAsShared && (
                <div className="space-y-2">
                  <Label className="text-xs font-medium">Share with</Label>
                  <div className="flex gap-4">
                    <label className="flex items-center gap-1.5 cursor-pointer text-sm">
                      <input
                        type="radio"
                        name="saveShareScope"
                        value="all"
                        checked={saveShareScope === "all"}
                        onChange={() => setSaveShareScope("all")}
                        className="accent-primary"
                      />
                      <Globe className="h-3.5 w-3.5 text-muted-foreground" />
                      All officers
                    </label>
                    <label className="flex items-center gap-1.5 cursor-pointer text-sm">
                      <input
                        type="radio"
                        name="saveShareScope"
                        value="teams"
                        checked={saveShareScope === "teams"}
                        onChange={() => setSaveShareScope("teams")}
                        className="accent-primary"
                      />
                      <Users className="h-3.5 w-3.5 text-muted-foreground" />
                      Specific teams
                    </label>
                  </div>
                  {saveShareScope === "teams" && (
                    <div className="rounded-md border p-2 space-y-1.5">
                      {KNOWN_TEAMS.map((team) => (
                        <label
                          key={team.id}
                          className="flex items-center gap-2 cursor-pointer text-sm"
                        >
                          <Checkbox
                            checked={saveTeamIds.includes(team.id)}
                            onCheckedChange={() =>
                              toggleInList(team.id, saveTeamIds, setSaveTeamIds)
                            }
                          />
                          {team.label}
                        </label>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => setSaveDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button
                onClick={handleSave}
                disabled={
                  !presetName.trim() ||
                  saveMutation.isPending ||
                  (saveAsShared &&
                    saveShareScope === "teams" &&
                    saveTeamIds.length === 0)
                }
              >
                {saveAsShared ? "Save & Share" : "Save Preset"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* ── Rename preset dialog ───────────────────────────────────────── */}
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
              <Button
                variant="outline"
                onClick={() => setRenameDialogOpen(false)}
              >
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

        {/* ── Share-scope dialog ─────────────────────────────────────────── */}
        <Dialog open={shareDialogOpen} onOpenChange={setShareDialogOpen}>
          <DialogContent className="sm:max-w-sm">
            <DialogHeader>
              <DialogTitle>
                {sharingPreset?.isShared ? "Update Sharing" : "Share Preset"}
              </DialogTitle>
            </DialogHeader>
            <div className="py-2 space-y-4">
              <p className="text-sm text-muted-foreground">
                <span className="font-medium text-foreground">
                  "{sharingPreset?.name}"
                </span>{" "}
                — choose who can see and apply this preset.
              </p>
              <div className="flex items-center justify-between rounded-lg border px-3 py-2.5">
                <div className="space-y-0.5">
                  <Label
                    htmlFor="share-dialog-toggle"
                    className="text-sm font-medium cursor-pointer"
                  >
                    {shareDialogEnabled ? "Currently shared" : "Share with team"}
                  </Label>
                  <p className="text-xs text-muted-foreground">
                    {shareDialogEnabled
                      ? "Turn off to make private"
                      : "Make visible to colleagues"}
                  </p>
                </div>
                <Switch
                  id="share-dialog-toggle"
                  checked={shareDialogEnabled}
                  onCheckedChange={setShareDialogEnabled}
                />
              </div>
              {shareDialogEnabled && (
                <div className="space-y-2">
                  <Label className="text-xs font-medium">Share with</Label>
                  <div className="flex gap-4">
                    <label className="flex items-center gap-1.5 cursor-pointer text-sm">
                      <input
                        type="radio"
                        name="shareDialogScope"
                        value="all"
                        checked={shareDialogScope === "all"}
                        onChange={() => setShareDialogScope("all")}
                        className="accent-primary"
                      />
                      <Globe className="h-3.5 w-3.5 text-muted-foreground" />
                      All officers
                    </label>
                    <label className="flex items-center gap-1.5 cursor-pointer text-sm">
                      <input
                        type="radio"
                        name="shareDialogScope"
                        value="teams"
                        checked={shareDialogScope === "teams"}
                        onChange={() => setShareDialogScope("teams")}
                        className="accent-primary"
                      />
                      <Users className="h-3.5 w-3.5 text-muted-foreground" />
                      Specific teams
                    </label>
                  </div>
                  {shareDialogScope === "teams" && (
                    <div className="rounded-md border p-2 space-y-1.5">
                      {KNOWN_TEAMS.map((team) => (
                        <label
                          key={team.id}
                          className="flex items-center gap-2 cursor-pointer text-sm"
                        >
                          <Checkbox
                            checked={shareDialogTeamIds.includes(team.id)}
                            onCheckedChange={() =>
                              toggleInList(
                                team.id,
                                shareDialogTeamIds,
                                setShareDialogTeamIds
                              )
                            }
                          />
                          {team.label}
                        </label>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
            <DialogFooter>
              <Button
                variant="outline"
                onClick={() => setShareDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button
                onClick={handleApplyShareDialog}
                disabled={
                  toggleShareMutation.isPending ||
                  (shareDialogEnabled &&
                    shareDialogScope === "teams" &&
                    shareDialogTeamIds.length === 0)
                }
              >
                {shareDialogEnabled ? "Apply Sharing" : "Make Private"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </>
    </TooltipProvider>
  );
}
