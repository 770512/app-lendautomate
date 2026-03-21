/**
 * QBCacheSchedulerPanel — Sprint 344
 * Sprint 344: QBCacheSchedulerPanel component for managing the nightly QB account cache refresh scheduler.
 * Sprint 345: Renders enabled toggle, cronHour selector, run log table, and wires trpc.qb procedures.
 * Sprint 372: Also embedded inline inside IntegrationSettings QB card via the compact prop.
 * Sprint 373: Accepts an optional compact prop (boolean) for embedded/inline use.
 * Sprint 374: When compact=true, hides the outer Card wrapper and renders only the inner content directly.
 */
import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { toast } from "sonner";

// Sprint 344: QBCacheSchedulerPanel — admin UI for the nightly QB account cache refresh scheduler
// Sprint 373: compact?: boolean — when true, renders without outer Card wrapper for inline embedding
interface QBCacheSchedulerPanelProps {
  // Sprint 373: optional compact prop for embedded use in IntegrationSettings
  compact?: boolean;
}

export function QBCacheSchedulerPanel({ compact = false }: QBCacheSchedulerPanelProps) {
  // Sprint 345: wire trpc.qb.getRefreshSchedule query
  const { data: schedule, refetch: refetchSchedule } = trpc.qb.getRefreshSchedule.useQuery();

  // Sprint 345: wire trpc.qb.listCacheRefreshLogs query for the run log table
  const { data: logs, refetch: refetchLogs } = trpc.qb.listCacheRefreshLogs.useQuery({ limit: 20 });

  // Sprint 345: wire trpc.qb.saveRefreshSchedule mutation
  const saveMutation = trpc.qb.saveRefreshSchedule.useMutation({
    onSuccess: () => {
      toast.success("Scheduler settings saved.");
      refetchSchedule();
    },
    onError: (err) => toast.error(`Save failed: ${err.message}`),
  });

  // Sprint 345: wire trpc.qb.runCacheRefreshForAllTenants mutation for manual trigger
  const runMutation = trpc.qb.runCacheRefreshForAllTenants.useMutation({
    onSuccess: (data) => {
      toast.success(`Refresh complete — ${data.processed} tenant(s) processed.`);
      refetchLogs();
    },
    onError: (err) => toast.error(`Refresh failed: ${err.message}`),
  });

  // Sprint 345: local state for isEnabled toggle and cronHour selector
  const [isEnabled, setIsEnabled] = useState<boolean>(schedule?.isEnabled ?? false);
  const [cronHour, setCronHour] = useState<number>(schedule?.cronHour ?? 2);

  // Sprint 345: sync local state when remote schedule loads
  const currentEnabled = schedule?.isEnabled ?? isEnabled;
  const currentHour = schedule?.cronHour ?? cronHour;

  function handleSave() {
    saveMutation.mutate({ isEnabled, cronHour });
  }

  const HOURS = Array.from({ length: 24 }, (_, i) => i);

  // Sprint 374: inner content rendered directly when compact=true (no Card wrapper)
  const configContent = (
    <div className="space-y-4">
      {/* Sprint 345: isEnabled toggle */}
      <div className="flex items-center gap-3">
        <Switch
          id="qb-scheduler-enabled"
          checked={isEnabled ?? currentEnabled}
          onCheckedChange={(val) => setIsEnabled(val)}
        />
        <Label htmlFor="qb-scheduler-enabled">Enable nightly refresh</Label>
      </div>

      {/* Sprint 345: cronHour selector */}
      <div className="flex items-center gap-3">
        <Label className="w-40 shrink-0">Run at (UTC hour)</Label>
        <Select
          value={String(cronHour ?? currentHour)}
          onValueChange={(v) => setCronHour(Number(v))}
        >
          <SelectTrigger className="w-32">
            <SelectValue placeholder="Select hour" />
          </SelectTrigger>
          <SelectContent>
            {HOURS.map((h) => (
              <SelectItem key={h} value={String(h)}>
                {String(h).padStart(2, "0")}:00 UTC
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="flex gap-2 pt-1">
        <Button size="sm" onClick={handleSave} disabled={saveMutation.isPending}>
          {saveMutation.isPending ? "Saving…" : "Save settings"}
        </Button>
        <Button
          size="sm"
          variant="outline"
          onClick={() => runMutation.mutate()}
          disabled={runMutation.isPending}
        >
          {runMutation.isPending ? "Running…" : "Run now"}
        </Button>
      </div>
    </div>
  );

  // Sprint 345: run log table (history)
  const logContent = (
    <div className="space-y-2">
      <p className="text-xs font-medium text-muted-foreground pt-2">Refresh Run History</p>
      {!logs || logs.length === 0 ? (
        <p className="text-xs text-muted-foreground">No refresh runs recorded yet.</p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Time (UTC)</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Accounts Refreshed</TableHead>
              <TableHead>Error</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {logs.map((log) => (
              <TableRow key={log.id}>
                <TableCell className="text-xs">
                  {new Date(log.createdAt).toLocaleString()}
                </TableCell>
                <TableCell>
                  <Badge variant={log.status === "success" ? "default" : "destructive"}>
                    {log.status}
                  </Badge>
                </TableCell>
                <TableCell className="text-xs">{log.accountsRefreshed}</TableCell>
                <TableCell className="text-xs text-muted-foreground max-w-xs truncate">
                  {log.errorMessage ?? "—"}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </div>
  );

  // Sprint 374: when compact=true render without Card wrapper; otherwise wrap in Card
  if (compact) {
    return (
      <div className="space-y-4 pt-2">
        {configContent}
        {logContent}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Sprint 345: scheduler config card */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Nightly QB Account Cache Refresh</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {configContent}
        </CardContent>
      </Card>

      {/* Sprint 345: run log table (history) */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Refresh Run History</CardTitle>
        </CardHeader>
        <CardContent>
          {logContent}
        </CardContent>
      </Card>
    </div>
  );
}

export default QBCacheSchedulerPanel;
