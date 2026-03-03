import React, { useState } from 'react';
import { format, parseISO } from 'date-fns';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { AlertCircle, Calendar, FileText, Send, Clock, CheckCircle, AlertTriangle } from 'lucide-react';
import { trpc } from '@/lib/trpc';
import { useAuth } from '@/_core/hooks/useAuth';
import { Skeleton } from '@/components/ui/skeleton';
import { HelpModal } from '@/components/HelpModal';
import { HELP_CONTENT } from '@/const/helpContent';

/**
 * AdminStatementGeneration Component
 * 
 * Allows lenders to:
 * 1. Generate investor statements manually or in batch
 * 2. Schedule recurring statement generation
 * 3. Preview statements before sending
 * 4. Send statements to investors via email
 */
export default function AdminStatementGeneration() {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState<'generate' | 'schedule' | 'history'>('generate');
  const [selectedFund, setSelectedFund] = useState('');
  const [statementDate, setStatementDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [periodStart, setPeriodStart] = useState(format(new Date(new Date().getFullYear(), new Date().getMonth(), 1), 'yyyy-MM-dd'));
  const [periodEnd, setPeriodEnd] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [generateForAllInvestors, setGenerateForAllInvestors] = useState(true);
  const [selectedInvestors, setSelectedInvestors] = useState<string[]>([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [scheduleFrequency, setScheduleFrequency] = useState<'monthly' | 'quarterly' | 'annual'>('monthly');
  const [scheduleDay, setScheduleDay] = useState('28');
  const [bulkSendProgress, setBulkSendProgress] = useState(0);
  const [bulkSendTotal, setBulkSendTotal] = useState(0);
  const [isBulkSending, setIsBulkSending] = useState(false);
  const [bulkSendStatus, setBulkSendStatus] = useState<'idle' | 'sending' | 'completed' | 'failed'>('idle');
  const [showEmailPreview, setShowEmailPreview] = useState(false);
  const [previewData, setPreviewData] = useState<any>(null);

  // Fetch funds
  const { data: funds, isLoading: fundsLoading } = trpc.funds.list.useQuery(
    { limit: 100, offset: 0 },
    { enabled: !!user?.id }
  );

  // Fetch investors for selected fund
  const { data: investors, isLoading: investorsLoading } = trpc.investors.listByFund.useQuery(
    { fundId: selectedFund, limit: 100, offset: 0 },
    { enabled: !!selectedFund }
  );

  // Fetch statement schedules
  const { data: schedules, isLoading: schedulesLoading } = trpc.investorReporting.getSchedules.useQuery(
    { fundId: selectedFund || '', limit: 100, offset: 0 },
    { enabled: !!user?.id }
  );

  // Fetch statement history
  const { data: history, isLoading: historyLoading } = trpc.investorReporting.getStatementHistory.useQuery(
    { fundId: selectedFund || '', limit: 50, offset: 0 },
    { enabled: !!user?.id }
  );

  const generateStatementsMutation = trpc.investorReporting.generateStatements.useMutation({
    onSuccess: () => {
      alert('Statements generated successfully!');
      setIsGenerating(false);
    },
    onError: (error) => {
      alert(`Error: ${error.message}`);
      setIsGenerating(false);
    },
  });

  const createScheduleMutation = trpc.investorReporting.createSchedule.useMutation({
    onSuccess: () => {
      alert('Schedule created successfully!');
      setScheduleFrequency('monthly');
      setScheduleDay('28');
    },
    onError: (error) => {
      alert(`Error: ${error.message}`);
    },
  });

  const bulkSendMutation = trpc.statementExport.bulkSendStatements.useMutation({
    onSuccess: (result) => {
      setBulkSendStatus('completed');
      alert(`Successfully sent ${result.successCount} statements. Failed: ${result.failureCount}`);
      setIsBulkSending(false);
      setBulkSendProgress(0);
      setBulkSendTotal(0);
    },
    onError: (error) => {
      setBulkSendStatus('failed');
      alert(`Error: ${error.message}`);
      setIsBulkSending(false);
    },
  });

  const handleBulkSendStatements = async () => {
    if (!selectedFund) {
      alert('Please select a fund');
      return;
    }

    if (!history || history.length === 0) {
      alert('No statements to send');
      return;
    }

    setIsBulkSending(true);
    setBulkSendStatus('sending');
    setBulkSendTotal(history.length);
    setBulkSendProgress(0);

    try {
      // Simulate progress updates
      const progressInterval = setInterval(() => {
        setBulkSendProgress((prev) => {
          if (prev >= history.length - 1) {
            clearInterval(progressInterval);
            return history.length;
          }
          return prev + 1;
        });
      }, 300);

      await bulkSendMutation.mutateAsync({
        fundId: selectedFund,
        statementIds: history.map((h: any) => h.id),
      });
    } catch (error) {
      console.error('Error bulk sending statements:', error);
    }
  };

  const handleGenerateStatements = async () => {
    if (!selectedFund) {
      alert('Please select a fund');
      return;
    }

    setIsGenerating(true);
    try {
      await generateStatementsMutation.mutateAsync({
        fundId: selectedFund,
        statementDate: new Date(statementDate),
        statementPeriodStart: new Date(periodStart),
        statementPeriodEnd: new Date(periodEnd),
        investorIds: generateForAllInvestors ? [] : selectedInvestors,
        sendEmail: false, // Preview first
      });
    } catch (error) {
      console.error('Error generating statements:', error);
    }
  };

  const handleShowEmailPreview = async () => {
    if (!selectedFund || !history || history.length === 0) {
      alert('No statements available for preview');
      return;
    }

    // Get first statement as preview sample
    const sampleStatement = history[0];
    setPreviewData(sampleStatement);
    setShowEmailPreview(true);
  };

  const handleCreateSchedule = async () => {
    if (!selectedFund) {
      alert('Please select a fund');
      return;
    }

    try {
      await createScheduleMutation.mutateAsync({
        fundId: selectedFund,
        frequency: scheduleFrequency,
        dayOfMonth: parseInt(scheduleDay),
        isActive: true,
      });
    } catch (error) {
      console.error('Error creating schedule:', error);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Statement Generation</h1>
          <p className="text-gray-600 mt-2">Generate, schedule, and manage investor statements</p>
        </div>
        <HelpModal
          title={HELP_CONTENT.statementGeneration.title}
          content={HELP_CONTENT.statementGeneration.content}
        />
      </div>

      {/* Fund Selector */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Select Fund</CardTitle>
        </CardHeader>
        <CardContent>
          <Select value={selectedFund} onValueChange={setSelectedFund}>
            <SelectTrigger>
              <SelectValue placeholder="Choose a fund..." />
            </SelectTrigger>
            <SelectContent>
              {fundsLoading ? (
                <div className="p-4">Loading funds...</div>
              ) : funds && funds.length > 0 ? (
                funds.map((fund: any) => (
                  <SelectItem key={fund.id} value={fund.id}>
                    {fund.name} ({fund.investorCount} investors)
                  </SelectItem>
                ))
              ) : (
                <div className="p-4">No funds available</div>
              )}
            </SelectContent>
          </Select>
        </CardContent>
      </Card>

      {/* Tabs */}
      {selectedFund && (
        <Tabs value={activeTab} onValueChange={(value: any) => setActiveTab(value)}>
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="generate">Generate Now</TabsTrigger>
            <TabsTrigger value="schedule">Schedule</TabsTrigger>
            <TabsTrigger value="history">History</TabsTrigger>
          </TabsList>

          {/* Generate Tab */}
          <TabsContent value="generate" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Generate Statements</CardTitle>
                <CardDescription>Create investor statements for the selected period</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                {/* Statement Date */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div>
                    <label className="text-sm font-medium text-gray-700 mb-2 block">Statement Date</label>
                    <Input
                      type="date"
                      value={statementDate}
                      onChange={(e) => setStatementDate(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="text-sm font-medium text-gray-700 mb-2 block">Period Start</label>
                    <Input
                      type="date"
                      value={periodStart}
                      onChange={(e) => setPeriodStart(e.target.value)}
                    />
                  </div>
                  <div>
                    <label className="text-sm font-medium text-gray-700 mb-2 block">Period End</label>
                    <Input
                      type="date"
                      value={periodEnd}
                      onChange={(e) => setPeriodEnd(e.target.value)}
                    />
                  </div>
                </div>

                {/* Investor Selection */}
                <div className="space-y-3">
                  <div className="flex items-center gap-2">
                    <Checkbox
                      id="all-investors"
                      checked={generateForAllInvestors}
                      onCheckedChange={(checked) => {
                        setGenerateForAllInvestors(checked as boolean);
                        if (checked) setSelectedInvestors([]);
                      }}
                    />
                    <label htmlFor="all-investors" className="text-sm font-medium cursor-pointer">
                      Generate for all investors
                    </label>
                  </div>

                  {!generateForAllInvestors && investors && investors.length > 0 && (
                    <div className="bg-gray-50 p-4 rounded-lg space-y-2 max-h-48 overflow-y-auto">
                      {investors.map((investor: any) => (
                        <div key={investor.id} className="flex items-center gap-2">
                          <Checkbox
                            id={`investor-${investor.id}`}
                            checked={selectedInvestors.includes(investor.id)}
                            onCheckedChange={(checked) => {
                              if (checked) {
                                setSelectedInvestors([...selectedInvestors, investor.id]);
                              } else {
                                setSelectedInvestors(selectedInvestors.filter((id) => id !== investor.id));
                              }
                            }}
                          />
                          <label htmlFor={`investor-${investor.id}`} className="text-sm cursor-pointer">
                            {investor.name} ({investor.email})
                          </label>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Preview Section */}
                <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                  <div className="flex gap-2 mb-3">
                    <AlertCircle className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
                    <div>
                      <p className="font-medium text-blue-900">Preview Before Sending</p>
                      <p className="text-sm text-blue-700 mt-1">
                        Statements will be generated and previewed. You can review them before sending to investors.
                      </p>
                    </div>
                  </div>
                </div>

                {/* Progress Bar */}
                {isBulkSending && (
                  <div className="space-y-2">
                    <div className="flex justify-between text-sm">
                      <span className="font-medium">Sending statements...</span>
                      <span className="text-gray-600">{bulkSendProgress} of {bulkSendTotal}</span>
                    </div>
                    <div className="w-full bg-gray-200 rounded-full h-2">
                      <div
                        className="bg-blue-600 h-2 rounded-full transition-all duration-300"
                        style={{
                          width: `${bulkSendTotal > 0 ? (bulkSendProgress / bulkSendTotal) * 100 : 0}%`,
                        }}
                      />
                    </div>
                  </div>
                )}

                {/* Action Buttons */}
                <div className="flex gap-3">
                  <Button
                    onClick={handleGenerateStatements}
                    disabled={isGenerating || !selectedFund}
                    className="flex-1"
                  >
                    <FileText className="w-4 h-4 mr-2" />
                    {isGenerating ? 'Generating...' : 'Generate Statements'}
                  </Button>
                  <Button
                    variant="outline"
                    onClick={handleShowEmailPreview}
                    disabled={!selectedFund || !history || history.length === 0}
                  >
                    <FileText className="w-4 h-4 mr-2" />
                    Preview Email
                  </Button>
                  <Button
                    onClick={handleBulkSendStatements}
                    disabled={isBulkSending || !selectedFund || !history || history.length === 0}
                    className="flex-1"
                  >
                    <Send className="w-4 h-4 mr-2" />
                    {isBulkSending ? `Sending (${bulkSendProgress}/${bulkSendTotal})...` : 'Send to Investors'}
                  </Button>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Schedule Tab */}
          <TabsContent value="schedule" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Recurring Schedules</CardTitle>
                <CardDescription>Set up automatic statement generation</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                {/* Existing Schedules */}
                {schedules && schedules.length > 0 && (
                  <div className="space-y-3 mb-6">
                    <h3 className="font-semibold text-gray-900">Active Schedules</h3>
                    {schedules.map((schedule: any) => (
                      <div key={schedule.id} className="bg-gray-50 p-4 rounded-lg border border-gray-200">
                        <div className="flex justify-between items-start">
                          <div>
                            <p className="font-medium capitalize">{schedule.frequency} on day {schedule.dayOfMonth}</p>
                            <p className="text-sm text-gray-600 mt-1">
                              Last run: {schedule.lastRunAt ? format(parseISO(schedule.lastRunAt), 'MMM dd, yyyy') : 'Never'}
                            </p>
                          </div>
                          <Badge variant={schedule.isActive ? 'default' : 'secondary'}>
                            {schedule.isActive ? 'Active' : 'Inactive'}
                          </Badge>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Create New Schedule */}
                <div className="border-t pt-6">
                  <h3 className="font-semibold text-gray-900 mb-4">Create New Schedule</h3>
                  <div className="space-y-4">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <label className="text-sm font-medium text-gray-700 mb-2 block">Frequency</label>
                        <Select value={scheduleFrequency} onValueChange={(value: any) => setScheduleFrequency(value)}>
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="monthly">Monthly</SelectItem>
                            <SelectItem value="quarterly">Quarterly</SelectItem>
                            <SelectItem value="annual">Annual</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      <div>
                        <label className="text-sm font-medium text-gray-700 mb-2 block">Day of Month</label>
                        <Input
                          type="number"
                          min="1"
                          max="31"
                          value={scheduleDay}
                          onChange={(e) => setScheduleDay(e.target.value)}
                          placeholder="28"
                        />
                      </div>
                    </div>

                    <div className="bg-amber-50 border border-amber-200 rounded-lg p-4">
                      <div className="flex gap-2">
                        <Clock className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
                        <div>
                          <p className="font-medium text-amber-900">Automatic Generation</p>
                          <p className="text-sm text-amber-700 mt-1">
                            Statements will be automatically generated and sent to all investors on the selected day.
                          </p>
                        </div>
                      </div>
                    </div>

                    <Button onClick={handleCreateSchedule} className="w-full">
                      <Clock className="w-4 h-4 mr-2" />
                      Create Schedule
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* History Tab */}
          <TabsContent value="history" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Generation History</CardTitle>
                <CardDescription>View past statement generations</CardDescription>
              </CardHeader>
              <CardContent>
                {historyLoading ? (
                  <div className="space-y-3">
                    {[1, 2, 3].map((i) => (
                      <Skeleton key={i} className="h-16" />
                    ))}
                  </div>
                ) : history && history.length > 0 ? (
                  <div className="space-y-3">
                    {history.map((stmt: any) => (
                      <div key={stmt.id} className="bg-gray-50 p-4 rounded-lg border border-gray-200">
                        <div className="flex justify-between items-start">
                          <div>
                            <p className="font-medium">{format(parseISO(stmt.statementDate), 'MMMM dd, yyyy')}</p>
                            <p className="text-sm text-gray-600 mt-1">
                              Period: {format(parseISO(stmt.statementPeriodStart), 'MMM dd')} -{' '}
                              {format(parseISO(stmt.statementPeriodEnd), 'MMM dd, yyyy')}
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            {stmt.status === 'sent' && (
                              <>
                                <CheckCircle className="w-5 h-5 text-green-600" />
                                <Badge variant="default">Sent</Badge>
                              </>
                            )}
                            {stmt.status === 'viewed' && (
                              <>
                                <CheckCircle className="w-5 h-5 text-blue-600" />
                                <Badge>Viewed</Badge>
                              </>
                            )}
                            {stmt.status === 'draft' && (
                              <>
                                <AlertTriangle className="w-5 h-5 text-amber-600" />
                                <Badge variant="outline">Draft</Badge>
                              </>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-center text-gray-500 py-8">No statements generated yet</p>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      )}

      {/* Email Preview Dialog */}
      <Dialog open={showEmailPreview} onOpenChange={setShowEmailPreview}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Email Preview</DialogTitle>
            <DialogDescription>
              This is how your email will appear to investors
            </DialogDescription>
          </DialogHeader>

          {previewData && (
            <div className="space-y-4">
              {/* Subject Line */}
              <div className="bg-gray-50 p-4 rounded-lg">
                <p className="text-sm text-gray-600 mb-1">Subject:</p>
                <p className="font-medium text-gray-900">
                  Your {previewData.fundName} Statement - {format(parseISO(previewData.statementDate), 'MMM yyyy')}
                </p>
              </div>

              {/* Email Body */}
              <div className="border rounded-lg p-6 bg-white">
                <div className="prose prose-sm max-w-none">
                  <h2>Dear {previewData.investorName},</h2>
                  <p>
                    Please find attached your investment statement for {previewData.fundName} covering the period{' '}
                    {format(parseISO(previewData.statementPeriodStart), 'MMM dd, yyyy')} to{' '}
                    {format(parseISO(previewData.statementPeriodEnd), 'MMM dd, yyyy')}.
                  </p>

                  <h3>Statement Summary</h3>
                  <ul>
                    <li>Capital Contributed: ${previewData.capitalContributed?.toLocaleString('en-US', { maximumFractionDigits: 2 })}</li>
                    <li>Distributions: ${previewData.capitalDistributed?.toLocaleString('en-US', { maximumFractionDigits: 2 })}</li>
                    <li>Current NAV: ${previewData.currentNAV?.toLocaleString('en-US', { maximumFractionDigits: 2 })}</li>
                    <li>Total Return: {previewData.totalReturn?.toFixed(2)}%</li>
                    <li>IRR: {previewData.irr?.toFixed(2)}%</li>
                  </ul>

                  <p>If you have any questions, please contact us.</p>
                  <p>
                    Best regards,<br />
                    Your Lending Team
                  </p>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex gap-2 justify-end">
                <Button variant="outline" onClick={() => setShowEmailPreview(false)}>
                  Close
                </Button>
                <Button onClick={() => setShowEmailPreview(false)}>
                  Looks Good - Send
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
