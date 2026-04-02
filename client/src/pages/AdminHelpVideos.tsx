import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { Plus, Pencil, Trash2, Video, ExternalLink, GripVertical, Youtube, Play, Info } from "lucide-react";

// ─── Route options for the dropdown ─────────────────────────────────────────
const ROUTE_OPTIONS = [
  { value: "/", label: "Dashboard" },
  { value: "/leads", label: "Leads" },
  { value: "/deals", label: "Deals" },
  { value: "/loans", label: "Loans / Servicing" },
  { value: "/funds", label: "Fund Management" },
  { value: "/investors", label: "Investors" },
  { value: "/documents", label: "Documents" },
  { value: "/reports", label: "Reports" },
  { value: "/automation", label: "Automation" },
  { value: "/settings", label: "Settings" },
  { value: "/intake-forms", label: "Intake Forms" },
  { value: "/esign", label: "E-Sign" },
  { value: "/collections", label: "Collections" },
  { value: "/copilot", label: "Copilot AI" },
];

// ─── Helpers ─────────────────────────────────────────────────────────────────
function getVideoType(embedUrl: string): "youtube" | "loom" | "other" {
  if (embedUrl.includes("youtube.com") || embedUrl.includes("youtu.be")) return "youtube";
  if (embedUrl.includes("loom.com")) return "loom";
  return "other";
}

function VideoTypeBadge({ embedUrl }: { embedUrl: string }) {
  const type = getVideoType(embedUrl);
  if (type === "youtube") return <Badge variant="outline" className="text-red-500 border-red-500/30 text-[10px]"><Youtube className="w-2.5 h-2.5 mr-1" />YouTube</Badge>;
  if (type === "loom") return <Badge variant="outline" className="text-purple-500 border-purple-500/30 text-[10px]"><Play className="w-2.5 h-2.5 mr-1" />Loom</Badge>;
  return <Badge variant="outline" className="text-[10px]"><Video className="w-2.5 h-2.5 mr-1" />Video</Badge>;
}

// ─── Form state ───────────────────────────────────────────────────────────────
interface VideoForm {
  route: string;
  sectionTitle: string;
  embedUrl: string;
  title: string;
  description: string;
  duration: string;
  thumbnailUrl: string;
  displayOrder: number;
}

const EMPTY_FORM: VideoForm = {
  route: "/leads",
  sectionTitle: "",
  embedUrl: "",
  title: "",
  description: "",
  duration: "",
  thumbnailUrl: "",
  displayOrder: 0,
};

