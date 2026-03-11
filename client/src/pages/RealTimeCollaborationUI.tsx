'use client';
import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  MessageCircle,
  Users,
  Send,
  Tag,
  Heart,
  Download,
  Share2,
  Clock,
  CheckCircle,
  AlertCircle,
} from 'lucide-react'
import { useHelpTemplate } from '@/hooks/useHelpTemplate';
import { HelpSection } from '@/components/HelpSection';;

export default function RealTimeCollaborationUI() {
  const helpTemplate = useHelpTemplate('default');
  const [activeTab, setActiveTab] = useState('sessions');

  return (
    <div className="min-h-screen bg-gray-50 p-4 md:p-8">
      {helpTemplate && <HelpSection {...helpTemplate} />}
      <div className="max-w-6xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center gap-3 mb-4">
            <MessageCircle className="h-8 w-8 text-blue-600" />
            <h1 className="text-3xl font-bold">Real-Time Collaboration</h1>
          </div>
          <p className="text-gray-600">
            Multi-officer collaboration for compliance violations with tagging and comments
          </p>
        </div>

        {/* Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="sessions">Active Sessions</TabsTrigger>
            <TabsTrigger value="notifications">Notifications</TabsTrigger>
            <TabsTrigger value="activity">Activity Feed</TabsTrigger>
          </TabsList>

          {/* Active Sessions Tab */}
          <TabsContent value="sessions" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Collaboration Sessions</CardTitle>
                <CardDescription>2 active sessions</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {[
                  {
                    id: 'collab-001',
                    title: 'Missing TRID Disclosure',
                    loan: 'LOAN-2024-001',
                    status: 'active',
                    createdBy: 'John Doe',
                    participants: 3,
                    comments: 5,
                    priority: 'high',
                  },
                  {
                    id: 'collab-002',
                    title: 'Fair Lending Concern',
                    loan: 'LOAN-2024-002',
                    status: 'active',
                    createdBy: 'Jane Smith',
                    participants: 4,
                    comments: 8,
                    priority: 'critical',
                  },
                  {
                    id: 'collab-003',
                    title: 'Disclosure Error',
                    loan: 'LOAN-2024-003',
                    status: 'resolved',
                    createdBy: 'Mike Johnson',
                    participants: 2,
                    comments: 3,
                    priority: 'medium',
                  },
                ].map((session) => (
                  <div key={session.id} className="border rounded-lg p-4 hover:bg-gray-50">
                    <div className="flex items-start justify-between mb-3">
                      <div>
                        <p className="font-semibold">{session.title}</p>
                        <p className="text-sm text-gray-600">{session.loan}</p>
                      </div>
                      <Badge
                        className={
                          session.status === 'active'
                            ? 'bg-green-600'
                            : 'bg-gray-600'
                        }
                      >
                        {session.status}
                      </Badge>
                    </div>

                    <div className="grid grid-cols-4 gap-2 mb-3">
                      <div className="bg-gray-50 rounded p-2 text-center">
                        <p className="text-xs text-gray-600">Created By</p>
                        <p className="text-sm font-semibold">{session.createdBy}</p>
                      </div>
                      <div className="bg-gray-50 rounded p-2 text-center">
                        <p className="text-xs text-gray-600">Participants</p>
                        <p className="text-sm font-semibold">{session.participants}</p>
                      </div>
                      <div className="bg-gray-50 rounded p-2 text-center">
                        <p className="text-xs text-gray-600">Comments</p>
                        <p className="text-sm font-semibold">{session.comments}</p>
                      </div>
                      <div className="bg-gray-50 rounded p-2 text-center">
                        <p className="text-xs text-gray-600">Priority</p>
                        <Badge
                          className={
                            session.priority === 'critical'
                              ? 'bg-red-600'
                              : session.priority === 'high'
                                ? 'bg-yellow-600'
                                : 'bg-blue-600'
                          }
                        >
                          {session.priority}
                        </Badge>
                      </div>
                    </div>

                    <div className="flex gap-2">
                      <Button variant="outline" size="sm" className="flex-1">
                        <MessageCircle className="h-4 w-4 mr-2" />
                        View Session
                      </Button>
                      <Button variant="outline" size="sm" className="flex-1">
                        <Users className="h-4 w-4 mr-2" />
                        Participants
                      </Button>
                      <Button variant="outline" size="sm">
                        <Share2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>

            {/* Session Detail */}
            <Card>
              <CardHeader>
                <CardTitle>Session: Missing TRID Disclosure</CardTitle>
                <CardDescription>LOAN-2024-001 • Created by John Doe</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Comments */}
                <div className="space-y-3">
                  {[
                    {
                      author: 'John Doe',
                      time: '2:30 PM',
                      content:
                        'Found missing TRID disclosure during field inspection. Borrower did not receive it prior to inspection.',
                      reactions: ['👍', '👍'],
                    },
                    {
                      author: 'Jane Smith',
                      time: '2:35 PM',
                      content:
                        '@John Doe - I can help with remediation. Borrower should sign immediately upon receipt.',
                      reactions: [],
                    },
                    {
                      author: 'Mike Johnson',
                      time: '2:45 PM',
                      content:
                        'Confirmed. Borrower has agreed to sign. I will follow up tomorrow morning.',
                      reactions: ['✓'],
                    },
                  ].map((comment, idx) => (
                    <div key={idx} className="border rounded-lg p-3">
                      <div className="flex items-center justify-between mb-2">
                        <p className="font-semibold">{comment.author}</p>
                        <p className="text-xs text-gray-500">{comment.time}</p>
                      </div>
                      <p className="text-sm text-gray-700 mb-2">{comment.content}</p>
                      <div className="flex items-center gap-2">
                        <Button size="sm" variant="ghost" className="h-8 px-2">
                          <Heart className="h-4 w-4" />
                        </Button>
                        <Button size="sm" variant="ghost" className="h-8 px-2">
                          <MessageCircle className="h-4 w-4" />
                        </Button>
                        {comment.reactions.length > 0 && (
                          <div className="text-xs">
                            {comment.reactions.join(' ')}
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Comment Input */}
                <div className="border-t pt-4">
                  <div className="flex gap-2">
                    <input
                      type="text"
                      placeholder="Add a comment... (use @ to mention colleagues)"
                      className="flex-1 px-3 py-2 border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                    <Button className="bg-blue-600 hover:bg-blue-700 text-white">
                      <Send className="h-4 w-4" />
                    </Button>
                  </div>
                </div>

                {/* Tagged Reviewers */}
                <div className="border-t pt-4">
                  <p className="font-semibold mb-3">Tagged for Review</p>
                  <div className="space-y-2">
                    {[
                      { name: 'Jane Smith', priority: 'high', status: 'pending' },
                      { name: 'Mike Johnson', priority: 'medium', status: 'completed' },
                    ].map((reviewer, idx) => (
                      <div
                        key={idx}
                        className="flex items-center justify-between p-2 bg-gray-50 rounded"
                      >
                        <div className="flex items-center gap-2">
                          <Tag className="h-4 w-4 text-blue-600" />
                          <span className="text-sm font-semibold">{reviewer.name}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <Badge
                            className={
                              reviewer.priority === 'high'
                                ? 'bg-yellow-600'
                                : 'bg-blue-600'
                            }
                          >
                            {reviewer.priority}
                          </Badge>
                          {reviewer.status === 'completed' ? (
                            <CheckCircle className="h-4 w-4 text-green-600" />
                          ) : (
                            <AlertCircle className="h-4 w-4 text-yellow-600" />
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Notifications Tab */}
          <TabsContent value="notifications" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Collaboration Notifications</CardTitle>
                <CardDescription>2 unread notifications</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {[
                  {
                    type: 'tagged',
                    title: 'You were tagged for review',
                    message: 'John Doe tagged you on Missing TRID Disclosure',
                    time: '5 minutes ago',
                    read: false,
                  },
                  {
                    type: 'comment',
                    title: 'New comment on your session',
                    message: 'Jane Smith commented on Fair Lending Concern',
                    time: '10 minutes ago',
                    read: false,
                  },
                  {
                    type: 'resolved',
                    title: 'Collaboration session resolved',
                    message: 'Mike Johnson resolved Disclosure Error',
                    time: '2 hours ago',
                    read: true,
                  },
                ].map((notif, idx) => (
                  <div
                    key={idx}
                    className={`border rounded-lg p-3 ${
                      notif.read ? 'bg-white' : 'bg-blue-50'
                    }`}
                  >
                    <div className="flex items-start justify-between">
                      <div>
                        <p className="font-semibold">{notif.title}</p>
                        <p className="text-sm text-gray-600">{notif.message}</p>
                        <p className="text-xs text-gray-500 mt-1">{notif.time}</p>
                      </div>
                      {!notif.read && (
                        <div className="w-2 h-2 bg-blue-600 rounded-full mt-1"></div>
                      )}
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Activity Feed Tab */}
          <TabsContent value="activity" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Activity Feed</CardTitle>
                <CardDescription>Recent collaboration activities</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {[
                  {
                    action: 'commented on',
                    actor: 'John Doe',
                    target: 'Missing TRID Disclosure',
                    time: '5 minutes ago',
                  },
                  {
                    action: 'tagged',
                    actor: 'Jane Smith',
                    target: 'Mike Johnson',
                    time: '10 minutes ago',
                  },
                  {
                    action: 'resolved',
                    actor: 'Mike Johnson',
                    target: 'Disclosure Error',
                    time: '2 hours ago',
                  },
                  {
                    action: 'created collaboration session for',
                    actor: 'John Doe',
                    target: 'Fair Lending Concern',
                    time: '4 hours ago',
                  },
                ].map((activity, idx) => (
                  <div key={idx} className="border-l-4 border-blue-600 pl-4 py-2">
                    <p className="text-sm">
                      <strong>{activity.actor}</strong> {activity.action}{' '}
                      <strong>{activity.target}</strong>
                    </p>
                    <p className="text-xs text-gray-500 mt-1">{activity.time}</p>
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
