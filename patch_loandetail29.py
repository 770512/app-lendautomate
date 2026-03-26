with open("client/src/pages/LoanDetail.tsx", "r") as f:
    content = f.read()

# 1. Add CreditCard to lucide-react imports
old_icons = "  ArrowLeft, DollarSign, Calendar, TrendingDown, AlertTriangle,\n  Plus, RotateCcw, Ban, CheckCircle, FileText, BarChart2, CalendarPlus, Link2,\n  ClipboardList, Receipt, CheckCircle2, Clock, Mail, Upload, ThumbsUp, ThumbsDown, Eye, ExternalLink, ShieldCheck, ShieldAlert,"
new_icons = "  ArrowLeft, DollarSign, Calendar, TrendingDown, AlertTriangle,\n  Plus, RotateCcw, Ban, CheckCircle, FileText, BarChart2, CalendarPlus, Link2,\n  ClipboardList, Receipt, CheckCircle2, Clock, Mail, Upload, ThumbsUp, ThumbsDown, Eye, ExternalLink, ShieldCheck, ShieldAlert, CreditCard, MessageSquare,"
content = content.replace(old_icons, new_icons, 1)

# 2. Add the Payment Requests query and mutation after the modifications query
old_anchor = "  const { data: modificationHistory = [] } = trpc.loanModifications.getModificationHistory.useQuery("
new_anchor = """  const { data: modificationHistory = [] } = trpc.loanModifications.getModificationHistory.useQuery("""

# Add state + query for payment requests after the modifications query line block
payment_req_code = """
  // Batch 29: Payment Requests tab state
  const [payReqReviewOpen, setPayReqReviewOpen] = useState(false);
  const [selectedPayReq, setSelectedPayReq] = useState<any>(null);
  const [payReqNote, setPayReqNote] = useState("");
  const { data: paymentRequestsData, refetch: refetchPaymentRequests } = trpc.borrower.getPaymentRequests.useQuery(
    { tenantId: loan?.tenantId ?? 0, loanId: loanId },
    { enabled: loanId > 0 }
  );
  const reviewPaymentRequestMutation = trpc.borrower.reviewPaymentRequest.useMutation({
    onSuccess: () => {
      toast.success("Payment request updated");
      setPayReqReviewOpen(false);
      setSelectedPayReq(null);
      setPayReqNote("");
      refetchPaymentRequests();
    },
    onError: (err) => toast.error(err.message ?? "Failed to update request"),
  });
"""

# Insert after the last query block before the return statement
# Find the payoffEmailPreview query block end and insert after it
old_insert_anchor = "  const { data: payoffEmailPreview, isFetching: previewLoading } = trpc.servicing.previewPayoffLetterEmail.useQuery("
# Find the line after the payoffEmailPreview block
idx = content.find(old_insert_anchor)
if idx != -1:
    # Find the end of this query block (next blank line or next const)
    block_end = content.find("\n  const ", idx + len(old_insert_anchor))
    if block_end == -1:
        block_end = content.find("\n  if (", idx + len(old_insert_anchor))
    if block_end != -1:
        content = content[:block_end] + payment_req_code + content[block_end:]
        print("Inserted payment request state/query")
    else:
        print("Could not find block end")
else:
    print("Could not find anchor for payment request insertion")

# 3. Add the TabsTrigger for Payment Requests
old_trigger = '          <TabsTrigger value="modifications">Loan Modifications</TabsTrigger>'
new_trigger = '          <TabsTrigger value="modifications">Loan Modifications</TabsTrigger>\n          <TabsTrigger value="payment-requests">Payment Requests ({(paymentRequestsData?.items ?? []).length})</TabsTrigger>'
content = content.replace(old_trigger, new_trigger, 1)

