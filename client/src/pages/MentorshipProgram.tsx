import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { Users, Calendar, Star, TrendingUp, Award, Plus, Download, RefreshCw, AlertCircle } from 'lucide-react';
import { trpc } from '@/lib/trpc';
import { useLocalAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';
import { PageHelpButton } from "@/components/PageHelpButton";

function statusColor(status: string) {
  const map: Record<string, string> = {
    active: 'bg-green-100 text-green-700',
    completed: 'bg-blue-100 text-blue-700',
    paused: 'bg-yellow-100 text-yellow-700',
    cancelled: 'bg-red-100 text-red-700',
  };
  return map[status] || 'bg-gray-100 text-gray-600';
}

export function MentorshipProgram() {
  const { localUser } = useLocalAuth();
  const tenantId = localUser?.tenantId ?? 1;
  const officerId = localUser?.id ?? 1;

  const [selectedProgramId, setSelectedProgramId] = useState<number | null>(null);
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [showSessionDialog, setShowSessionDialog] = useState(false);

  // Create program form state
  const [newProgram, setNewProgram] = useState({
    mentorId: '',
    menteeId: '',
    focusArea: '',
    expectedDuration: '90',
  });

  // Create session form state
  const [newSession, setNewSession] = useState({
    topic: '',
    duration: '60',
    notes: '',
    // Default to 24 hours from now so the reminder cron will fire for new sessions
    sessionDate: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().slice(0, 16),
  });

  // ── tRPC queries ──────────────────────────────────────────────────────────
  const { data: programsData, isLoading: loadingPrograms, refetch: refetchPrograms } =
    trpc.mentorship.getMentorshipPrograms.useQuery({ tenantId });

  const { data: metricsData, isLoading: loadingMetrics } =
    trpc.mentorship.getMentorshipMetrics.useQuery({ tenantId });

  const { data: programDetails, isLoading: loadingDetails } =
    trpc.mentorship.getMentorshipProgramDetails.useQuery(
      { programId: selectedProgramId! },
      { enabled: !!selectedProgramId }
    );

  const { data: matchingData } =
    trpc.mentorship.getMentorshipMatchingRecommendations.useQuery(
      { tenantId, menteeId: officerId },
      { enabled: !!officerId }
    );

  const { data: exportData } =
    trpc.mentorship.exportMentorshipReport.useQuery({ tenantId });

  // ── mutations ─────────────────────────────────────────────────────────────
  const utils = trpc.useUtils();

  const createProgram = trpc.mentorship.createMentorshipProgram.useMutation({
    onSuccess: () => {
      toast.success('Mentorship program has been started.');
      setShowCreateDialog(false);
      setNewProgram({ mentorId: '', menteeId: '', focusArea: '', expectedDuration: '90' });
      utils.mentorship.getMentorshipPrograms.invalidate({ tenantId });
      utils.mentorship.getMentorshipMetrics.invalidate({ tenantId });
    },
    onError: (err) => toast.error(err.message),
  });

  const createSession = trpc.mentorship.createMentorshipSession.useMutation({
    onSuccess: () => {
      toast.success('Mentorship session has been recorded.');
      setShowSessionDialog(false);
      setNewSession({ topic: '', duration: '60', notes: '' });
      if (selectedProgramId) {
        utils.mentorship.getMentorshipProgramDetails.invalidate({ programId: selectedProgramId });
      }
    },
    onError: (err) => toast.error(err.message),
  });

  const updateStatus = trpc.mentorship.updateProgramStatus.useMutation({
    onSuccess: () => {
      utils.mentorship.getMentorshipPrograms.invalidate({ tenantId });
      utils.mentorship.getMentorshipMetrics.invalidate({ tenantId });
    },
  });

  // ── derived data ──────────────────────────────────────────────────────────
  const programs = programsData?.programs ?? [];
  const metrics = metricsData;
  const recommendations = matchingData?.potentialMentors ?? [];
  const focusAreas = matchingData?.recommendedFocusAreas ?? [];

  function handleExportCSV() {
    if (!exportData?.csv) return;
    const blob = new Blob([exportData.csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = exportData.filename;
    a.click();
    URL.revokeObjectURL(url);
  }

  // Chart data for sessions per program
  const sessionChartData = programs.map(p => ({
    name: `P${p.id}`,
    knowledgeScore: p.knowledgeTransferScore ?? 0,
  }));

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center justify-between gap-2">
            <h1 className="text-3xl font-bold">Peer Learning & Mentorship Program</h1>
            <PageHelpButton />
          </div>
          <p className="text-muted-foreground mt-1">
            Structured mentorship matching with session tracking and knowledge transfer metrics
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={handleExportCSV}>
            <Download className="w-4 h-4 mr-2" /> Export CSV
          </Button>
          <Button onClick={() => setShowCreateDialog(true)}>
            <Plus className="w-4 h-4 mr-2" /> New Program
          </Button>
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card>
          <CardContent className="pt-4 text-center">
            <div className="text-3xl font-bold text-blue-600">{metrics?.totalPrograms ?? 0}</div>
            <div className="text-sm text-muted-foreground mt-1">Total Programs</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 text-center">
            <div className="text-3xl font-bold text-green-600">{metrics?.activePrograms ?? 0}</div>
            <div className="text-sm text-muted-foreground mt-1">Active Programs</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 text-center">
            <div className="text-3xl font-bold text-purple-600">{metrics?.completedPrograms ?? 0}</div>
            <div className="text-sm text-muted-foreground mt-1">Completed</div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="pt-4 text-center">
            <div className="text-3xl font-bold text-yellow-600">
              {metrics?.averageKnowledgeTransfer?.toFixed(0) ?? '—'}%
            </div>
            <div className="text-sm text-muted-foreground mt-1">Avg Knowledge Transfer</div>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="programs" className="space-y-4">
        <TabsList className="grid w-full grid-cols-4">
          <TabsTrigger value="programs">Programs</TabsTrigger>
          <TabsTrigger value="matching">Matching</TabsTrigger>
          <TabsTrigger value="metrics">Metrics</TabsTrigger>
          <TabsTrigger value="sessions">Sessions</TabsTrigger>
        </TabsList>

        {/* ── Programs Tab ──────────────────────────────────────────────── */}
        <TabsContent value="programs" className="space-y-4">
          {loadingPrograms ? (
            <div className="flex items-center justify-center h-32 text-muted-foreground">
              <RefreshCw className="w-5 h-5 animate-spin mr-2" /> Loading programs…
            </div>
          ) : programs.length === 0 ? (
            <Card>
              <CardContent className="pt-8 pb-8 text-center text-muted-foreground">
                <Users className="w-12 h-12 mx-auto mb-3 opacity-40" />
                <p>No mentorship programs yet.</p>
                <Button className="mt-4" onClick={() => setShowCreateDialog(true)}>
                  <Plus className="w-4 h-4 mr-2" /> Create First Program
                </Button>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-3">
              {programs.map((program) => (
                <Card
                  key={program.id}
                  className={`cursor-pointer transition-shadow hover:shadow-md ${selectedProgramId === program.id ? 'ring-2 ring-blue-500' : ''}`}
                  onClick={() => setSelectedProgramId(program.id === selectedProgramId ? null : program.id)}
                >
                  <CardHeader className="pb-3">
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <CardTitle className="flex items-center gap-2 text-base">
                          <Users className="w-4 h-4" />
                          Mentor #{program.mentorId} → Mentee #{program.menteeId}
                        </CardTitle>
                        <CardDescription>{program.focusArea}</CardDescription>
                      </div>
                      <Badge className={statusColor(program.status ?? 'active')}>
                        {(program.status ?? 'active').toUpperCase()}
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
                      <div>
                        <div className="text-muted-foreground">Start Date</div>
                        <div className="font-medium">
                          {program.startDate ? new Date(program.startDate).toLocaleDateString() : '—'}
                        </div>
                      </div>
                      <div>
                        <div className="text-muted-foreground">Duration</div>
                        <div className="font-medium">{program.expectedDuration ?? '—'} days</div>
                      </div>
                      <div>
                        <div className="text-muted-foreground">Knowledge Transfer</div>
                        <div className="font-medium flex items-center gap-1">
                          <Star className="w-3 h-3 fill-yellow-400 text-yellow-400" />
                          {program.knowledgeTransferScore != null
                            ? `${program.knowledgeTransferScore}%`
                            : '—'}
                        </div>
                      </div>
                      <div className="flex items-end gap-2">
                        {program.status === 'active' && (
                          <>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedProgramId(program.id);
                                setShowSessionDialog(true);
                              }}
                            >
                              Log Session
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={(e) => {
                                e.stopPropagation();
                                updateStatus.mutate({ programId: program.id, status: 'completed', endDate: new Date() });
                              }}
                            >
                              Complete
                            </Button>
                          </>
                        )}
                      </div>
                    </div>

                    {/* Expanded session list */}
                    {selectedProgramId === program.id && (
                      <div className="mt-4 border-t pt-4">
                        {loadingDetails ? (
                          <div className="text-sm text-muted-foreground">Loading sessions…</div>
                        ) : programDetails?.sessions?.length === 0 ? (
                          <div className="text-sm text-muted-foreground">No sessions logged yet.</div>
                        ) : (
                          <div className="space-y-2">
                            <div className="text-sm font-medium">Sessions ({programDetails?.sessionCount ?? 0})</div>
                            {programDetails?.sessions?.map((s) => (
                              <div key={s.id} className="bg-muted/40 rounded p-2 text-sm">
                                <div className="flex justify-between">
                                  <span className="font-medium">{s.topic}</span>
                                  <span className="text-muted-foreground">{s.duration} min</span>
                                </div>
                                <div className="text-muted-foreground text-xs mt-0.5">
                                  {s.sessionDate ? new Date(s.sessionDate).toLocaleDateString() : '—'}
                                  {s.knowledgeTransferScore != null && ` · KT: ${s.knowledgeTransferScore}%`}
                                </div>
                                {s.notes && <div className="text-xs mt-1 text-muted-foreground">{s.notes}</div>}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        {/* ── Matching Tab ──────────────────────────────────────────────── */}
        <TabsContent value="matching" className="space-y-4">
          {/* Find a Mentor hero card */}
          <Card className="border-blue-200 bg-blue-50/40">
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <Award className="w-5 h-5 text-blue-600" />
                    Find a Mentor
                  </CardTitle>
                  <CardDescription className="mt-1">
                    AI-matched mentors based on your skill gaps and their top-performer scores
                  </CardDescription>
                </div>
                {focusAreas.length > 0 && (
                  <div className="hidden md:flex flex-wrap gap-1 justify-end max-w-xs">
                    {focusAreas.map((area: string, i: number) => (
                      <span
                        key={i}
                        className="text-xs px-2 py-0.5 rounded-full bg-amber-100 text-amber-700 border border-amber-200 capitalize"
                      >
                        Gap: {area.replace(/_/g, ' ')}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              {recommendations.length === 0 ? (
                <div className="text-center py-8">
                  <Users className="w-10 h-10 mx-auto text-muted-foreground mb-2" />
                  <p className="text-muted-foreground text-sm">No recommendations yet.</p>
                  <p className="text-xs text-muted-foreground mt-1">Seed performance metrics first so the matching algorithm can identify skill gaps.</p>
                </div>
              ) : (
                recommendations.map((rec, idx) => {
                  const scorePercent = Math.round(rec.matchScore * 100);
                  const scoreColor =
                    scorePercent >= 95 ? 'bg-green-500' :
                    scorePercent >= 85 ? 'bg-blue-500' : 'bg-amber-400';
                  const badgeColor =
                    scorePercent >= 95 ? 'bg-green-100 text-green-700 border-green-200' :
                    scorePercent >= 85 ? 'bg-blue-100 text-blue-700 border-blue-200' : 'bg-amber-100 text-amber-700 border-amber-200';
                  const rankLabel = idx === 0 ? 'Best Match' : idx === 1 ? 'Strong Match' : 'Good Match';

                  return (
                    <div key={rec.mentorId} className="bg-white border rounded-xl p-4 shadow-sm">
                      <div className="flex items-start justify-between mb-3">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-400 to-indigo-600 flex items-center justify-center text-white font-bold text-sm">
                            {rec.name.charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <h3 className="font-semibold">{rec.name}</h3>
                            <p className="text-xs text-muted-foreground capitalize">
                              Specialises in {rec.specialization?.replace(/_/g, ' ')}
                            </p>
                          </div>
                        </div>
                        <div className="text-right">
                          <div className={`text-xl font-bold ${scorePercent >= 95 ? 'text-green-600' : scorePercent >= 85 ? 'text-blue-600' : 'text-amber-600'}`}>
                            {scorePercent}%
                          </div>
                          <span className={`text-xs px-2 py-0.5 rounded-full border ${badgeColor}`}>{rankLabel}</span>
                        </div>
                      </div>

                      {/* Compatibility score bar */}
                      <div className="mb-3">
                        <div className="flex justify-between text-xs text-muted-foreground mb-1">
                          <span>Compatibility</span>
                          <span>{scorePercent}%</span>
                        </div>
                        <div className="bg-muted rounded-full h-2">
                          <div
                            className={`${scoreColor} h-2 rounded-full`}
                            style={{ width: `${scorePercent}%` }}
                          />
                        </div>
                      </div>

                      {/* Skill-gap tags */}
                      {focusAreas.length > 0 && (
                        <div className="flex flex-wrap gap-1 mb-3">
                          {focusAreas.slice(0, 3).map((area: string, i: number) => (
                            <span
                              key={i}
                              className="text-xs px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-100 capitalize"
                            >
                              {area.replace(/_/g, ' ')}
                            </span>
                          ))}
                        </div>
                      )}

                      <Button
                        size="sm"
                        className="w-full"
                        onClick={() => {
                          setNewProgram(p => ({
                            ...p,
                            mentorId: String(rec.mentorId),
                            focusArea: rec.specialization ?? '',
                          }));
                          setShowCreateDialog(true);
                        }}
                      >
                        <Plus className="w-3 h-3 mr-1" /> Request Mentorship
                      </Button>
                    </div>
                  );
                })
              )}
            </CardContent>
          </Card>

          {/* Focus areas summary */}
          {focusAreas.length > 0 && (
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Your Skill Gaps</CardTitle>
                <CardDescription>Areas where you score below the 85th percentile</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
                  {focusAreas.map((area: string, i: number) => (
                    <div key={i} className="flex items-center gap-2 p-3 bg-amber-50 border border-amber-100 rounded-lg">
                      <AlertCircle className="w-4 h-4 text-amber-500 shrink-0" />
                      <span className="text-sm capitalize font-medium">{area.replace(/_/g, ' ')}</span>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        {/* ── Metrics Tab ───────────────────────────────────────────────── */}
        <TabsContent value="metrics" className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Card>
              <CardHeader>
                <CardTitle>Key Mentorship Metrics</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {[
                  { label: 'Total Sessions', value: metrics?.totalSessions ?? 0, icon: Calendar },
                  { label: 'Total Duration', value: `${metrics?.totalDuration ?? 0} min`, icon: TrendingUp },
                  { label: 'Avg Session Duration', value: `${(metrics?.averageSessionDuration ?? 0).toFixed(0)} min`, icon: Clock },
                  { label: 'Avg Knowledge Transfer', value: `${(metrics?.averageKnowledgeTransfer ?? 0).toFixed(1)}%`, icon: Star },
                ].map(({ label, value, icon: Icon }) => (
                  <div key={label} className="flex items-center justify-between border rounded p-3">
                    <div className="flex items-center gap-2">
                      <Icon className="w-4 h-4 text-muted-foreground" />
                      <span className="text-sm">{label}</span>
                    </div>
                    <span className="font-semibold">{value}</span>
                  </div>
                ))}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Mentorship ROI</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex items-center justify-between border rounded p-3">
                  <div className="flex items-center gap-2">
                    <TrendingUp className="w-4 h-4 text-green-500" />
                    <span className="text-sm">Estimated Productivity Gain</span>
                  </div>
                  <span className="font-semibold text-green-600">
                    {metrics?.mentorshipROI?.estimatedProductivityGain ?? 0}%
                  </span>
                </div>
                <div className="flex items-center justify-between border rounded p-3">
                  <div className="flex items-center gap-2">
                    <Award className="w-4 h-4 text-blue-500" />
                    <span className="text-sm">Estimated Cost Savings</span>
                  </div>
                  <span className="font-semibold text-blue-600">
                    ${(metrics?.mentorshipROI?.estimatedCostSavings ?? 0).toLocaleString()}
                  </span>
                </div>
              </CardContent>
            </Card>
          </div>

          {sessionChartData.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>Knowledge Transfer by Program</CardTitle>
              </CardHeader>
              <CardContent>
                <ResponsiveContainer width="100%" height={220}>
                  <BarChart data={sessionChartData}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="name" />
                    <YAxis domain={[0, 100]} />
                    <Tooltip />
                    <Bar dataKey="knowledgeScore" fill="#3b82f6" name="Knowledge Transfer %" />
                  </BarChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          )}
        </TabsContent>

        {/* ── Sessions Tab ──────────────────────────────────────────────── */}
        <TabsContent value="sessions" className="space-y-4">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle>Session Log</CardTitle>
                  <CardDescription>Select a program above to view its sessions, or log a new session</CardDescription>
                </div>
                {selectedProgramId && (
                  <Button size="sm" onClick={() => setShowSessionDialog(true)}>
                    <Plus className="w-4 h-4 mr-2" /> Log Session
                  </Button>
                )}
              </div>
            </CardHeader>
            <CardContent>
              {!selectedProgramId ? (
                <div className="text-center py-8 text-muted-foreground">
                  <Calendar className="w-10 h-10 mx-auto mb-2 opacity-40" />
                  <p>Select a program from the Programs tab to view sessions.</p>
                </div>
              ) : loadingDetails ? (
                <div className="text-muted-foreground text-sm">Loading sessions…</div>
              ) : (programDetails?.sessions?.length ?? 0) === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <p>No sessions logged for this program yet.</p>
                  <Button className="mt-3" size="sm" onClick={() => setShowSessionDialog(true)}>
                    <Plus className="w-4 h-4 mr-1" /> Log First Session
                  </Button>
                </div>
              ) : (
                <div className="space-y-3">
                  {programDetails?.sessions?.map((s) => (
                    <div key={s.id} className="border rounded-lg p-3">
                      <div className="flex items-center justify-between">
                        <span className="font-medium">{s.topic}</span>
                        <span className="text-sm text-muted-foreground">{s.duration} min</span>
                      </div>
                      <div className="text-sm text-muted-foreground mt-1">
                        {s.sessionDate ? new Date(s.sessionDate).toLocaleDateString() : '—'}
                        {s.knowledgeTransferScore != null && (
                          <span className="ml-2 text-yellow-600">KT: {s.knowledgeTransferScore}%</span>
                        )}
                      </div>
                      {s.notes && <div className="text-xs text-muted-foreground mt-1">{s.notes}</div>}
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* ── Create Program Dialog ────────────────────────────────────────── */}
      <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create Mentorship Program</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label>Mentor ID</Label>
                <Input
                  type="number"
                  value={newProgram.mentorId}
                  onChange={e => setNewProgram(p => ({ ...p, mentorId: e.target.value }))}
                  placeholder="Mentor user ID"
                />
              </div>
              <div>
                <Label>Mentee ID</Label>
                <Input
                  type="number"
                  value={newProgram.menteeId}
                  onChange={e => setNewProgram(p => ({ ...p, menteeId: e.target.value }))}
                  placeholder="Mentee user ID"
                />
              </div>
            </div>
            <div>
              <Label>Focus Area</Label>
              <Input
                value={newProgram.focusArea}
                onChange={e => setNewProgram(p => ({ ...p, focusArea: e.target.value }))}
                placeholder="e.g., Quality Improvement"
              />
            </div>
            <div>
              <Label>Expected Duration (days)</Label>
              <Input
                type="number"
                value={newProgram.expectedDuration}
                onChange={e => setNewProgram(p => ({ ...p, expectedDuration: e.target.value }))}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowCreateDialog(false)}>Cancel</Button>
            <Button
              onClick={() =>
                createProgram.mutate({
                  tenantId,
                  mentorId: parseInt(newProgram.mentorId),
                  menteeId: parseInt(newProgram.menteeId),
                  focusArea: newProgram.focusArea,
                  expectedDuration: parseInt(newProgram.expectedDuration),
                })
              }
              disabled={createProgram.isPending || !newProgram.mentorId || !newProgram.menteeId || !newProgram.focusArea}
            >
              {createProgram.isPending ? 'Creating…' : 'Create Program'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ── Log Session Dialog ───────────────────────────────────────────── */}
      <Dialog open={showSessionDialog} onOpenChange={setShowSessionDialog}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Log Mentorship Session</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div>
              <Label>Topic</Label>
              <Input
                value={newSession.topic}
                onChange={e => setNewSession(s => ({ ...s, topic: e.target.value }))}
                placeholder="Session topic"
              />
            </div>
            <div>
              <Label>Session Date &amp; Time</Label>
              <Input
                type="datetime-local"
                value={newSession.sessionDate}
                onChange={e => setNewSession(s => ({ ...s, sessionDate: e.target.value }))}
              />
              <p className="text-xs text-muted-foreground mt-1">
                A 24-hour reminder will be sent automatically to both mentor and mentee.
              </p>
            </div>
            <div>
              <Label>Duration (minutes)</Label>
              <Input
                type="number"
                value={newSession.duration}
                onChange={e => setNewSession(s => ({ ...s, duration: e.target.value }))}
              />
            </div>
            <div>
              <Label>Notes (optional)</Label>
              <Input
                value={newSession.notes}
                onChange={e => setNewSession(s => ({ ...s, notes: e.target.value }))}
                placeholder="Session notes"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowSessionDialog(false)}>Cancel</Button>
            <Button
              onClick={() => {
                if (!selectedProgramId) return;
                createSession.mutate({
                  programId: selectedProgramId,
                  sessionDate: newSession.sessionDate
                    ? new Date(newSession.sessionDate)
                    : new Date(),
                  duration: parseInt(newSession.duration),
                  topic: newSession.topic,
                  notes: newSession.notes || undefined,
                });
              }}
              disabled={createSession.isPending || !newSession.topic}
            >
              {createSession.isPending ? 'Saving…' : 'Schedule Session'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// Needed for the metrics tab icon
function Clock({ className }: { className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <circle cx="12" cy="12" r="10" />
      <polyline points="12 6 12 12 16 14" />
    </svg>
  );
}
