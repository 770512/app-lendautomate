import { useState, useRef, useCallback } from "react";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { Tag, Pencil, Trash2, AlertTriangle, Upload, CheckCircle2, XCircle, GitMerge, Download } from "lucide-react";

type CsvRow = { oldTag: string; newTag: string; valid: boolean; error?: string };
type BulkResult = { oldTag: string; newTag: string; updated: number; skipped: boolean };

export default function CopilotTagManager() {
  const utils = trpc.useUtils();

  const { data: tags, isLoading } = trpc.copilot.getAllTags.useQuery();

  // Rename dialog state
  const [renameOpen, setRenameOpen] = useState(false);
  const [renameOld, setRenameOld] = useState("");
  const [renameNew, setRenameNew] = useState("");

  // Delete confirm state
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteTag, setDeleteTagState] = useState("");

  // CSV import state
  const [csvOpen, setCsvOpen] = useState(false);
  const [csvRows, setCsvRows] = useState<CsvRow[]>([]);
  const [bulkResults, setBulkResults] = useState<BulkResult[] | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const renameMut = trpc.copilot.renameTag.useMutation({
    onSuccess: (res) => {
      toast.success("Tag renamed", { description: `Updated ${res.updated} conversation(s).` });
      utils.copilot.getAllTags.invalidate();
      setRenameOpen(false);
      setRenameNew("");
    },
    onError: (e) => toast.error("Error", { description: e.message }),
  });

  const deleteMut = trpc.copilot.deleteTag.useMutation({
    onSuccess: (res) => {
      toast.success("Tag deleted", { description: `Removed from ${res.updated} conversation(s).` });
      utils.copilot.getAllTags.invalidate();
      setDeleteOpen(false);
    },
    onError: (e) => toast.error("Error", { description: e.message }),
  });

  // Merge dialog state
  const [mergeOpen, setMergeOpen] = useState(false);
  const [mergeSource, setMergeSource] = useState("");
  const [mergeTarget, setMergeTarget] = useState("");

  const mergeMut = trpc.copilot.mergeTag.useMutation({
    onSuccess: (res) => {
      toast.success("Tag merged", {
        description: `"${res.sourceTag}" → "${res.targetTag}" across ${res.totalUpdated} conversation(s).`,
      });
      utils.copilot.getAllTags.invalidate();
      setMergeOpen(false);
      setMergeTarget("");
    },
    onError: (e) => toast.error("Merge failed", { description: e.message }),
  });

  const openMerge = (tag: string) => {
    setMergeSource(tag);
    setMergeTarget("");
    setMergeOpen(true);
  };

  // Export tags as CSV
  const handleExportCsv = () => {
    if (!tags || tags.length === 0) return;
    const lines = ["tag,count", ...tags.map(({ tag, count }) => `"${tag}",${count}`)];
    const blob = new Blob([lines.join("\n")], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `copilot-tags-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const bulkRenameMut = trpc.copilot.bulkRenameTags.useMutation({
    onSuccess: (res) => {
      setBulkResults(res.results);
      utils.copilot.getAllTags.invalidate();
      toast.success("Bulk rename complete", {
        description: `${res.totalUpdated} conversation(s) updated across ${res.results.filter((r) => !r.skipped).length} tag(s).`,
      });
    },
    onError: (e) => toast.error("Bulk rename failed", { description: e.message }),
  });

  const openRename = (tag: string) => {
    setRenameOld(tag);
    setRenameNew(tag);
    setRenameOpen(true);
  };

  const openDelete = (tag: string) => {
    setDeleteTagState(tag);
    setDeleteOpen(true);
  };

  const parseCsv = useCallback((text: string): CsvRow[] => {
    const lines = text.split(/\r?\n/).filter((l) => l.trim());
    return lines.map((line, i) => {
      const parts = line.split(",").map((p) => p.trim().replace(/^"|"$/g, ""));
      if (parts.length < 2) {
        return { oldTag: line, newTag: "", valid: false, error: `Row ${i + 1}: expected 2 columns` };
      }
      const [oldTag, newTag] = parts;
      if (!oldTag) return { oldTag, newTag, valid: false, error: `Row ${i + 1}: old_tag is empty` };
      if (!newTag) return { oldTag, newTag, valid: false, error: `Row ${i + 1}: new_tag is empty` };
      if (oldTag.length > 50) return { oldTag, newTag, valid: false, error: `Row ${i + 1}: old_tag too long` };
      if (newTag.length > 50) return { oldTag, newTag, valid: false, error: `Row ${i + 1}: new_tag too long` };
      return { oldTag, newTag, valid: true };
    });
  }, []);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const text = ev.target?.result as string;
      // Skip header row if it starts with "old_tag" or "old"
      const lines = text.split(/\r?\n/);
      const firstLine = lines[0]?.toLowerCase() ?? "";
      const body = (firstLine.startsWith("old") ? lines.slice(1) : lines).join("\n");
      setCsvRows(parseCsv(body));
      setBulkResults(null);
    };
    reader.readAsText(file);
    // Reset input so same file can be re-uploaded
    e.target.value = "";
  };

  const validRows = csvRows.filter((r) => r.valid && r.oldTag !== r.newTag);
  const invalidRows = csvRows.filter((r) => !r.valid);

  const handleBulkRename = () => {
    if (validRows.length === 0) return;
    bulkRenameMut.mutate({
      renames: validRows.map(({ oldTag, newTag }) => ({ oldTag, newTag })),
    });
  };

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Copilot Tag Manager</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Rename or delete tags used across all Copilot conversations. Changes apply immediately.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={handleExportCsv}
            disabled={!tags || tags.length === 0}
            className="flex items-center gap-2"
          >
            <Download className="h-4 w-4" />
            Export CSV
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => { setCsvOpen(true); setCsvRows([]); setBulkResults(null); }}
            className="flex items-center gap-2"
          >
            <Upload className="h-4 w-4" />
            Import CSV Renames
          </Button>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Tag className="h-5 w-5 text-violet-500" />
            All Tags
          </CardTitle>
          <CardDescription>
            {isLoading ? "Loading…" : `${tags?.length ?? 0} distinct tag${tags?.length !== 1 ? "s" : ""} in use`}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-2">
              {[...Array(6)].map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}
            </div>
          ) : !tags || tags.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <Tag className="h-10 w-10 text-muted-foreground/30 mb-3" />
              <p className="text-muted-foreground font-medium">No tags found</p>
              <p className="text-xs text-muted-foreground mt-1">Tags are added when loan officers save Copilot conversations.</p>
            </div>
          ) : (
            <div className="divide-y divide-border">
              {tags.map(({ tag, count }) => (
                <div key={tag} className="flex items-center justify-between py-3">
                  <div className="flex items-center gap-3">
                    <Badge variant="secondary" className="font-mono text-xs">
                      {tag}
                    </Badge>
                    <span className="text-xs text-muted-foreground">{count} conversation{count !== 1 ? "s" : ""}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => openRename(tag)}
                      className="h-8 px-2 text-muted-foreground hover:text-foreground"
                    >
                      <Pencil className="h-3.5 w-3.5 mr-1" /> Rename
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => openMerge(tag)}
                      className="h-8 px-2 text-violet-600 hover:text-violet-700 hover:bg-violet-50"
                    >
                      <GitMerge className="h-3.5 w-3.5 mr-1" /> Merge into…
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => openDelete(tag)}
                      className="h-8 px-2 text-red-500 hover:text-red-600 hover:bg-red-50"
                    >
                      <Trash2 className="h-3.5 w-3.5 mr-1" /> Delete
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Rename Dialog */}
      <Dialog open={renameOpen} onOpenChange={setRenameOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Rename Tag</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">Current tag</label>
              <Input value={renameOld} disabled className="font-mono" />
            </div>
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">New tag name</label>
              <Input
                value={renameNew}
                onChange={(e) => setRenameNew(e.target.value)}
                placeholder="e.g. workout-plan"
                maxLength={50}
                className="font-mono"
                onKeyDown={(e) => {
                  if (e.key === "Enter" && renameNew.trim() && renameNew !== renameOld) {
                    renameMut.mutate({ oldTag: renameOld, newTag: renameNew.trim() });
                  }
                }}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRenameOpen(false)}>Cancel</Button>
            <Button
              onClick={() => renameMut.mutate({ oldTag: renameOld, newTag: renameNew.trim() })}
              disabled={!renameNew.trim() || renameNew === renameOld || renameMut.isPending}
            >
              {renameMut.isPending ? "Renaming…" : "Rename"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirm Dialog */}
      <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-red-600">
              <AlertTriangle className="h-5 w-5" /> Delete Tag
            </DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground py-2">
            This will permanently remove the tag{" "}
            <span className="font-mono font-semibold text-foreground">{deleteTag}</span>{" "}
            from all Copilot conversations. This action cannot be undone.
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteOpen(false)}>Cancel</Button>
            <Button
              variant="destructive"
              onClick={() => deleteMut.mutate({ tag: deleteTag })}
              disabled={deleteMut.isPending}
            >
              {deleteMut.isPending ? "Deleting…" : "Delete Tag"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Merge Dialog */}
      <Dialog open={mergeOpen} onOpenChange={setMergeOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <GitMerge className="h-5 w-5 text-violet-500" /> Merge Tag
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <p className="text-sm text-muted-foreground">
              All conversations tagged{" "}
              <span className="font-mono font-semibold text-foreground">{mergeSource}</span>{" "}
              will be re-tagged with the target tag. The source tag will be removed entirely.
            </p>
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">Source tag (will be removed)</label>
              <Input value={mergeSource} disabled className="font-mono" />
            </div>
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">Target tag (merge into)</label>
              <Input
                value={mergeTarget}
                onChange={(e) => setMergeTarget(e.target.value)}
                placeholder="e.g. workout-plan"
                maxLength={50}
                className="font-mono"
                list="existing-tags"
                onKeyDown={(e) => {
                  if (e.key === "Enter" && mergeTarget.trim() && mergeTarget !== mergeSource) {
                    mergeMut.mutate({ sourceTag: mergeSource, targetTag: mergeTarget.trim() });
                  }
                }}
              />
              {/* Datalist for autocomplete from existing tags */}
              <datalist id="existing-tags">
                {tags?.filter(t => t.tag !== mergeSource).map(t => (
                  <option key={t.tag} value={t.tag} />
                ))}
              </datalist>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setMergeOpen(false)}>Cancel</Button>
            <Button
              onClick={() => mergeMut.mutate({ sourceTag: mergeSource, targetTag: mergeTarget.trim() })}
              disabled={!mergeTarget.trim() || mergeTarget === mergeSource || mergeMut.isPending}
              className="bg-violet-600 hover:bg-violet-700 text-white"
            >
              {mergeMut.isPending ? "Merging…" : "Merge Tags"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* CSV Import Dialog */}
      <Dialog open={csvOpen} onOpenChange={setCsvOpen}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Upload className="h-5 w-5 text-violet-500" />
              Import Tag Renames from CSV
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-4 py-2">
            <div className="rounded-md bg-muted/50 p-3 text-xs text-muted-foreground space-y-1">
              <p className="font-medium text-foreground">CSV format:</p>
              <p>Two columns: <span className="font-mono">old_tag,new_tag</span></p>
              <p>Optional header row is automatically skipped. Up to 200 renames per import.</p>
              <p className="font-mono text-xs mt-1">foreclosre,foreclosure{"\n"}workout plan,workout-plan</p>
            </div>

            <div className="flex items-center gap-3">
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv,text/csv"
                onChange={handleFileChange}
                className="hidden"
              />
              <Button
                variant="outline"
                size="sm"
                onClick={() => fileInputRef.current?.click()}
              >
                <Upload className="h-4 w-4 mr-2" />
                Choose CSV file
              </Button>
              {csvRows.length > 0 && (
                <span className="text-sm text-muted-foreground">
                  {csvRows.length} row{csvRows.length !== 1 ? "s" : ""} parsed
                  {invalidRows.length > 0 && (
                    <span className="text-red-500 ml-1">({invalidRows.length} invalid)</span>
                  )}
                </span>
              )}
            </div>

            {/* Preview table */}
            {csvRows.length > 0 && !bulkResults && (
              <div className="max-h-64 overflow-y-auto border rounded-md">
                <table className="w-full text-xs">
                  <thead className="bg-muted sticky top-0">
                    <tr>
                      <th className="text-left px-3 py-2 font-medium">Old Tag</th>
                      <th className="text-left px-3 py-2 font-medium">New Tag</th>
                      <th className="text-left px-3 py-2 font-medium">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {csvRows.map((row, i) => (
                      <tr key={i} className={row.valid ? "" : "bg-red-50/50"}>
                        <td className="px-3 py-2 font-mono">{row.oldTag || <span className="text-muted-foreground italic">empty</span>}</td>
                        <td className="px-3 py-2 font-mono">{row.newTag || <span className="text-muted-foreground italic">empty</span>}</td>
                        <td className="px-3 py-2">
                          {!row.valid ? (
                            <span className="text-red-500 flex items-center gap-1">
                              <XCircle className="h-3 w-3" /> {row.error}
                            </span>
                          ) : row.oldTag === row.newTag ? (
                            <span className="text-muted-foreground">No change</span>
                          ) : (
                            <span className="text-green-600 flex items-center gap-1">
                              <CheckCircle2 className="h-3 w-3" /> Ready
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* Results table */}
            {bulkResults && (
              <div className="max-h-64 overflow-y-auto border rounded-md">
                <table className="w-full text-xs">
                  <thead className="bg-muted sticky top-0">
                    <tr>
                      <th className="text-left px-3 py-2 font-medium">Old Tag</th>
                      <th className="text-left px-3 py-2 font-medium">New Tag</th>
                      <th className="text-left px-3 py-2 font-medium">Result</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {bulkResults.map((r, i) => (
                      <tr key={i}>
                        <td className="px-3 py-2 font-mono">{r.oldTag}</td>
                        <td className="px-3 py-2 font-mono">{r.newTag}</td>
                        <td className="px-3 py-2">
                          {r.skipped ? (
                            <span className="text-muted-foreground">Skipped (no change)</span>
                          ) : (
                            <span className="text-green-600 flex items-center gap-1">
                              <CheckCircle2 className="h-3 w-3" /> {r.updated} updated
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setCsvOpen(false)}>
              {bulkResults ? "Close" : "Cancel"}
            </Button>
            {!bulkResults && (
              <Button
                onClick={handleBulkRename}
                disabled={validRows.length === 0 || bulkRenameMut.isPending}
              >
                {bulkRenameMut.isPending
                  ? "Renaming…"
                  : `Apply ${validRows.length} rename${validRows.length !== 1 ? "s" : ""}`}
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