# 4. Add the TabsContent for Payment Requests before the escrow TabsContent
old_escrow_content = '        {/* Sprint 250: Escrow tab content — renders EscrowPanel for this loan */}\n        <TabsContent value="escrow">'
new_payment_req_content = '''        {/* Batch 29: Payment Requests tab */}
        <TabsContent value="payment-requests">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-semibold flex items-center gap-2">
                <CreditCard className="h-5 w-5 text-blue-600" />
                Borrower Payment Requests
              </h3>
              <Badge variant="outline">{(paymentRequestsData?.items ?? []).length} total</Badge>
            </div>
            {(paymentRequestsData?.items ?? []).length === 0 ? (
              <div className="text-center py-12 text-muted-foreground">
                <CreditCard className="h-10 w-10 mx-auto mb-3 opacity-30" />
                <p className="font-medium">No payment requests yet</p>
                <p className="text-sm mt-1">Borrowers can submit payment or plan change requests from their portal.</p>
              </div>
            ) : (
              <div className="rounded-lg border overflow-hidden">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Type</TableHead>
                      <TableHead>Amount</TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead>Submitted</TableHead>
                      <TableHead>Lender Note</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {(paymentRequestsData?.items ?? []).map((req: any) => (
                      <TableRow key={req.id}>
                        <TableCell>
                          <div className="font-medium text-sm capitalize">{req.requestType?.replace(/_/g, " ")}</div>
                          {req.notes && <div className="text-xs text-muted-foreground mt-0.5 max-w-[200px] truncate">{req.notes}</div>}
                        </TableCell>
                        <TableCell className="text-sm">
                          {req.requestedAmount ? `$${Number(req.requestedAmount).toLocaleString()}` : "—"}
                        </TableCell>
                        <TableCell>
                          <Badge variant={
                            req.status === "approved" || req.status === "completed" ? "default" :
                            req.status === "declined" ? "destructive" :
                            req.status === "in_review" ? "secondary" : "outline"
                          } className="capitalize text-xs">
                            {req.status?.replace(/_/g, " ")}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground">
                          {req.createdAt ? new Date(req.createdAt).toLocaleDateString() : "—"}
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground max-w-[180px] truncate">
                          {req.lenderNote ?? "—"}
                        </TableCell>
                        <TableCell className="text-right">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              setSelectedPayReq(req);
                              setPayReqNote(req.lenderNote ?? "");
                              setPayReqReviewOpen(true);
                            }}
                          >
                            <MessageSquare className="h-3.5 w-3.5 mr-1" />
                            Review
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </div>
          {/* Review drawer/dialog */}
          <Dialog open={payReqReviewOpen} onOpenChange={(o) => { setPayReqReviewOpen(o); if (!o) { setSelectedPayReq(null); setPayReqNote(""); } }}>
            <DialogContent className="max-w-lg">
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <CreditCard className="h-5 w-5 text-blue-600" />
                  Review Payment Request
                </DialogTitle>
              </DialogHeader>
              {selectedPayReq && (
                <div className="space-y-4">
                  <div className="bg-slate-50 rounded-lg p-3 space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Type</span>
                      <span className="font-medium capitalize">{selectedPayReq.requestType?.replace(/_/g, " ")}</span>
                    </div>
                    {selectedPayReq.requestedAmount && (
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Amount</span>
                        <span className="font-medium">${Number(selectedPayReq.requestedAmount).toLocaleString()}</span>
                      </div>
                    )}
                    {selectedPayReq.requestedDate && (
                      <div className="flex justify-between">
                        <span className="text-muted-foreground">Requested Date</span>
                        <span className="font-medium">{new Date(selectedPayReq.requestedDate).toLocaleDateString()}</span>
                      </div>
                    )}
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Current Status</span>
                      <Badge variant="outline" className="capitalize text-xs">{selectedPayReq.status?.replace(/_/g, " ")}</Badge>
                    </div>
                    {selectedPayReq.notes && (
                      <div>
                        <span className="text-muted-foreground block mb-1">Borrower Notes</span>
                        <p className="text-foreground bg-white rounded border p-2 text-xs">{selectedPayReq.notes}</p>
                      </div>
                    )}
                  </div>
                  <div className="space-y-2">
                    <Label>Lender Note (optional)</Label>
                    <Textarea
                      value={payReqNote}
                      onChange={(e) => setPayReqNote(e.target.value)}
                      placeholder="Add a note for the borrower or for your records..."
                      rows={3}
                    />
                  </div>
                  <div className="flex gap-2 flex-wrap">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => reviewPaymentRequestMutation.mutate({ requestId: selectedPayReq.id, tenantId: loan.tenantId, action: "in_review", lenderNote: payReqNote || undefined })}
                      disabled={reviewPaymentRequestMutation.isPending}
                    >
                      <Clock className="h-3.5 w-3.5 mr-1" /> Mark In Review
                    </Button>
                    <Button
                      size="sm"
                      className="bg-green-600 hover:bg-green-700 text-white"
                      onClick={() => reviewPaymentRequestMutation.mutate({ requestId: selectedPayReq.id, tenantId: loan.tenantId, action: "approve", lenderNote: payReqNote || undefined })}
                      disabled={reviewPaymentRequestMutation.isPending}
                    >
                      <ThumbsUp className="h-3.5 w-3.5 mr-1" /> Approve
                    </Button>
                    <Button
                      size="sm"
                      variant="destructive"
                      onClick={() => reviewPaymentRequestMutation.mutate({ requestId: selectedPayReq.id, tenantId: loan.tenantId, action: "decline", lenderNote: payReqNote || undefined })}
                      disabled={reviewPaymentRequestMutation.isPending}
                    >
                      <ThumbsDown className="h-3.5 w-3.5 mr-1" /> Decline
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => reviewPaymentRequestMutation.mutate({ requestId: selectedPayReq.id, tenantId: loan.tenantId, action: "complete", lenderNote: payReqNote || undefined })}
                      disabled={reviewPaymentRequestMutation.isPending}
                    >
                      <CheckCircle className="h-3.5 w-3.5 mr-1" /> Mark Complete
                    </Button>
                  </div>
                </div>
              )}
            </DialogContent>
          </Dialog>
        </TabsContent>
        {/* Sprint 250: Escrow tab content — renders EscrowPanel for this loan */}
        <TabsContent value="escrow">'''

content = content.replace(old_escrow_content, new_payment_req_content, 1)

with open("client/src/pages/LoanDetail.tsx", "w") as f:
    f.write(content)
print("Done — Payment Requests tab added to LoanDetail.tsx")
