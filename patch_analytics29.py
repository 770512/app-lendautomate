with open("client/src/pages/BorrowerPortalAnalytics.tsx", "r") as f:
    content = f.read()

# 1. Add Mail and Send icons to lucide imports
old_icons = "  Users, MessageSquare, FileText, Activity, TrendingUp, TrendingDown,\n  RefreshCw, Download, AlertCircle, CheckCircle2, Clock, BarChart2,"
new_icons = "  Users, MessageSquare, FileText, Activity, TrendingUp, TrendingDown,\n  RefreshCw, Download, AlertCircle, CheckCircle2, Clock, BarChart2, Mail, Send,"
content = content.replace(old_icons, new_icons, 1)

# 2. Add state + mutation for re-engagement after the existing state declarations
old_state_anchor = "  const isLoading = summaryLoading || loginLoading || ticketLoading || docLoading || heatmapLoading || darkLoading;"
new_state = """  const isLoading = summaryLoading || loginLoading || ticketLoading || docLoading || heatmapLoading || darkLoading;
  const [sendingReEngagement, setSendingReEngagement] = useState<number | null>(null);
  const sendReEngagementMutation = trpc.borrower.sendReEngagementEmail.useMutation({
    onSuccess: () => {
      setSendingReEngagement(null);
      // toast is imported via sonner in some files; use alert as fallback
      alert("Re-engagement email sent successfully.");
    },
    onError: (err: any) => {
      setSendingReEngagement(null);
      alert(err?.message ?? "Failed to send email.");
    },
  });"""
content = content.replace(old_state_anchor, new_state, 1)

# 3. Add "Actions" column header to the dark borrowers table
old_header = '                    <th className="text-left text-slate-400 font-medium py-2">Days Inactive</th>'
new_header = '                    <th className="text-left text-slate-400 font-medium py-2">Days Inactive</th>\n                    <th className="text-right text-slate-400 font-medium py-2">Action</th>'
content = content.replace(old_header, new_header, 1)

# 4. Add the action cell to each dark borrower row
old_row_end = '''                      <td className="py-2">
                        <Badge className={`text-xs border ${b.daysInactive > 60 ? "bg-red-500/20 text-red-300 border-red-500/30" : b.daysInactive > 30 ? "bg-amber-500/20 text-amber-300 border-amber-500/30" : "bg-slate-500/20 text-slate-300 border-slate-500/30"}`}>
                          {b.daysInactive != null ? `${b.daysInactive}d` : "Never logged in"}
                        </Badge>
                      </td>
                    </tr>'''

new_row_end = '''                      <td className="py-2">
                        <Badge className={`text-xs border ${b.daysInactive > 60 ? "bg-red-500/20 text-red-300 border-red-500/30" : b.daysInactive > 30 ? "bg-amber-500/20 text-amber-300 border-amber-500/30" : "bg-slate-500/20 text-slate-300 border-slate-500/30"}`}>
                          {b.daysInactive != null ? `${b.daysInactive}d` : "Never logged in"}
                        </Badge>
                      </td>
                      <td className="py-2 text-right">
                        {b.email ? (
                          <Button
                            size="sm"
                            variant="outline"
                            className="border-slate-600 text-slate-300 hover:bg-slate-700 hover:text-white h-7 text-xs"
                            disabled={sendingReEngagement === b.loanId || !b.email}
                            onClick={() => {
                              setSendingReEngagement(b.loanId);
                              sendReEngagementMutation.mutate({
                                tenantId: summary?.tenantId ?? 0,
                                loanId: b.loanId,
                                borrowerEmail: b.email,
                                borrowerName: b.borrowerName,
                                portalUrl: `${window.location.origin}/borrower/login`,
                              });
                            }}
                          >
                            {sendingReEngagement === b.loanId ? (
                              <><RefreshCw className="h-3 w-3 mr-1 animate-spin" />Sending…</>
                            ) : (
                              <><Send className="h-3 w-3 mr-1" />Re-engage</>
                            )}
                          </Button>
                        ) : (
                          <span className="text-slate-600 text-xs">No email</span>
                        )}
                      </td>
                    </tr>'''

content = content.replace(old_row_end, new_row_end, 1)

with open("client/src/pages/BorrowerPortalAnalytics.tsx", "w") as f:
    f.write(content)
print("Done — Re-engagement button added to BorrowerPortalAnalytics.tsx")
