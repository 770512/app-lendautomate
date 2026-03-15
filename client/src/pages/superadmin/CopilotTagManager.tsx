import { useState } from "react";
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
import { Tag, Pencil, Trash2, AlertTriangle } from "lucide-react";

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

  const openRename = (tag: string) => {
    setRenameOld(tag);
    setRenameNew(tag);
    setRenameOpen(true);
  };

  const openDelete = (tag: string) => {
    setDeleteTagState(tag);
    setDeleteOpen(true);
  };

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Copilot Tag Manager</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Rename or delete tags used across all Copilot conversations in your tenant. Changes apply to all conversations immediately.
        </p>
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
    </div>
  );
}
