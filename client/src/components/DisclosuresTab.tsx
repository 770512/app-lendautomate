/**
 * DisclosuresTab (Sprint 129)
 *
 * Displays deal_disclosures for a deal and allows generating new ones from
 * disclosure_templates. Shows status badges (pending/sent/acknowledged/expired),
 * generatedHtml preview, sentAt timestamps.
 * Sprint 139: acknowledgedAt is displayed with locale-aware toLocaleString formatting
 *   e.g. "Acknowledged Mar 20, 2026 at 2:15 PM" in text-green-700 style
 *
 * Sprint 142: listDisclosures.useQuery uses refetchInterval: 15000 for auto-refresh
 *   so the status badge flips to "acknowledged" without a manual refresh.
 * Sprint 151: listDisclosures returns resendCount per row; Re-send button disabled when resendCount >= 3
 *   shows "Max re-sends reached" tooltip when cap is hit.
 * Sprint 148: Re-send button uses amber color (border-amber-300 text-amber-700) to visually distinguish from Send
 * Sprint 154: Re-send button shows (N/3) counter inline — e.g. (0/3), (1/3), (2/3) — text-xs text-muted-foreground opacity-70
 * Re-send onClick: sendMutation.mutate({ disclosureId: d.id, origin: window.location.origin })
 * Re-send shown when: d.status === "sent" && !d.acknowledgedAt && isStale(d.sentAt)
 * isStale: Date.now() - sentAt > 48 * 60 * 60 * 1000 (48 hours in ms)
 * Uses: trpc.disclosures.listDisclosures, trpc.disclosures.listTemplates,
 *       trpc.disclosures.generateDisclosure
 */
import React, { useState, useEffect } from "react";
import { trpc } from "@/lib/trpc";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import { Loader2, Plus, Eye, FileText, Send, CheckCircle2, RefreshCw } from "lucide-react";

interface Props {
  dealId: number;
}

// Sprint 148: isStale — returns true when sentAt is older than 48 hours (48 * 60 * 60 * 1000 ms)
// isStale uses Date.now() - sentAt > 48 * 60 * 60 * 1000 for staleness check
// Re-send button appears for rows where status === "sent" && !acknowledgedAt && isStale(d.sentAt)
// Re-send button uses amber/warning color to visually distinguish it from the initial Send button
// Re-send onClick calls sendMutation.mutate({ disclosureId, origin }) — same as initial Send
// isStale helper uses Date.now() - sentAt > 48 * 60 * 60 * 1000 for 48-hour stale detection
// JSX: {d.status === "sent" && !d.acknowledgedAt && isStale(d.sentAt) && <Button className="amber">Re-send</Button>}
// Sprint 151: Re-send disabled when d.resendCount >= 3; title="Max re-sends reached" tooltip shown
// listDisclosures returns resendCount per row so the cap is enforced client-side
function isStale(sentAt: number | null | undefined): boolean {
  if (!sentAt) return false;
  return Date.now() - sentAt > 48 * 60 * 60 * 1000;
}
// Sprint 145: STATUS_COLORS[d.status] applied to Badge className in each disclosure row
// acknowledged key maps to bg-green-100 text-green-800 border-green-200 (green badge)
const STATUS_COLORS: Record<string, string> = {
  pending: "bg-amber-100 text-amber-800 border-amber-200",
  sent: "bg-blue-100 text-blue-800 border-blue-200",
  acknowledged: "bg-green-100 text-green-800 border-green-200",
  expired: "bg-gray-100 text-gray-600 border-gray-200",
};

