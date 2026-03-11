'use client';
import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Mic,
  MicOff,
  Play,
  Square,
  Download,
  Edit2,
  Trash2,
  Send,
  Volume2,
  Clock,
  CheckCircle,
  AlertCircle,
} from 'lucide-react'
import { useHelpTemplate } from '@/hooks/useHelpTemplate';
import { HelpSection } from '@/components/HelpSection';;

export default function VoiceComplianceReportingUI() {
  const helpTemplate = useHelpTemplate('compliance');
  const [activeTab, setActiveTab] = useState('recording');
  const [isRecording, setIsRecording] = useState(false);
  const [recordingTime, setRecordingTime] = useState(0);

  return (
    <div className="min-h-screen bg-gray-50 p-4 md:p-8">
      {helpTemplate && <HelpSection {...helpTemplate} />}
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center gap-3 mb-4">
            <Mic className="h-8 w-8 text-blue-600" />
            <h1 className="text-3xl font-bold">Voice Compliance Reporting</h1>
          </div>
          <p className="text-gray-600">
            Record violations, remediation notes, and inspection findings hands-free
          </p>
        </div>

        {/* Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="recording">Recording</TabsTrigger>
            <TabsTrigger value="transcriptions">Transcriptions</TabsTrigger>
            <TabsTrigger value="settings">Settings</TabsTrigger>
            <TabsTrigger value="history">History</TabsTrigger>
          </TabsList>

          {/* Recording Tab */}
          <TabsContent value="recording" className="space-y-4">
            <Card className="border-2 border-blue-200 bg-blue-50">
              <CardHeader>
                <CardTitle>Voice Recording Studio</CardTitle>
                <CardDescription>Record compliance violations and notes hands-free</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                {/* Recording Controls */}
                <div className="flex flex-col items-center justify-center py-8">
                  <div className="mb-6">
                    {isRecording ? (
                      <div className="relative w-32 h-32">
                        <div className="absolute inset-0 bg-red-500 rounded-full opacity-20 animate-pulse"></div>
                        <div className="absolute inset-2 bg-red-500 rounded-full opacity-30 animate-pulse" style={{ animationDelay: '0.2s' }}></div>
                        <button
                          onClick={() => setIsRecording(false)}
                          className="absolute inset-0 flex items-center justify-center rounded-full bg-red-600 hover:bg-red-700 text-white transition-colors"
                        >
                          <Square className="h-12 w-12" />
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={() => setIsRecording(true)}
                        className="w-32 h-32 rounded-full bg-blue-600 hover:bg-blue-700 text-white flex items-center justify-center transition-colors shadow-lg"
                      >
                        <Mic className="h-12 w-12" />
                      </button>
                    )}
                  </div>

                  <div className="text-center">
                    <p className="text-2xl font-bold font-mono">
                      {Math.floor(recordingTime / 60)}:{String(recordingTime % 60).padStart(2, '0')}
                    </p>
                    <p className="text-sm text-gray-600 mt-2">
                      {isRecording ? 'Recording in progress...' : 'Click to start recording'}
                    </p>
                  </div>
                </div>

                {/* Recording Type Selection */}
                <div className="border-t pt-6">
                  <p className="font-semibold mb-3">Recording Type</p>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                    {[
                      { type: 'violation', label: 'Violation', icon: '⚠️' },
                      { type: 'remediation', label: 'Remediation', icon: '✓' },
                      { type: 'inspection', label: 'Inspection', icon: '🔍' },
                      { type: 'note', label: 'General Note', icon: '📝' },
                    ].map((item) => (
                      <Button
                        key={item.type}
                        variant="outline"
                        className="flex flex-col items-center justify-center h-20"
                      >
                        <span className="text-2xl mb-1">{item.icon}</span>
                        <span className="text-xs">{item.label}</span>
                      </Button>
                    ))}
                  </div>
                </div>

                {/* Voice Commands */}
                <div className="border-t pt-6">
                  <p className="font-semibold mb-3">Voice Commands</p>
                  <div className="bg-gray-100 rounded-lg p-4">
                    <ul className="space-y-2 text-sm">
                      <li className="flex items-center gap-2">
                        <span className="text-blue-600 font-semibold">Say:</span>
                        "Start violation" - Begin recording a violation
                      </li>
                      <li className="flex items-center gap-2">
                        <span className="text-blue-600 font-semibold">Say:</span>
                        "Create remediation" - Record remediation action
                      </li>
                      <li className="flex items-center gap-2">
                        <span className="text-blue-600 font-semibold">Say:</span>
                        "Save note" - Save current recording
                      </li>
                      <li className="flex items-center gap-2">
                        <span className="text-blue-600 font-semibold">Say:</span>
                        "Cancel" - Discard recording
                      </li>
                    </ul>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Transcriptions Tab */}
          <TabsContent value="transcriptions" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Voice Transcriptions</CardTitle>
                <CardDescription>4 recordings with transcriptions</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {[
                  {
                    id: 'rec-001',
                    type: 'Violation',
                    duration: 45,
                    confidence: 0.94,
                    transcription:
                      'During the field inspection of the property at 123 Main Street, I observed a missing TRID disclosure document.',
                    status: 'completed',
                    timestamp: '2:30 PM',
                  },
                  {
                    id: 'rec-002',
                    type: 'Remediation',
                    duration: 30,
                    confidence: 0.91,
                    transcription:
                      'Borrower has agreed to sign the missing disclosure immediately upon receipt.',
                    status: 'completed',
                    timestamp: '2:35 PM',
                  },
                  {
                    id: 'rec-003',
                    type: 'Inspection',
                    duration: 120,
                    confidence: 0.89,
                    transcription:
                      'Property condition assessment completed. Property appears to match appraisal. No structural issues observed.',
                    status: 'completed',
                    timestamp: '2:45 PM',
                  },
                  {
                    id: 'rec-004',
                    type: 'Note',
                    duration: 15,
                    confidence: 0.96,
                    transcription:
                      'Follow up with borrower regarding missing employment verification documents.',
                    status: 'completed',
                    timestamp: '3:00 PM',
                  },
                ].map((recording) => (
                  <div key={recording.id} className="border rounded-lg p-4">
                    <div className="flex items-start justify-between mb-3">
                      <div>
                        <div className="flex items-center gap-2 mb-1">
                          <p className="font-semibold">{recording.type}</p>
                          <Badge className="bg-green-600">
                            {Math.round(recording.confidence * 100)}% confidence
                          </Badge>
                        </div>
                        <p className="text-xs text-gray-500">{recording.timestamp}</p>
                      </div>
                      <div className="flex items-center gap-1 text-sm text-gray-600">
                        <Clock className="h-4 w-4" />
                        {recording.duration}s
                      </div>
                    </div>

                    <div className="bg-gray-50 rounded-lg p-3 mb-3">
                      <p className="text-sm text-gray-700">{recording.transcription}</p>
                    </div>

                    <div className="flex gap-2">
                      <Button size="sm" variant="outline" className="flex-1">
                        <Play className="h-4 w-4 mr-2" />
                        Play
                      </Button>
                      <Button size="sm" variant="outline" className="flex-1">
                        <Edit2 className="h-4 w-4 mr-2" />
                        Edit
                      </Button>
                      <Button size="sm" variant="outline" className="flex-1">
                        <Send className="h-4 w-4 mr-2" />
                        Submit
                      </Button>
                      <Button size="sm" variant="outline" className="text-red-600">
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Settings Tab */}
          <TabsContent value="settings" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Voice Recognition Settings</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-4">
                  <div className="border rounded-lg p-4">
                    <div className="flex items-center justify-between mb-2">
                      <h3 className="font-semibold">Language</h3>
                      <Badge>en-US</Badge>
                    </div>
                    <p className="text-sm text-gray-600 mb-3">
                      English (United States) - Optimized for US lending terminology
                    </p>
                    <Button variant="outline" size="sm">
                      Change Language
                    </Button>
                  </div>

                  <div className="border rounded-lg p-4">
                    <div className="flex items-center justify-between mb-2">
                      <h3 className="font-semibold">Noise Filter</h3>
                      <Badge className="bg-green-600">Enabled</Badge>
                    </div>
                    <p className="text-sm text-gray-600 mb-3">
                      Automatically filter background noise for clearer transcriptions
                    </p>
                    <Button variant="outline" size="sm">
                      Configure
                    </Button>
                  </div>

                  <div className="border rounded-lg p-4">
                    <div className="flex items-center justify-between mb-2">
                      <h3 className="font-semibold">Auto Transcription</h3>
                      <Badge className="bg-green-600">Enabled</Badge>
                    </div>
                    <p className="text-sm text-gray-600 mb-3">
                      Automatically transcribe recordings after submission
                    </p>
                    <Button variant="outline" size="sm">
                      Configure
                    </Button>
                  </div>

                  <div className="border rounded-lg p-4">
                    <div className="flex items-center justify-between mb-2">
                      <h3 className="font-semibold">Recording Encryption</h3>
                      <Badge className="bg-green-600">Enabled</Badge>
                    </div>
                    <p className="text-sm text-gray-600 mb-3">
                      All recordings are encrypted for privacy and security
                    </p>
                    <Button variant="outline" size="sm">
                      View Details
                    </Button>
                  </div>

                  <div className="border rounded-lg p-4">
                    <div className="flex items-center justify-between mb-2">
                      <h3 className="font-semibold">Auto Delete After</h3>
                      <Badge>90 Days</Badge>
                    </div>
                    <p className="text-sm text-gray-600 mb-3">
                      Automatically delete old recordings after 90 days
                    </p>
                    <Button variant="outline" size="sm">
                      Change
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Transcription Accuracy</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <div className="border rounded-lg p-4 text-center">
                    <p className="text-sm text-gray-600 mb-2">Overall</p>
                    <p className="text-2xl font-bold">92%</p>
                  </div>
                  <div className="border rounded-lg p-4 text-center">
                    <p className="text-sm text-gray-600 mb-2">Violations</p>
                    <p className="text-2xl font-bold">94%</p>
                  </div>
                  <div className="border rounded-lg p-4 text-center">
                    <p className="text-sm text-gray-600 mb-2">Remediation</p>
                    <p className="text-2xl font-bold">91%</p>
                  </div>
                  <div className="border rounded-lg p-4 text-center">
                    <p className="text-sm text-gray-600 mb-2">Inspection</p>
                    <p className="text-2xl font-bold">89%</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* History Tab */}
          <TabsContent value="history" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Recording History</CardTitle>
                <CardDescription>All voice recordings and transcriptions</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {[
                  {
                    date: 'Today',
                    recordings: [
                      { type: 'Violation', time: '2:30 PM', duration: 45 },
                      { type: 'Remediation', time: '2:35 PM', duration: 30 },
                      { type: 'Inspection', time: '2:45 PM', duration: 120 },
                    ],
                  },
                  {
                    date: 'Yesterday',
                    recordings: [
                      { type: 'Note', time: '10:15 AM', duration: 15 },
                      { type: 'Violation', time: '3:45 PM', duration: 60 },
                    ],
                  },
                ].map((group) => (
                  <div key={group.date}>
                    <p className="font-semibold text-sm text-gray-700 mb-2">{group.date}</p>
                    <div className="space-y-2">
                      {group.recordings.map((rec, idx) => (
                        <div
                          key={idx}
                          className="border rounded-lg p-3 flex items-center justify-between"
                        >
                          <div className="flex items-center gap-3">
                            <Volume2 className="h-4 w-4 text-blue-600" />
                            <div>
                              <p className="text-sm font-semibold">{rec.type}</p>
                              <p className="text-xs text-gray-500">{rec.time}</p>
                            </div>
                          </div>
                          <div className="flex items-center gap-3">
                            <span className="text-xs text-gray-600">{rec.duration}s</span>
                            <Button size="sm" variant="ghost">
                              <Download className="h-4 w-4" />
                            </Button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
