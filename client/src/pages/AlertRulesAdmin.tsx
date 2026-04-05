import React, { useState } from 'react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Plus, Edit2, Trash2, ToggleRight } from 'lucide-react';

interface AlertRule {
  id: number;
  name: string;
  type: 'error_rate' | 'response_time' | 'sync_failed' | 'rate_limit';
  threshold: number;
  enabled: boolean;
  channels: ('in-app' | 'email' | 'slack')[];
  createdAt: string;
}

const mockRules: AlertRule[] = [
  {
    id: 1,
    name: 'High Error Rate Alert',
    type: 'error_rate',
    threshold: 5,
    enabled: true,
    channels: ['in-app', 'email'],
    createdAt: '2026-04-01',
  },
  {
    id: 2,
    name: 'Slow Response Time',
    type: 'response_time',
    threshold: 500,
    enabled: true,
    channels: ['in-app', 'slack'],
    createdAt: '2026-03-28',
  },
  {
    id: 3,
    name: 'Integration Sync Failure',
    type: 'sync_failed',
    threshold: 1,
    enabled: false,
    channels: ['email'],
    createdAt: '2026-03-20',
  },
];

export default function AlertRulesAdmin() {
  const [rules, setRules] = useState<AlertRule[]>(mockRules);
  const [showForm, setShowForm] = useState(false);

  const toggleRule = (id: number) => {
    setRules(rules.map(r => r.id === id ? { ...r, enabled: !r.enabled } : r));
  };

  const deleteRule = (id: number) => {
    setRules(rules.filter(r => r.id !== id));
  };

  return (
    <div className="w-full max-w-6xl mx-auto p-6 space-y-6">
      <div className="space-y-2">
        <h1 className="text-3xl font-bold">Alert Rules Configuration</h1>
        <p className="text-muted-foreground">Manage custom alert rules and notification channels</p>
      </div>

      <Button onClick={() => setShowForm(!showForm)}>
        <Plus className="w-4 h-4 mr-2" />
        Create Alert Rule
      </Button>

      {showForm && (
        <Card className="p-6 space-y-4">
          <h2 className="text-lg font-semibold">New Alert Rule</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium mb-2">Rule Name</label>
              <input type="text" placeholder="e.g., High Error Rate" className="w-full px-3 py-2 border rounded-md" />
            </div>
            <div>
              <label className="block text-sm font-medium mb-2">Alert Type</label>
              <select className="w-full px-3 py-2 border rounded-md">
                <option>Error Rate (%)</option>
                <option>Response Time (ms)</option>
                <option>Sync Failed</option>
                <option>Rate Limit Warning</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium mb-2">Threshold Value</label>
              <input type="number" placeholder="e.g., 5" className="w-full px-3 py-2 border rounded-md" />
            </div>
            <div>
              <label className="block text-sm font-medium mb-2">Notification Channels</label>
              <div className="space-y-2">
                <label className="flex items-center"><input type="checkbox" defaultChecked /> In-App</label>
                <label className="flex items-center"><input type="checkbox" defaultChecked /> Email</label>
                <label className="flex items-center"><input type="checkbox" /> Slack</label>
              </div>
            </div>
          </div>
          <div className="flex gap-2">
            <Button>Save Rule</Button>
            <Button variant="outline" onClick={() => setShowForm(false)}>Cancel</Button>
          </div>
        </Card>
      )}

      <div className="space-y-3">
        {rules.map(rule => (
          <Card key={rule.id} className="p-4 flex items-center justify-between">
            <div className="flex-1">
              <h3 className="font-semibold">{rule.name}</h3>
              <p className="text-sm text-muted-foreground">
                Threshold: {rule.threshold} {rule.type === 'error_rate' ? '%' : rule.type === 'response_time' ? 'ms' : ''}
              </p>
              <div className="flex gap-2 mt-2">
                {rule.channels.map(ch => (
                  <span key={ch} className="text-xs bg-blue-100 text-blue-800 px-2 py-1 rounded">{ch}</span>
                ))}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button onClick={() => toggleRule(rule.id)} className={`p-2 rounded ${rule.enabled ? 'bg-green-100' : 'bg-gray-100'}`}>
                <ToggleRight className="w-4 h-4" />
              </button>
              <Button variant="ghost" size="sm"><Edit2 className="w-4 h-4" /></Button>
              <Button variant="ghost" size="sm" onClick={() => deleteRule(rule.id)}><Trash2 className="w-4 h-4 text-red-600" /></Button>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
