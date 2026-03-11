'use client';
import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { CheckCircle, Package, FileCheck, Download } from 'lucide-react';

export default function BatchApprovalUI() {
  const [activeTab, setActiveTab] = useState('pending');
  const [selectedBatch, setSelectedBatch] = useState('batch_001');
  const [selectedApprovals, setSelectedApprovals] = useState<string[]>([]);

  return (
    <div className="min-h-screen bg-gray-50 p-4 md:p-8">
      <div className="max-w-7xl mx-auto">
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold mb-2">Batch Approval</h1>
          <p className="text-gray-600">Approve multiple reports at once with bulk signatures</p>
        </div>

        {/* Summary Stats */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
          {[
            { label: 'Pending Batches', value: '8', icon: '⏳' },
            { label: 'Total Batches', value: '45', icon: '📦' },
            { label: 'Approved', value: '32', icon: '✅' },
            { label: 'Avg Items/Batch', value: '4.2', icon: '📊' },
          ].map((stat, idx) => (
            <Card key={idx}>
              <CardContent className="pt-6">
                <div className="text-2xl mb-2">{stat.icon}</div>
                <p className="text-sm text-gray-600">{stat.label}</p>
                <p className="text-2xl font-bold">{stat.value}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="pending">Pending (8)</TabsTrigger>
            <TabsTrigger value="approved">Approved (32)</TabsTrigger>
            <TabsTrigger value="history">History</TabsTrigger>
            <TabsTrigger value="create">Create Batch</TabsTrigger>
          </TabsList>

          {/* Pending Batches Tab */}
          <TabsContent value="pending" className="space-y-4">
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              {/* Batch List */}
              <div className="lg:col-span-1">
                <Card>
                  <CardHeader>
                    <CardTitle className="text-lg">Pending Batches</CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-2">
                    {[
                      {
                        id: 'batch_001',
                        name: 'Q1 Regulatory Reports',
                        items: 5,
                        priority: 'high',
                        daysLeft: 2,
                      },
                      {
                        id: 'batch_002',
                        name: 'Executive Summary',
                        items: 3,
                        priority: 'medium',
                        daysLeft: 7,
                      },
                    ].map((batch) => (
                      <button
                        key={batch.id}
                        onClick={() => setSelectedBatch(batch.id)}
                        className={`w-full p-3 border rounded-lg text-left transition ${
                          selectedBatch === batch.id
                            ? 'border-blue-600 bg-blue-50'
                            : 'hover:bg-gray-50'
                        }`}
                      >
                        <div className="flex justify-between items-start mb-1">
                          <p className="font-semibold text-sm">{batch.name}</p>
                          <Badge
                            className={
                              batch.priority === 'high'
                                ? 'bg-red-600 text-xs'
                                : 'bg-yellow-600 text-xs'
                            }
                          >
                            {batch.priority}
                          </Badge>
                        </div>
                        <p className="text-xs text-gray-600">
                          {batch.items} items • {batch.daysLeft} days left
                        </p>
                      </button>
                    ))}
                  </CardContent>
                </Card>
              </div>

              {/* Batch Details */}
              <div className="lg:col-span-2">
                <Card>
                  <CardHeader>
                    <div className="flex justify-between items-start">
                      <div>
                        <CardTitle>Q1 Regulatory Reports</CardTitle>
                        <CardDescription>5 reports pending approval</CardDescription>
                      </div>
                      <Badge className="bg-yellow-600">Pending Review</Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-6">
                    {/* Batch Info */}
                    <div className="grid grid-cols-2 gap-4 text-sm">
                      <div>
                        <p className="text-gray-600">Created</p>
                        <p className="font-semibold">Mar 3, 2026</p>
                      </div>
                      <div>
                        <p className="text-gray-600">Deadline</p>
                        <p className="font-semibold text-red-600">Mar 5, 2026</p>
                      </div>
                      <div>
                        <p className="text-gray-600">Total Items</p>
                        <p className="font-semibold">5</p>
                      </div>
                      <div>
                        <p className="text-gray-600">Priority</p>
                        <p className="font-semibold">High</p>
                      </div>
                    </div>

                    {/* Items List */}
                    <div>
                      <p className="font-semibold mb-3">Reports in Batch</p>
                      <div className="space-y-2">
                        {[
                          { id: 'apr_001', type: 'Regulatory', status: 'pending' },
                          { id: 'apr_002', type: 'Executive', status: 'pending' },
                          { id: 'apr_003', type: 'Violations', status: 'pending' },
                        ].map((item) => (
                          <label key={item.id} className="flex items-center p-3 border rounded-lg cursor-pointer hover:bg-gray-50">
                            <input
                              type="checkbox"
                              checked={selectedApprovals.includes(item.id)}
                              onChange={(e) => {
                                if (e.target.checked) {
                                  setSelectedApprovals([...selectedApprovals, item.id]);
                                } else {
                                  setSelectedApprovals(
                                    selectedApprovals.filter((id) => id !== item.id)
                                  );
                                }
                              }}
                              className="w-4 h-4 mr-3"
                            />
                            <div className="flex-1">
                              <p className="font-semibold text-sm">{item.type}</p>
                              <p className="text-xs text-gray-600">{item.id}</p>
                            </div>
                            <Badge className="bg-yellow-600 text-xs">pending</Badge>
                          </label>
                        ))}
                      </div>
                    </div>

                    {/* Action Buttons */}
                    <div className="flex gap-3 pt-4 border-t">
                      <Button
                        className="flex-1 bg-green-600 hover:bg-green-700"
                        disabled={selectedApprovals.length === 0}
                      >
                        <CheckCircle className="h-4 w-4 mr-2" />
                        Approve Selected ({selectedApprovals.length})
                      </Button>
                      <Button variant="outline" className="flex-1">
                        Approve All
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              </div>
            </div>
          </TabsContent>

          {/* Approved Batches Tab */}
          <TabsContent value="approved" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Approved Batches</CardTitle>
                <CardDescription>Batches that have completed approval</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {[
                  {
                    id: 'batch_101',
                    name: 'Q1 Regulatory Reports',
                    items: 5,
                    approvedAt: '2026-03-01',
                    approvalTime: '24 hours',
                  },
                ].map((batch) => (
                  <div key={batch.id} className="p-4 border rounded-lg">
                    <div className="flex justify-between items-start mb-2">
                      <div>
                        <p className="font-semibold">{batch.name}</p>
                        <p className="text-sm text-gray-600">
                          {batch.items} items • Approved {batch.approvedAt}
                        </p>
                      </div>
                      <Badge className="bg-green-600">Approved</Badge>
                    </div>
                    <p className="text-xs text-gray-600 mb-3">Approval time: {batch.approvalTime}</p>
                    <div className="flex gap-2">
                      <Button variant="outline" size="sm" className="text-xs">
                        <FileCheck className="h-3 w-3 mr-1" />
                        View Details
                      </Button>
                      <Button variant="outline" size="sm" className="text-xs">
                        <Download className="h-3 w-3 mr-1" />
                        Export
                      </Button>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </TabsContent>

          {/* History Tab */}
          <TabsContent value="history" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Batch History</CardTitle>
                <CardDescription>Complete history of all batches</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {[
                  {
                    id: 'batch_001',
                    name: 'Q1 Regulatory Reports',
                    status: 'completed',
                    items: 5,
                    createdAt: '2026-03-01',
                    completedAt: '2026-03-02',
                  },
                ].map((batch) => (
                  <div key={batch.id} className="p-4 border rounded-lg flex justify-between items-start">
                    <div>
                      <p className="font-semibold text-sm">{batch.name}</p>
                      <p className="text-xs text-gray-600">
                        {batch.items} items • Created {batch.createdAt}
                      </p>
                      <p className="text-xs text-gray-600">Completed {batch.completedAt}</p>
                    </div>
                    <Badge className="bg-green-600">✓ {batch.status}</Badge>
                  </div>
                ))}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Create Batch Tab */}
          <TabsContent value="create" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Create New Batch</CardTitle>
                <CardDescription>Create a batch from pending approvals</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div>
                  <label className="block text-sm font-semibold mb-2">Batch Name</label>
                  <input
                    type="text"
                    placeholder="e.g., Q2 Regulatory Reports"
                    className="w-full px-3 py-2 border rounded-lg text-sm"
                  />
                </div>

                <div>
                  <label className="block text-sm font-semibold mb-2">Priority</label>
                  <select className="w-full px-3 py-2 border rounded-lg text-sm">
                    <option>Low</option>
                    <option>Medium</option>
                    <option selected>High</option>
                    <option>Critical</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-semibold mb-2">Select Reports</label>
                  <div className="space-y-2 max-h-40 overflow-y-auto">
                    {[
                      { id: 'apr_001', type: 'Regulatory' },
                      { id: 'apr_002', type: 'Executive' },
                      { id: 'apr_003', type: 'Violations' },
                    ].map((item) => (
                      <label key={item.id} className="flex items-center p-2 border rounded cursor-pointer hover:bg-gray-50">
                        <input type="checkbox" className="w-4 h-4 mr-2" />
                        <span className="text-sm">{item.type}</span>
                      </label>
                    ))}
                  </div>
                </div>

                <Button className="w-full bg-blue-600 hover:bg-blue-700">
                  <Package className="h-4 w-4 mr-2" />
                  Create Batch
                </Button>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