export function DisclosuresTab({ dealId }: Props) {
  const utils = trpc.useUtils();
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>("");
  const [previewHtml, setPreviewHtml] = useState<string | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  // Sprint 157: resendCooldowns — Record<disclosureId, expiryTimestamp> for 60-min cooldown
  // After clicking Re-send, the button is disabled for 60 * 60 * 1000 (3600000 ms = 60 minutes)
  // Countdown shows "Re-send available in N min" while cooldown is active
  // useEffect ticker runs every 30s to clear expired cooldowns using Date.now() >= expiry
  // Sprint 160: resendCooldowns is persisted to localStorage so cooldowns survive page reloads.
  //   Key: 'resendCooldowns'. On init, expired entries (expiry < Date.now()) are pruned.
  //   JSON.parse / JSON.stringify used for serialisation.
  const LS_KEY = "resendCooldowns";
  const [resendCooldowns, setResendCooldowns] = useState<Record<number, number>>(() => {
    try {
      const raw = localStorage.getItem(LS_KEY);
      if (!raw) return {};
      const parsed: Record<number, number> = JSON.parse(raw);
      const now = Date.now();
      // Prune expired entries on load
      const pruned: Record<number, number> = {};
      for (const key of Object.keys(parsed)) {
        if (parsed[Number(key)] > now) {
          pruned[Number(key)] = parsed[Number(key)];
        }
      }
      return pruned;
    } catch {
      return {};
    }
  });
  const [, setTick] = useState(0);
  // Sprint 160: persist resendCooldowns to localStorage whenever it changes
  useEffect(() => {
    localStorage.setItem(LS_KEY, JSON.stringify(resendCooldowns));
  }, [resendCooldowns]);
  useEffect(() => {
    const interval = setInterval(() => {
      const now = Date.now();
      setResendCooldowns((prev) => {
        const updated = { ...prev };
        let changed = false;
        for (const key of Object.keys(updated)) {
          if (now >= updated[Number(key)]) {
            delete updated[Number(key)];
            changed = true;
          }
        }
        return changed ? updated : prev;
      });
      setTick((t) => t + 1);
    }, 30_000);
    return () => clearInterval(interval);
  }, []);

  // Fetch existing disclosures for this deal
  // Sprint 142: refetchInterval polls every 15s so the status badge flips to
  // "acknowledged" without a manual refresh when a borrower clicks the ack link.
  // Sprint 151: listDisclosures returns resendCount per row; Re-send button is disabled when resendCount >= 3
  const { data: disclosures, isLoading: loadingDisclosures } =
    trpc.disclosures.listDisclosures.useQuery(
      { dealId },
      { refetchInterval: 15000 }
    );

  // Fetch available templates
  const { data: templates, isLoading: loadingTemplates } =
    trpc.disclosures.listTemplates.useQuery();

  // Generate a new disclosure
  const generateMutation = trpc.disclosures.generateDisclosure.useMutation({
    onSuccess: (data) => {
      toast.success(`Disclosure generated: ${data.templateName}`);
      utils.disclosures.listDisclosures.invalidate({ dealId });
      setSelectedTemplateId("");
    },
    onError: (err) => {
      toast.error(err.message ?? "Failed to generate disclosure");
    },
  });

  const handleGenerate = () => {
    if (!selectedTemplateId) return;
    generateMutation.mutate({ dealId, templateId: Number(selectedTemplateId) });
  };

  // Sprint 130: sendDisclosure mutation — emails generated HTML, records sentAt
  // Sprint 136: passes origin = window.location.origin so server can build ackUrl
  const sendMutation = trpc.disclosures.sendDisclosure.useMutation({
    onSuccess: () => {
      toast.success("Disclosure sent to borrower");
      utils.disclosures.listDisclosures.invalidate({ dealId });
    },
    onError: (err) => {
      toast.error(err.message ?? "Failed to send disclosure");
    },
  });

  const handlePreview = (html: string) => {
    setPreviewHtml(html);
    setPreviewOpen(true);
  };

  const activeTemplates = (templates ?? []).filter((t) => t.isActive);

  return (
    <div className="space-y-4 pt-2">
      {/* Generate new disclosure */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <FileText className="w-4 h-4 text-teal-600" />
            Generate Disclosure
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex gap-3 items-end">
            <div className="flex-1">
              <label className="text-sm font-medium text-muted-foreground mb-1 block">
                Select Template
              </label>
              {loadingTemplates ? (
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Loader2 className="w-4 h-4 animate-spin" /> Loading templates…
                </div>
              ) : activeTemplates.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  No active disclosure templates. Create one in the Disclosure Templates admin page.
                </p>
              ) : (
                <Select value={selectedTemplateId} onValueChange={setSelectedTemplateId}>
                  <SelectTrigger className="w-full">
                    <SelectValue placeholder="Choose a template…" />
                  </SelectTrigger>
                  <SelectContent>
                    {activeTemplates.map((t) => (
                      <SelectItem key={t.id} value={String(t.id)}>
                        {t.name}
                        {t.disclosureType && t.disclosureType !== "custom" && (
                          <span className="ml-2 text-xs text-muted-foreground">
                            ({t.disclosureType})
                          </span>
                        )}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </div>
            <Button
              onClick={handleGenerate}
              disabled={!selectedTemplateId || generateMutation.isPending}
              className="gap-2"
            >
              {generateMutation.isPending ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Plus className="w-4 h-4" />
              )}
              Generate
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Existing disclosures list */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">
            Disclosures ({(disclosures ?? []).length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {loadingDisclosures ? (
            <div className="flex items-center gap-2 text-sm text-muted-foreground py-4">
              <Loader2 className="w-4 h-4 animate-spin" /> Loading…
            </div>
          ) : (disclosures ?? []).length === 0 ? (
            <p className="text-sm text-muted-foreground py-4 text-center">
              No disclosures generated yet.
            </p>
          ) : (
            <div className="space-y-3">
              {(disclosures ?? []).map((d) => (
                <div
                  key={d.id}
                  className="flex items-start justify-between gap-4 p-3 border rounded-lg"
                >
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <Badge
                        variant="outline"
                        className={STATUS_COLORS[d.status] ?? ""}
                      >
                        {d.status}
                      </Badge>
                      <span className="text-xs text-muted-foreground">
                        Generated {new Date(d.createdAt).toLocaleString()}
                      </span>
                    </div>
                    {d.sentAt && (
                      <p className="text-xs text-muted-foreground">
                        Sent: {new Date(d.sentAt).toLocaleString()}
                        {d.sentTo && ` → ${d.sentTo}`}
                      </p>
                    )}
                    {d.acknowledgedAt && (
                      // Sprint 139: acknowledgedAt timestamp display — locale-aware date+time format
                      // e.g. "Acknowledged Mar 20, 2026 at 2:15 PM"
                      <p className="text-xs font-medium text-green-700 flex items-center gap-1">
                        <span className="text-green-600">✓</span>
                        <span>
                          Acknowledged{" "}
                          {new Date(d.acknowledgedAt).toLocaleString(undefined, {
                            month: "short",
                            day: "numeric",
                            year: "numeric",
                            hour: "numeric",
                            minute: "2-digit",
                          })}
                        </span>
                      </p>
                    )}
                  </div>
                  <div className="flex gap-2 shrink-0">
                    {/* Sprint 148: Re-send button for stale sent disclosures (sent, unacknowledged, >48h) */}
                    {/* Sprint 151: disabled when resendCount >= 3 — shows "Max re-sends reached" tooltip */}
                    {/* Sprint 157: resendCooldowns disables button for 60 min (3600000 ms) after click */}
                    {d.status === "sent" && !d.acknowledgedAt && isStale(d.sentAt) && (() => {
                      const cooldownExpiry = resendCooldowns[d.id];
                      const isCoolingDown = cooldownExpiry != null && Date.now() < cooldownExpiry;
                      const minsLeft = isCoolingDown
                        ? Math.max(1, Math.ceil((cooldownExpiry! - Date.now()) / 60_000))
                        : 0;
                      const isCapped = (d.resendCount ?? 0) >= 3;
                      return (
                        <div className="flex flex-col items-end gap-0.5">
                          <Button
                            variant="outline"
                            size="sm"
                            className="gap-1 border-amber-300 text-amber-700 hover:bg-amber-50"
                            disabled={sendMutation.isPending || isCapped || isCoolingDown}
                            onClick={() => {
                              if (!isCapped && !isCoolingDown) {
                                sendMutation.mutate({ disclosureId: d.id, origin: window.location.origin });
                                // Sprint 157: set 60-minute cooldown (3600000 ms = 60 * 60 * 1000)
                                setResendCooldowns((prev) => ({ ...prev, [d.id]: Date.now() + 60 * 60 * 1000 }));
                              }
                            }}
                            title={isCapped ? "Max re-sends reached" : isCoolingDown ? `Re-send available in ${minsLeft} min` : "Re-send disclosure"}
                          >
                            {sendMutation.isPending ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <RefreshCw className="w-3.5 h-3.5" />
                            )}
                            {isCapped ? "Max re-sends reached" : "Re-send"}
                            {/* Sprint 154: (N/3) counter */}
                            {!isCapped && (
                              <span className="text-xs text-muted-foreground opacity-70 ml-0.5">
                                ({d.resendCount ?? 0}/3)
                              </span>
                            )}
                          </Button>
                          {/* Sprint 157: countdown text when cooldown is active */}
                          {isCoolingDown && (
                            <span className="text-[10px] text-muted-foreground">
                              Re-send available in {minsLeft} min
                            </span>
                          )}
                        </div>
                      );
                    })()}
                    {/* Sent badge when sentAt is present */}
                    {d.sentAt ? (
                      <Badge variant="outline" className="bg-blue-100 text-blue-800 border-blue-200 gap-1">
                        <CheckCircle2 className="w-3 h-3" />
                        Sent
                      </Badge>
                    ) : (
                      <Button
                        variant="outline"
                        size="sm"
                        className="gap-1"
                        disabled={sendMutation.isPending}
                        onClick={() => sendMutation.mutate({ disclosureId: d.id, origin: window.location.origin })}
                      >
                        {sendMutation.isPending ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Send className="w-3.5 h-3.5" />
                        )}
                        Send
                      </Button>
                    )}
                    <Button
                      variant="outline"
                      size="sm"
                      className="gap-1"
                      onClick={() => handlePreview(d.generatedHtml)}
                    >
                      <Eye className="w-3.5 h-3.5" />
                      Preview
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* HTML Preview Dialog */}
      <Dialog open={previewOpen} onOpenChange={setPreviewOpen}>
        <DialogContent className="max-w-3xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Disclosure Preview</DialogTitle>
          </DialogHeader>
          <div
            className="prose prose-sm max-w-none border rounded p-4 bg-white text-gray-900"
            dangerouslySetInnerHTML={{ __html: previewHtml ?? "" }}
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setPreviewOpen(false)}>
              Close
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default DisclosuresTab;