// ─── Component ────────────────────────────────────────────────────────────────
export default function AdminHelpVideos() {
  const utils = trpc.useUtils();

  const { data: videos = [], isLoading } = trpc.helpVideos.list.useQuery({});

  const createMutation = trpc.helpVideos.create.useMutation({
    onSuccess: () => {
      utils.helpVideos.list.invalidate();
      toast.success("Video added — The tutorial video has been saved.");
      setDialogOpen(false);
    },
    onError: (e) => toast.error(e.message),
  });

  const updateMutation = trpc.helpVideos.update.useMutation({
    onSuccess: () => {
      utils.helpVideos.list.invalidate();
      toast.success("Video updated");
      setDialogOpen(false);
    },
    onError: (e) => toast.error(e.message),
  });

  const deleteMutation = trpc.helpVideos.delete.useMutation({
    onSuccess: () => {
      utils.helpVideos.list.invalidate();
      toast.success("Video removed");
    },
    onError: (e) => toast.error(e.message),
  });

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState<VideoForm>(EMPTY_FORM);
  const [deleteConfirmId, setDeleteConfirmId] = useState<number | null>(null);

  function openCreate() {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setDialogOpen(true);
  }

  function openEdit(video: typeof videos[0]) {
    setEditingId(video.id);
    setForm({
      route: video.route,
      sectionTitle: video.sectionTitle ?? "",
      embedUrl: video.embedUrl,
      title: video.title,
      description: video.description ?? "",
      duration: video.duration ?? "",
      thumbnailUrl: video.thumbnailUrl ?? "",
      displayOrder: video.displayOrder,
    });
    setDialogOpen(true);
  }

  function handleSubmit() {
    if (!form.title.trim() || !form.embedUrl.trim() || !form.route) {
      toast.error("Title, Embed URL, and Route are required.");
      return;
    }

    const payload = {
      route: form.route,
      sectionTitle: form.sectionTitle || undefined,
      embedUrl: form.embedUrl.trim(),
      title: form.title.trim(),
      description: form.description || undefined,
      duration: form.duration || undefined,
      thumbnailUrl: form.thumbnailUrl || undefined,
      displayOrder: form.displayOrder,
    };

    if (editingId !== null) {
      updateMutation.mutate({ id: editingId, ...payload });
    } else {
      createMutation.mutate(payload);
    }
  }

  // Group videos by route for display
  const videosByRoute = videos.reduce<Record<string, typeof videos>>((acc, v) => {
    if (!acc[v.route]) acc[v.route] = [];
    acc[v.route].push(v);
    return acc;
  }, {});

  const routeLabel = (route: string) =>
    ROUTE_OPTIONS.find((r) => r.value === route)?.label ?? route;

  return (
    <div className="p-6 max-w-5xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold">Help Video Tutorials</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Manage Loom and YouTube tutorials shown in the Help Panel. Videos override the "Coming Soon" placeholders.
          </p>
        </div>
        <Button onClick={openCreate} className="gap-2">
          <Plus className="w-4 h-4" />
          Add Video
        </Button>
      </div>

      {/* Stats bar */}
      <div className="flex gap-4 mb-6">
        <div className="rounded-lg border bg-card px-4 py-3 text-center min-w-[100px]">
          <p className="text-2xl font-bold">{videos.length}</p>
          <p className="text-xs text-muted-foreground">Total Videos</p>
        </div>
        <div className="rounded-lg border bg-card px-4 py-3 text-center min-w-[100px]">
          <p className="text-2xl font-bold">{Object.keys(videosByRoute).length}</p>
          <p className="text-xs text-muted-foreground">Pages Covered</p>
        </div>
        <div className="rounded-lg border bg-card px-4 py-3 text-center min-w-[100px]">
          <p className="text-2xl font-bold">{videos.filter((v) => getVideoType(v.embedUrl) === "youtube").length}</p>
          <p className="text-xs text-muted-foreground">YouTube</p>
        </div>
        <div className="rounded-lg border bg-card px-4 py-3 text-center min-w-[100px]">
          <p className="text-2xl font-bold">{videos.filter((v) => getVideoType(v.embedUrl) === "loom").length}</p>
          <p className="text-xs text-muted-foreground">Loom</p>
        </div>
      </div>

      {/* Loom URL format instructions */}
      <div className="rounded-lg border border-blue-500/20 bg-blue-500/5 p-4 mb-6">
        <div className="flex items-start gap-3">
          <Info className="w-4 h-4 text-blue-500 mt-0.5 shrink-0" />
          <div className="text-sm">
            <p className="font-medium text-blue-700 dark:text-blue-400 mb-1">How to add a Loom video</p>
            <ol className="text-muted-foreground space-y-1 list-decimal list-inside">
              <li>Record your walkthrough at <a href="https://www.loom.com" target="_blank" rel="noopener noreferrer" className="text-blue-500 underline underline-offset-2">loom.com</a></li>
              <li>Click <strong>Share</strong> → <strong>Embed</strong> and copy the embed URL (format: <code className="bg-muted px-1 rounded text-xs">https://www.loom.com/embed/YOUR_VIDEO_ID</code>)</li>
              <li>Click <strong>Add Video</strong> above, paste the embed URL, select the page and section, then save</li>
            </ol>
            <p className="text-muted-foreground mt-2 text-xs">YouTube embeds also work: use <code className="bg-muted px-1 rounded">https://www.youtube.com/embed/VIDEO_ID</code></p>
          </div>
        </div>
      </div>

      {/* Video list grouped by route */}
      {isLoading ? (
        <div className="text-center py-12 text-muted-foreground">Loading videos...</div>
      ) : videos.length === 0 ? (
        <div className="border border-dashed rounded-xl p-12 text-center">
          <Video className="w-10 h-10 text-muted-foreground/40 mx-auto mb-3" />
          <p className="font-medium text-muted-foreground">No videos yet</p>
          <p className="text-sm text-muted-foreground/60 mt-1 mb-4">
            Add your first tutorial video to replace the "Coming Soon" placeholders in the Help Panel.
          </p>
          <Button onClick={openCreate} variant="outline" className="gap-2">
            <Plus className="w-4 h-4" />
            Add First Video
          </Button>
        </div>
      ) : (
        <div className="space-y-6">
          {Object.entries(videosByRoute).map(([route, routeVideos]) => (
            <div key={route}>
              <div className="flex items-center gap-2 mb-3">
                <h2 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
                  {routeLabel(route)}
                </h2>
                <span className="text-xs text-muted-foreground/60">({routeVideos.length})</span>
              </div>
              <div className="space-y-2">
                {routeVideos.map((video) => (
                  <div
                    key={video.id}
                    className="flex items-start gap-3 p-4 rounded-lg border bg-card hover:bg-muted/20 transition-colors"
                  >
                    <GripVertical className="w-4 h-4 text-muted-foreground/40 mt-1 shrink-0" />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="text-sm font-medium truncate">{video.title}</p>
                        <VideoTypeBadge embedUrl={video.embedUrl} />
                        {video.sectionTitle && (
                          <Badge variant="secondary" className="text-[10px]">{video.sectionTitle}</Badge>
                        )}
                        {video.duration && (
                          <span className="text-xs text-muted-foreground">{video.duration}</span>
                        )}
                      </div>
                      {video.description && (
                        <p className="text-xs text-muted-foreground mt-0.5 line-clamp-1">{video.description}</p>
                      )}
                      <a
                        href={video.embedUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs text-primary/70 hover:text-primary mt-1 flex items-center gap-1 truncate max-w-xs"
                      >
                        <ExternalLink className="w-3 h-3 shrink-0" />
                        {video.embedUrl.slice(0, 60)}{video.embedUrl.length > 60 ? "…" : ""}
                      </a>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-8 w-8 p-0"
                        onClick={() => openEdit(video)}
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-8 w-8 p-0 text-destructive hover:text-destructive"
                        onClick={() => setDeleteConfirmId(video.id)}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add / Edit Dialog */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>{editingId !== null ? "Edit Video Tutorial" : "Add Video Tutorial"}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>Page / Route *</Label>
                <Select value={form.route} onValueChange={(v) => setForm((f) => ({ ...f, route: v }))}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select page" />
                  </SelectTrigger>
                  <SelectContent>
                    {ROUTE_OPTIONS.map((r) => (
                      <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Section Title (optional)</Label>
                <Input
                  placeholder="e.g. Creating a New Lead"
                  value={form.sectionTitle}
                  onChange={(e) => setForm((f) => ({ ...f, sectionTitle: e.target.value }))}
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Video Title *</Label>
              <Input
                placeholder="e.g. How to Create a Lead"
                value={form.title}
                onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
              />
            </div>
            <div className="space-y-1.5">
              <Label>Embed URL *</Label>
              <Input
                placeholder="https://www.youtube.com/embed/VIDEO_ID or https://www.loom.com/embed/..."
                value={form.embedUrl}
                onChange={(e) => setForm((f) => ({ ...f, embedUrl: e.target.value }))}
              />
              <p className="text-xs text-muted-foreground">Use the embed URL (not the watch URL). YouTube: youtube.com/embed/ID · Loom: loom.com/embed/ID</p>
            </div>
            <div className="space-y-1.5">
              <Label>Description</Label>
              <Textarea
                placeholder="Brief description of what this video covers"
                value={form.description}
                onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                rows={2}
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>Duration</Label>
                <Input
                  placeholder="e.g. 3:42"
                  value={form.duration}
                  onChange={(e) => setForm((f) => ({ ...f, duration: e.target.value }))}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Display Order</Label>
                <Input
                  type="number"
                  min={0}
                  value={form.displayOrder}
                  onChange={(e) => setForm((f) => ({ ...f, displayOrder: parseInt(e.target.value) || 0 }))}
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Custom Thumbnail URL (optional)</Label>
              <Input
                placeholder="https://..."
                value={form.thumbnailUrl}
                onChange={(e) => setForm((f) => ({ ...f, thumbnailUrl: e.target.value }))}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
            <Button
              onClick={handleSubmit}
              disabled={createMutation.isPending || updateMutation.isPending}
            >
              {editingId !== null ? "Save Changes" : "Add Video"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete Confirm Dialog */}
      <Dialog open={deleteConfirmId !== null} onOpenChange={() => setDeleteConfirmId(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Remove Video Tutorial?</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">This will remove the video from the Help Panel. The "Coming Soon" placeholder will reappear for this slot.</p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteConfirmId(null)}>Cancel</Button>
            <Button
              variant="destructive"
              onClick={() => {
                if (deleteConfirmId !== null) {
                  deleteMutation.mutate({ id: deleteConfirmId });
                  setDeleteConfirmId(null);
                }
              }}
              disabled={deleteMutation.isPending}
            >
              Remove
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
