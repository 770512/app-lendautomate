import { useState } from "react";
import { SuperAdminLayout } from "@/components/SuperAdminLayout";
import { trpc } from "@/lib/trpc";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { Play, CheckCircle2, XCircle, Clock, Loader2, AlertTriangle } from "lucide-react";
import { formatDistanceToNow, format } from "date-fns";

const jobLabels: Record<string, string> = {
  delinquency_check: "Delinquency Check",
  interest_accrual: "Interest Accrual",
  maturity_notice: "Maturity Notice",
  pending_deals_digest: "Pending Deals Digest",
  nav_calculation: "NAV Calculation",
  report_generation: "Report Generation",
  subscription_expiry_check: "Subscription Expiry Check",
};

const statusIcons: Record<string, React.ReactNode> = {
  running: <Loader2 className="w-4 h-4 text-blue-400 animate-spin" />,
  completed: <CheckCircle2 className="w-4 h-4 text-emerald-400" />,
  failed: <XCircle className="w-4 h-4 text-red-400" />,
  skipped: <Clock className="w-4 h-4 text-slate-400" />,
};

const statusColors: Record<string, string> = {
  running: "bg-blue-900/50 text-blue-400 border-blue-700",
  completed: "bg-emerald-900/50 text-emerald-400 border-emerald-700",
  failed: "bg-red-900/50 text-red-400 border-red-700",
  skipped: "bg-slate-800 text-slate-400 border-slate-700",
};

