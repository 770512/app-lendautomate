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
import { Checkbox } from "@/components/ui/checkbox";
import { Tag, Pencil, Trash2, AlertTriangle, Upload, CheckCircle2, XCircle, GitMerge, Download } from "lucide-react";

type CsvRow = { oldTag: string; newTag: string; valid: boolean; error?: string };
type BulkResult = { oldTag: string; newTag: string; updated: number; skipped: boolean };

export default function CopilotTagManager() {
  const utils = trpc.useUtils();
  const { data: tags, isLoading } = trpc.copilot.getAllTags.useQuery();

  const [renameOpen, setRenameOpen] = useState(false);
  const [renameOld, setRenameOld] = useState("");
  const [renameNew, setRenameNew] = useState("");

  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteTag, setDeleteTagState] = useState("");

  // Multi-select state for bulk delete
  const [selectedTags, setSelectedTags] = useState<Set<string>>(new Set());
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);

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

  const bulkDeleteMut = trpc.copilot.bulkDeleteTags.useMutation({
    onSuccess: (res) => {
      toast.success("Tags deleted", {
        description: `Deleted ${res.deletedTags} tag(s) from ${res.updatedConversations} conversation(s).`,
      });
      utils.copilot.getAllTags.invalidate();
      setBulkDeleteOpen(false);
      setSelectedTags(new Set());
    },
    onError: (e) => toast.error("Bulk delete failed", { description: e.message }),
  });

  const [mergeOpen, setMergeOpen] = useState(false);
  const [mergeSource, setMergeSource] = useState("");
  const [mergeTarget, setMergeTarget] = useState("");

  const mergeMut = trpc.copilot.mergeTag.useMutation({
    onSuccess: (res) => {
      toast.success("Tag merged", {
        description: `"${res.sourceTag}" -> "${res.targetTag}" across ${res.totalUpdated} conversation(s).`,
      });
      utils.copilot.getAllTags.invalidate();
      setMergeOpen(false);
      setMergeTarget("");
    },
    onError: (e) => toast.error("Merge failed", { description: e.message }),
  });

  const openMerge = (tag: string) => { setMergeSource(tag); setMergeTarget(""); setMergeOpen(true); };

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

  const openRename = (tag: string) => { setRenameOld(tag); setRenameNew(tag); setRenameOpen(true); };
  const openDelete = (tag: string) => { setDeleteTagState(tag); setDeleteOpen(true); };

  const parseCsv = useCallback((text: string): CsvRow[] => {
    const lines = text.split(/\r?\n/).filter((l) => l.trim());
    return lines.map((line, i) => {
      const parts = line.split(",").map((p) => p.trim().replace(/^"|"$/g, ""));
      if (parts.length < 2) return { oldTag: line, newTag: "", valid: false, error: `Row ${i + 1}: expected 2 columns` };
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
      const lines = text.split(/\r?\n/);
      const firstLine = lines[0]?.toLowerCase() ?? "";
      const body = (firstLine.startsWith("old") ? lines.slice(1) : lines).join("\n");
      setCsvRows(parseCsv(body));
      setBulkResults(null);
    };
    reader.readAsText(file);
    e.target.value = "";
  };

  const validRows = csvRows.filter((r) => r.valid && r.oldTag !== r.newTag);
  const invalidRows = csvRows.filter((r) => !r.valid);
  const handleBulkRename = () => {
    if (validRows.length === 0) return;
    bulkRenameMut.mutate({ renames: validRows.map(({ oldTag, newTag }) => ({ oldTag, newTag })) });
  };

  const toggleTag = (tag: string) => {
    setSelectedTags(prev => {
      const next = new Set(prev);
      if (next.has(tag)) next.delete(tag); else next.add(tag);
      return next;
    });
  };
  const toggleAll = () => {
    if (!tags) return;
    if (selectedTags.size === tags.length) setSelectedTags(new Set());
    else setSelectedTags(new Set(tags.map(t => t.tag)));
  };
  const allSelected = tags && tags.length > 0 && selectedTags.size === tags.length;
  const someSelected = selectedTags.size > 0 && !allSelected;

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Copilot Tag Manager</h1>
          <p className="text-sm text-muted-foreground mt-1">Rename or delete tags used across all Copilot conversations. Changes apply immediately.</p>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={handleExportCsv} disabled={!tags || tags.length === 0} className="flex items-center gap-2">
            <Download className="h-4 w-4" />Export CSV
          </Button>
          <Button variant="outline" size="sm" onClick={() => { setCsvOpen(true); setCsvRows([]); setBulkResults(null); }} className="flex items-center gap-2">
            <Upload className="h-4 w-4" />Import CSV Renames
          </Button>
        </div>
      </div>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Tag className="h-5 w-5 text-violet-500" />All Tags
              </CardTitle>
              <CardDescription>
                {isLoading ? "Loading..." : `${tags?.length ?? 0} distinct tag${tags?.length !== 1 ? "s" : ""} in use`}
              </CardDescription>
            </div>
            {selectedTags.size > 0 && (
              <Button variant="destructive" size="sm" onClick={() => setBulkDeleteOpen(true)} className="flex items-center gap-2">
                <Trash2 className="h-4 w-4" />Delete selected ({selectedTags.size})
              </Button>
            )}
          </div>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-2">{[...Array(6)].map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}</div>
          ) : !tags || tags.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <Tag className="h-10 w-10 text-muted-foreground/30 mb-3" />
              <p className="text-muted-foreground font-medium">No tags found</p>
              <p className="text-xs text-muted-foreground mt-1">Tags are added when loan officers save Copilot conversations.</p>
            </div>
          ) : (
            <div className="divide-y divide-border">
              <div className="flex items-center gap-3 py-2 px-1">
                <Checkbox
                  id="select-all-tags"
                  checked={allSelected ? true : someSelected ? "indeterminate" : false}
                  onCheckedChange={toggleAll}
                  aria-label="Select all tags"
                />
                <label htmlFor="select-all-tags" className="text-xs text-muted-foreground cursor-pointer select-none">
                  {allSelected ? "Deselect all" : `Select all (${tags.length})`}
                </label>
              </div>
              {tags.map(({ tag, count }) => (
                <div key={tag} className="flex items-center justify-between py-3">
                  <div className="flex items-center gap-3">
                    <Checkbox id={`tag-${tag}`} checked={selectedTags.has(tag)} onCheckedChange={() => toggleTag(tag)} aria-label={`Select tag ${tag}`} />
                    <Badge variant="secondary" className="font-mono text-xs">{tag}</Badge>
                    <span className="text-xs text-muted-foreground">{count} conversation{count !== 1 ? "s" : ""}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button variant="ghost" size="sm" onClick={() => openRename(tag)} className="h-8 px-2 text-muted-foreground hover:text-foreground">
                      <Pencil className="h-3.5 w-3.5 mr-1" /> Rename
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => openMerge(tag)} className="h-8 px-2 text-violet-600 hover:text-violet-700 hover:bg-violet-50">
                      <GitMerge className="h-3.5 w-3.5 mr-1" /> Merge into...
                    </Button>
                    <Button variant="ghost" size="sm" onClick={() => openDelete(tag)} className="h-8 px-2 text-red-500 hover:text-red-600 hover:bg-red-50">
                      <Trash2 className="h-3.5 w-3.5 mr-1" /> Delete
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Dialog open={renameOpen} onOpenChange={setRenameOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader><DialogTitle>Rename Tag</DialogTitle></DialogHeader>
          <div className="space-y-3 py-2">
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">Current tag</label>
              <Input value={renameOld} readOnly className="bg-muted" />
            </div>
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">New tag name</label>
              <Input value={renameNew} onChange={(e) => setRenameNew(e.target.value)} placeholder="Enter new tag name" maxLength={50}
                onKeyDown={(e) => { if (e.key === "Enter" && renameNew.trim() && renameNew !== renameOld) renameMut.mutate({ oldTag: renameOld, newTag: renameNew.trim() }); }} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRenameOpen(false)}>Cancel</Button>
            <Button onClick={() => renameMut.mutate({ oldTag: renameOld, newTag: renameNew.trim() })} disabled={!renameNew.trim() || renameNew === renameOld || renameMut.isPending}>
              {renameMut.isPending ? "Renaming..." : "Rename"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-red-600"><AlertTriangle className="h-5 w-5" />Delete Tag</DialogTitle>
          </DialogHeader>
          <div className="py-2">
            <p className="text-sm text-muted-foreground">
              This will permanently remove the tag <span className="font-mono font-semibold text-foreground">{deleteTag}</span> from all Copilot conversations. This action cannot be undone.
            </p>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteOpen(false)}>Cancel</Button>
            <Button variant="destructive" onClick={() => deleteMut.mutate({ tag: deleteTag })} disabled={deleteMut.isPending}>
              {deleteMut.isPending ? "Deleting..." : "Delete Tag"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={bulkDeleteOpen} onOpenChange={setBulkDeleteOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-red-600">
              <AlertTriangle className="h-5 w-5" />
              Delete {selectedTags.size} Tag{selectedTags.size !== 1 ? "s" : ""}
            </DialogTitle>
          </DialogHeader>
          <div className="py-2 space-y-3">
            <p className="text-sm text-muted-foreground">
              This will permanently remove the following {selectedTags.size} tag{selectedTags.size !== 1 ? "s" : ""} from all Copilot conversations. This action cannot be undone.
            </p>
            <div className="flex flex-wrap gap-1.5 max-h-32 overflow-y-auto p-2 bg-muted rounded-md">
              {Array.from(selectedTags).map(tag => (
                <Badge key={tag} variant="secondary" className="font-mono text-xs">{tag}</Badge>
              ))}
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setBulkDeleteOpen(false)}>Cancel</Button>
            <Button variant="destructive" onClick={() => bulkDeleteMut.mutate({ tags: Array.from(selectedTags) })} disabled={bulkDeleteMut.isPending}>
              {bulkDeleteMut.isPending ? "Deleting..." : `Delete ${selectedTags.size} Tag${selectedTags.size !== 1 ? "s" : ""}`}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={mergeOpen} onOpenChange={setMergeOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><GitMerge className="h-5 w-5 text-violet-500" />Merge Tag</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">Source tag (will be removed)</label>
              <Input value={mergeSource} readOnly className="bg-muted" />
            </div>
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">Merge into (target tag)</label>
              <Input value={mergeTarget} onChange={(e) => setMergeTarget(e.target.value)} placeholder="Enter target tag name" maxLength={50} list="merge-target-suggestions" />
              <datalist id="merge-target-suggestions">
                {tags?.filter(t => t.tag !== mergeSource).map(t => <option key={t.tag} value={t.tag} />)}
              </datalist>
              <p className="text-xs text-muted-foreground mt-1">
                All conversations tagged <span className="font-mono">{mergeSource}</span> will be re-tagged with the target tag.
              </p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setMergeOpen(false)}>Cancel</Button>
            <Button onClick={() => mergeMut.mutate({ sourceTag: mergeSource, targetTag: mergeTarget.trim() })} disabled={!mergeTarget.trim() || mergeTarget.trim() === mergeSource || mergeMut.isPending} className="bg-violet-600 hover:bg-violet-700 text-white">
              {mergeMut.isPending ? "Merging..." : "Merge Tags"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={csvOpen} onOpenChange={setCsvOpen}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2"><Upload className="h-5 w-5" />Import CSV Renames</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <p className="text-sm text-muted-foreground">
              Upload a CSV file with two columns: <span className="font-mono">old_tag</span> and <span className="font-mono">new_tag</span>. The header row is optional and will be skipped automatically.
            </p>
            <div className="flex items-center gap-3">
              <input ref={fileInputRef} type="file" accept=".csv,text/csv" className="hidden" onChange={handleFileChange} />
              <Button variant="outline" size="sm" onClick={() => fileInputRef.current?.click()} className="flex items-center gap-2">
                <Upload className="h-4 w-4" />Choose CSV File
              </Button>
              {csvRows.length > 0 && (
                <span className="text-sm text-muted-foreground">
                  {csvRows.length} row{csvRows.length !== 1 ? "s" : ""} parsed
                  {invalidRows.length > 0 && <span className="text-red-500 ml-1">({invalidRows.length} invalid)</span>}
                </span>
              )}
            </div>
            {csvRows.length > 0 && !bulkResults && (
              <div className="border rounded-md overflow-hidden max-h-64 overflow-y-auto">
                <table className="w-full text-sm">
                  <thead className="bg-muted">
                    <tr>
                      <th className="px-3 py-2 text-left font-medium">Status</th>
                      <th className="px-3 py-2 text-left font-medium">Old Tag</th>
                      <th className="px-3 py-2 text-left font-medium">New Tag</th>
                      <th className="px-3 py-2 text-left font-medium">Note</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {csvRows.map((row, i) => (
                      <tr key={i} className={row.valid ? "" : "bg-red-50 dark:bg-red-950/20"}>
                        <td className="px-3 py-2">{row.valid ? <CheckCircle2 className="h-4 w-4 text-green-500" /> : <XCircle className="h-4 w-4 text-red-500" />}</td>
                        <td className="px-3 py-2 font-mono text-xs">{row.oldTag || <em className="text-muted-foreground">empty</em>}</td>
                        <td className="px-3 py-2 font-mono text-xs">{row.newTag || <em className="text-muted-foreground">empty</em>}</td>
                        <td className="px-3 py-2 text-xs text-muted-foreground">{row.error ?? (row.oldTag === row.newTag ? "No change" : "")}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            {bulkResults && (
              <div className="space-y-2">
                <p className="text-sm font-medium text-green-600 flex items-center gap-1"><CheckCircle2 className="h-4 w-4" /> Bulk rename complete</p>
                <div className="border rounded-md overflow-hidden max-h-48 overflow-y-auto">
                  <table className="w-full text-sm">
                    <thead className="bg-muted">
                      <tr>
                        <th className="px-3 py-2 text-left font-medium">Old Tag</th>
                        <th className="px-3 py-2 text-left font-medium">New Tag</th>
                        <th className="px-3 py-2 text-left font-medium">Updated</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {bulkResults.map((r, i) => (
                        <tr key={i} className={r.skipped ? "opacity-50" : ""}>
                          <td className="px-3 py-2 font-mono text-xs">{r.oldTag}</td>
                          <td className="px-3 py-2 font-mono text-xs">{r.newTag}</td>
                          <td className="px-3 py-2 text-xs">{r.skipped ? "Skipped" : `${r.updated} conversation(s)`}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCsvOpen(false)}>{bulkResults ? "Close" : "Cancel"}</Button>
            {!bulkResults && (
              <Button onClick={handleBulkRename} disabled={validRows.length === 0 || bulkRenameMut.isPending}>
                {bulkRenameMut.isPending ? "Processing..." : `Apply ${validRows.length} Rename${validRows.length !== 1 ? "s" : ""}`}
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
