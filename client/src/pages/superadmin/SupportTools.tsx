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
import { Shield, UserCheck, Search, History, AlertTriangle } from "lucide-react";
import { formatDistanceToNow, format } from "date-fns";

export default function SupportTools() {
  
  const utils = trpc.useUtils();
  const [auditTenantId, setAuditTenantId] = useState("");
  const [auditEntityType, setAuditEntityType] = useState("");
  const [auditPage, setAuditPage] = useState(1);
  const [showImpersonate, setShowImpersonate] = useState(false);
  const [impersonateForm, setImpersonateForm] = useState({
    targetTenantId: "", targetUserId: "", reason: "",
  });

  const { data: auditData, isLoading: auditLoading } = trpc.superAdmin.listAuditLog.useQuery({
    tenantId: auditTenantId ? Number(auditTenantId) : undefined,
    entityType: auditEntityType || undefined,
    page: auditPage,
    limit: 30,
  });

  const { data: impersonationSessions } = trpc.superAdmin.listImpersonationSessions.useQuery({ limit: 10 });

  const startImpersonationMutation = trpc.superAdmin.startImpersonation.useMutation({
    onSuccess: (data) => {
      utils.superAdmin.listImpersonationSessions.invalidate();
      setShowImpersonate(false);
      setImpersonateForm({ targetTenantId: "", targetUserId: "", reason: "" });
      toast.success(`Impersonation session started — Session ID: ${data.sessionId}`);
    },
    onError: (e) => toast.error(e.message),
  });

  const endImpersonationMutation = trpc.superAdmin.endImpersonation.useMutation({
    onSuccess: () => {
      utils.superAdmin.listImpersonationSessions.invalidate();
      toast.success("Impersonation session ended");
    },
    onError: (e) => toast.error(e.message),
  });

  const entityTypes: { value: string; label: string }[] = [
    { value: "deal", label: "Deal" },
    { value: "loan", label: "Loan" },
    { value: "lead", label: "Lead" },
    { value: "fund", label: "Fund" },
    { value: "investor", label: "Investor" },
    { value: "user", label: "User" },
    { value: "tenant", label: "Tenant" },
    { value: "payment", label: "Payment" },
    { value: "document", label: "Document" },
    { value: "platform_config", label: "Platform Config" }, // email/copilot settings changes
  ];

  return (
    <SuperAdminLayout>
      <div className="p-8">
        <div className="mb-8">
          <h1 className="text-2xl font-bold text-white">Support Tools</h1>
          <p className="text-slate-400 text-sm mt-1">Audit log viewer and tenant impersonation for support</p>
        </div>

        <div className="grid grid-cols-3 gap-6 mb-8">
          {/* Impersonation Panel */}
          <Card className="bg-slate-900 border-slate-800">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm text-slate-300 font-medium flex items-center gap-2">
                <UserCheck className="w-4 h-4 text-violet-400" />
                Tenant Impersonation
              </CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-xs text-slate-400 mb-4">
                Start a read-only support session to view a tenant's data for troubleshooting.
                All sessions are logged and audited.
              </p>
              <div className="p-3 rounded-lg bg-amber-900/20 border border-amber-700/30 mb-4">
                <div className="flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-400 flex-shrink-0 mt-0.5" />
                  <p className="text-xs text-amber-300">
                    Impersonation sessions are recorded. Only use for legitimate support purposes.
                  </p>
                </div>
              </div>
              <Button
                onClick={() => setShowImpersonate(true)}
                className="w-full bg-violet-600 hover:bg-violet-700"
              >
                <Shield className="w-4 h-4 mr-2" /> Start Session
              </Button>

              {/* Recent Sessions */}
              {impersonationSessions && impersonationSessions.length > 0 && (
                <div className="mt-4 border-t border-slate-800 pt-4">
                  <p className="text-xs text-slate-400 mb-2 font-medium">Recent Sessions</p>
                  <div className="space-y-2">
                    {impersonationSessions.slice(0, 3).map((session) => (
                      <div key={session.id} className="flex items-center justify-between py-1.5 border-b border-slate-800/50 last:border-0">
                        <div>
                          <p className="text-xs text-slate-300">{session.tenantName ?? `Tenant ${session.targetTenantId}`}</p>
                          <p className="text-xs text-slate-500">
                            {session.startedAt ? formatDistanceToNow(new Date(session.startedAt), { addSuffix: true }) : ""}
                          </p>
                        </div>
                        {!session.endedAt ? (
                          <Button
                            size="sm"
                            variant="ghost"
                            className="text-red-400 hover:text-red-300 h-6 px-2 text-xs"
                            onClick={() => endImpersonationMutation.mutate({ sessionId: session.id })}
                          >
                            End
                          </Button>
                        ) : (
                          <Badge variant="outline" className="text-[10px] border-slate-700 text-slate-500">Ended</Badge>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Audit Log */}
          <div className="col-span-2">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-medium text-slate-300 flex items-center gap-2">
                <History className="w-4 h-4 text-slate-400" />
                Platform Audit Log
              </h2>
              <div className="flex gap-2">
                <Input
                  placeholder="Tenant ID..."
                  value={auditTenantId}
                  onChange={e => { setAuditTenantId(e.target.value); setAuditPage(1); }}
                  className="w-28 h-8 bg-slate-900 border-slate-700 text-white text-xs"
                />
                <Select value={auditEntityType || "all"} onValueChange={v => { setAuditEntityType(v === "all" ? "" : v); setAuditPage(1); }}>
                  <SelectTrigger className="w-32 h-8 bg-slate-900 border-slate-700 text-white text-xs">
                    <SelectValue placeholder="Entity" />
                  </SelectTrigger>
                  <SelectContent className="bg-slate-900 border-slate-700">
                    <SelectItem value="all">All Types</SelectItem>
                    {entityTypes.map(t => (
                      <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <Card className="bg-slate-900 border-slate-800">
              <CardContent className="p-0">
                {auditLoading ? (
                  <div className="p-8 text-center text-slate-400">Loading audit log...</div>
                ) : !auditData?.rows || auditData.rows.length === 0 ? (
                  <div className="p-8 text-center text-slate-400">
                    <Search className="w-8 h-8 mx-auto mb-2 opacity-30" />
                    <p>No audit entries found</p>
                  </div>
                ) : (
                  <>
                    <div className="divide-y divide-slate-800">
                      {auditData.rows.map((entry) => (
                        <div key={entry.id} className="flex items-center gap-4 px-5 py-3 hover:bg-slate-800/30">
                          <div className="w-1.5 h-1.5 rounded-full bg-violet-500 flex-shrink-0" />
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-sm text-white font-medium">
                                {entry.userName ?? `User ${entry.userId}`}
                              </span>
                              <Badge variant="outline" className="text-[10px] px-1.5 border-slate-700 text-slate-400 capitalize">
                                {entry.entityType}
                              </Badge>
                              <span className="text-xs text-slate-300">{entry.action}</span>
                            </div>
                            <div className="flex items-center gap-3 mt-0.5">
                              <span className="text-xs text-slate-500">
                                Tenant: {entry.tenantName ?? entry.tenantId}
                              </span>
                              {entry.entityId && (
                                <span className="text-xs text-slate-500">ID: {entry.entityId}</span>
                              )}
                              {entry.ipAddress && (
                                <span className="text-xs text-slate-500">{entry.ipAddress}</span>
                              )}
                            </div>
                          </div>
                          <span className="text-xs text-slate-500 flex-shrink-0">
                            {entry.createdAt ? format(new Date(entry.createdAt), "MMM d, HH:mm") : ""}
                          </span>
                        </div>
                      ))}
                    </div>
                    {auditData.total > 30 && (
                      <div className="flex items-center justify-between px-5 py-3 border-t border-slate-800">
                        <p className="text-xs text-slate-400">
                          {(auditPage - 1) * 30 + 1}–{Math.min(auditPage * 30, auditData.total)} of {auditData.total}
                        </p>
                        <div className="flex gap-2">
                          <Button size="sm" variant="outline" disabled={auditPage === 1} onClick={() => setAuditPage(p => p - 1)}
                            className="border-slate-700 text-slate-300 h-7">Previous</Button>
                          <Button size="sm" variant="outline" disabled={auditPage * 30 >= auditData.total} onClick={() => setAuditPage(p => p + 1)}
                            className="border-slate-700 text-slate-300 h-7">Next</Button>
                        </div>
                      </div>
                    )}
                  </>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>

      {/* Impersonation Dialog */}
      <Dialog open={showImpersonate} onOpenChange={setShowImpersonate}>
        <DialogContent className="bg-slate-900 border-slate-700 text-white">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Shield className="w-5 h-5 text-violet-400" />
              Start Impersonation Session
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div>
              <Label className="text-slate-300 text-xs">Target Tenant ID</Label>
              <Input
                type="number"
                value={impersonateForm.targetTenantId}
                onChange={e => setImpersonateForm(f => ({ ...f, targetTenantId: e.target.value }))}
                placeholder="e.g. 1"
                className="mt-1 bg-slate-800 border-slate-700 text-white"
              />
            </div>
            <div>
              <Label className="text-slate-300 text-xs">Target User ID (optional)</Label>
              <Input
                type="number"
                value={impersonateForm.targetUserId}
                onChange={e => setImpersonateForm(f => ({ ...f, targetUserId: e.target.value }))}
                placeholder="e.g. 4"
                className="mt-1 bg-slate-800 border-slate-700 text-white"
              />
            </div>
            <div>
              <Label className="text-slate-300 text-xs">Reason (required)</Label>
              <Textarea
                value={impersonateForm.reason}
                onChange={e => setImpersonateForm(f => ({ ...f, reason: e.target.value }))}
                placeholder="Describe the support reason for this session..."
                rows={3}
                className="mt-1 bg-slate-800 border-slate-700 text-white resize-none"
              />
              <p className="text-xs text-slate-500 mt-1">Minimum 10 characters. This is logged and audited.</p>
            </div>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setShowImpersonate(false)} className="text-slate-400">Cancel</Button>
            <Button
              onClick={() => startImpersonationMutation.mutate({
                targetTenantId: Number(impersonateForm.targetTenantId),
                targetUserId: Number(impersonateForm.targetUserId) || 0,
                reason: impersonateForm.reason,
              })}
              disabled={
                !impersonateForm.targetTenantId ||
                impersonateForm.reason.length < 10 ||
                startImpersonationMutation.isPending
              }
              className="bg-violet-600 hover:bg-violet-700"
            >
              Start Session
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </SuperAdminLayout>
  );
}