export default function PlatformMonitoring() {
  
  const utils = trpc.useUtils();
  const [statusFilter, setStatusFilter] = useState("all");
  type JobName = "delinquency_check" | "interest_accrual" | "maturity_notice" | "pending_deals_digest" | "nav_calculation" | "report_generation" | "subscription_expiry_check";
  const [selectedJob, setSelectedJob] = useState<JobName>("delinquency_check");

  const { data: jobs, isLoading } = trpc.superAdmin.listJobs.useQuery({
    status: statusFilter !== "all" ? statusFilter as "running" | "completed" | "failed" | "skipped" : undefined,
    limit: 50,
  });

  const triggerMutation = trpc.superAdmin.triggerJob.useMutation({
    onSuccess: (data) => {
      utils.superAdmin.listJobs.invalidate();
      toast.success("Job triggered: " + data.message);
    },
    onError: (e) => toast.error(e.message),
  });

  const expiryCheckMutation = trpc.superAdmin.checkExpiringSubscriptions.useMutation({
    onSuccess: (data) => {
      if (data.expiringCount > 0) {
        toast.warning(`Found ${data.expiringCount} subscription(s) expiring within 7 days. Owner notified.`);
      } else {
        toast.success("No subscriptions expiring within 7 days.");
      }
    },
    onError: (e) => toast.error(e.message),
  });

  const failedCount = jobs?.filter(j => j.status === "failed").length ?? 0;
  const completedCount = jobs?.filter(j => j.status === "completed").length ?? 0;
  const runningCount = jobs?.filter(j => j.status === "running").length ?? 0;

  return (
    <SuperAdminLayout>
      <div className="p-8">
        <div className="mb-8">
          <h1 className="text-2xl font-bold text-white">Platform Monitoring</h1>
          <p className="text-slate-400 text-sm mt-1">System job execution history and manual triggers</p>
        </div>

        {/* Stats Row */}
        <div className="grid grid-cols-4 gap-4 mb-8">
          {[
            { label: "Total Jobs", value: jobs?.length ?? 0, color: "text-white" },
            { label: "Completed", value: completedCount, color: "text-emerald-400" },
            { label: "Failed", value: failedCount, color: "text-red-400" },
            { label: "Running", value: runningCount, color: "text-blue-400" },
          ].map((stat) => (
            <Card key={stat.label} className="bg-slate-900 border-slate-800">
              <CardContent className="pt-5">
                <p className="text-xs text-slate-400 uppercase tracking-wider">{stat.label}</p>
                <p className={`text-3xl font-bold mt-1 ${stat.color}`}>{stat.value}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        <div className="grid grid-cols-3 gap-6">
          {/* Manual Trigger Panel */}
          <Card className="bg-slate-900 border-slate-800">
            <CardHeader className="pb-3">
              <CardTitle className="text-sm text-slate-300 font-medium flex items-center gap-2">
                <Play className="w-4 h-4 text-violet-400" />
                Manual Job Trigger
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                <div>
                  <p className="text-xs text-slate-400 mb-2">Select Job</p>
                  <Select value={selectedJob} onValueChange={(v) => setSelectedJob(v as JobName)}>
                    <SelectTrigger className="bg-slate-800 border-slate-700 text-white">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="bg-slate-800 border-slate-700">
                      {Object.entries(jobLabels).map(([key, label]) => (
                        <SelectItem key={key} value={key}>{label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <Button
                  onClick={() => triggerMutation.mutate({ jobName: selectedJob })}
                  disabled={triggerMutation.isPending}
                  className="w-full bg-violet-600 hover:bg-violet-700"
                >
                  {triggerMutation.isPending ? (
                    <><Loader2 className="w-4 h-4 mr-2 animate-spin" /> Running...</>
                  ) : (
                    <><Play className="w-4 h-4 mr-2" /> Trigger Job</>
                  )}
                </Button>
                <p className="text-xs text-slate-500">
                  Manual triggers run immediately and are logged in the job history below.
                </p>
                <div className="border-t border-slate-800 pt-3 mt-1">
                  <p className="text-xs text-slate-400 mb-2">Quick Actions</p>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => expiryCheckMutation.mutate()}
                    disabled={expiryCheckMutation.isPending}
                    className="w-full border-amber-700/50 text-amber-400 hover:bg-amber-900/20 bg-transparent text-xs"
                  >
                    {expiryCheckMutation.isPending ? (
                      <><Loader2 className="w-3 h-3 mr-1.5 animate-spin" /> Checking...</>
                    ) : (
                      <><AlertTriangle className="w-3 h-3 mr-1.5" /> Check Expiring Subscriptions</>
                    )}
                  </Button>
                </div>
              </div>

              {/* Scheduled Jobs Status */}
              <div className="mt-6 border-t border-slate-800 pt-4">
                <p className="text-xs text-slate-400 mb-3 font-medium uppercase tracking-wider">Scheduled Jobs</p>
                <div className="space-y-2">
                  {[
                    { name: "Delinquency Check", schedule: "Daily midnight", status: "active" },
                    { name: "Interest Accrual", schedule: "Monthly 1st", status: "active" },
                    { name: "Maturity Notices", schedule: "Daily 7:00 AM", status: "active" },
                    { name: "Deals Digest", schedule: "Hourly (weekdays)", status: "active" },
                    { name: "Subscription Expiry", schedule: "Daily 8:00 AM", status: "active" },
                  ].map((job) => (
                    <div key={job.name} className="flex items-center justify-between">
                      <div>
                        <p className="text-xs text-slate-300">{job.name}</p>
                        <p className="text-xs text-slate-500">{job.schedule}</p>
                      </div>
                      <div className="w-2 h-2 rounded-full bg-emerald-500" />
                    </div>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Job History */}
          <div className="col-span-2">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-medium text-slate-300">Job Execution History</h2>
              <Select value={statusFilter} onValueChange={setStatusFilter}>
                <SelectTrigger className="w-36 bg-slate-900 border-slate-700 text-white h-8 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-slate-900 border-slate-700">
                  <SelectItem value="all">All Status</SelectItem>
                  <SelectItem value="completed">Completed</SelectItem>
                  <SelectItem value="failed">Failed</SelectItem>
                  <SelectItem value="running">Running</SelectItem>
                  <SelectItem value="skipped">Skipped</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <Card className="bg-slate-900 border-slate-800">
              <CardContent className="p-0">
                {isLoading ? (
                  <div className="p-8 text-center text-slate-400">Loading jobs...</div>
                ) : !jobs || jobs.length === 0 ? (
                  <div className="p-8 text-center text-slate-400">
                    <AlertTriangle className="w-8 h-8 mx-auto mb-2 opacity-30" />
                    <p>No job history yet. Trigger a job above to get started.</p>
                  </div>
                ) : (
                  <div className="divide-y divide-slate-800">
                    {jobs.map((job) => (
                      <div key={job.id} className="flex items-center gap-4 px-5 py-3.5 hover:bg-slate-800/30 transition-colors">
                        <div className="flex-shrink-0">
                          {statusIcons[job.status] ?? <Clock className="w-4 h-4 text-slate-400" />}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <p className="text-sm font-medium text-white">
                              {jobLabels[job.jobName] ?? job.jobName}
                            </p>
                            <Badge className={`text-[10px] px-1.5 ${statusColors[job.status] ?? ""}`}>
                              {job.status}
                            </Badge>
                            {job.jobType === "manual" && (
                              <Badge variant="outline" className="text-[10px] px-1.5 border-slate-700 text-slate-400">
                                manual
                              </Badge>
                            )}
                          </div>
                          <div className="flex items-center gap-3 mt-0.5">
                            <span className="text-xs text-slate-500">
                              {job.startedAt ? format(new Date(job.startedAt), "MMM d, HH:mm:ss") : "—"}
                            </span>
                            {job.durationMs && (
                              <span className="text-xs text-slate-500">{job.durationMs}ms</span>
                            )}
                            {job.recordsProcessed != null && (
                              <span className="text-xs text-slate-500">{job.recordsProcessed} records</span>
                            )}
                          </div>
                          {job.errorMessage && (
                            <p className="text-xs text-red-400 mt-1 truncate">{job.errorMessage}</p>
                          )}
                        </div>
                        <span className="text-xs text-slate-500 flex-shrink-0">
                          {job.startedAt ? formatDistanceToNow(new Date(job.startedAt), { addSuffix: true }) : ""}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </SuperAdminLayout>
  );
}
