'use client';
import { useState } from 'react';
import { trpc } from '@/lib/trpc';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { CheckCircle, AlertTriangle, Save, RotateCcw } from 'lucide-react';

export default function TenantSettingsUI() {
  const [settings, setSettings] = useState({
    tenantName: 'LendAutomate',
    primaryColor: '#1e3a5f',
    secondaryColor: '#0d9488',
    logoUrl: '',
    apiRateLimit: 1000,
    maxUsers: 50,
    features: {
      loanModifications: true,
      investorPortal: true,
      borrowerPortal: true,
      automatedUnderwriting: true,
    },
  });

  const [unsavedChanges, setUnsavedChanges] = useState(false);
  const [auditLog, setAuditLog] = useState([
    {
      id: 1,
      action: 'Updated tenant name',
      user: 'admin@lendautomate.com',
      timestamp: new Date(Date.now() - 3600000),
      changes: { before: 'Old Name', after: 'LendAutomate' },
    },
    {
      id: 2,
      action: 'Enabled automated underwriting',
      user: 'admin@lendautomate.com',
      timestamp: new Date(Date.now() - 7200000),
      changes: { before: 'false', after: 'true' },
    },
  ]);

  const handleSettingChange = (key: string, value: any) => {
    setSettings((prev) => ({
      ...prev,
      [key]: value,
    }));
    setUnsavedChanges(true);
  };

  const handleFeatureToggle = (feature: string) => {
    setSettings((prev) => ({
      ...prev,
      features: {
        ...prev.features,
        [feature]: !prev.features[feature as keyof typeof prev.features],
      },
    }));
    setUnsavedChanges(true);
  };

  const handleSave = () => {
    // Simulate save
    setAuditLog((prev) => [
      {
        id: prev.length + 1,
        action: 'Updated tenant settings',
        user: 'admin@lendautomate.com',
        timestamp: new Date(),
        changes: { before: 'Previous settings', after: 'Updated settings' },
      },
      ...prev,
    ]);
    setUnsavedChanges(false);
  };

  const handleReset = () => {
    setUnsavedChanges(false);
  };

  return (
    <div className="space-y-6 p-6">
      <div>
        <h1 className="text-3xl font-bold">Tenant Settings</h1>
        <p className="text-gray-600 mt-2">Configure your tenant properties and features</p>
      </div>

      {unsavedChanges && (
        <Alert className="bg-yellow-50 border-yellow-200">
          <AlertTriangle className="h-4 w-4 text-yellow-600" />
          <AlertDescription className="text-yellow-800">
            You have unsaved changes. Click Save to apply them.
          </AlertDescription>
        </Alert>
      )}

      <Tabs defaultValue="general" className="w-full">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="general">General</TabsTrigger>
          <TabsTrigger value="features">Features</TabsTrigger>
          <TabsTrigger value="audit">Audit Log</TabsTrigger>
        </TabsList>

        {/* General Settings */}
        <TabsContent value="general" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Branding</CardTitle>
              <CardDescription>Customize your tenant branding</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <label className="text-sm font-medium">Tenant Name</label>
                <Input
                  value={settings.tenantName}
                  onChange={(e) => handleSettingChange('tenantName', e.target.value)}
                  className="mt-2"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium">Primary Color</label>
                  <div className="flex gap-2 mt-2">
                    <input
                      type="color"
                      value={settings.primaryColor}
                      onChange={(e) => handleSettingChange('primaryColor', e.target.value)}
                      className="w-12 h-10 rounded cursor-pointer"
                    />
                    <Input
                      value={settings.primaryColor}
                      onChange={(e) => handleSettingChange('primaryColor', e.target.value)}
                      className="flex-1"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-sm font-medium">Secondary Color</label>
                  <div className="flex gap-2 mt-2">
                    <input
                      type="color"
                      value={settings.secondaryColor}
                      onChange={(e) => handleSettingChange('secondaryColor', e.target.value)}
                      className="w-12 h-10 rounded cursor-pointer"
                    />
                    <Input
                      value={settings.secondaryColor}
                      onChange={(e) => handleSettingChange('secondaryColor', e.target.value)}
                      className="flex-1"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="text-sm font-medium">Logo URL</label>
                <Input
                  value={settings.logoUrl}
                  onChange={(e) => handleSettingChange('logoUrl', e.target.value)}
                  placeholder="https://example.com/logo.png"
                  className="mt-2"
                />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>API Configuration</CardTitle>
              <CardDescription>Set API limits and quotas</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <label className="text-sm font-medium">Rate Limit (requests/hour)</label>
                <Input
                  type="number"
                  value={settings.apiRateLimit}
                  onChange={(e) => handleSettingChange('apiRateLimit', parseInt(e.target.value))}
                  className="mt-2"
                />
              </div>

              <div>
                <label className="text-sm font-medium">Max Users</label>
                <Input
                  type="number"
                  value={settings.maxUsers}
                  onChange={(e) => handleSettingChange('maxUsers', parseInt(e.target.value))}
                  className="mt-2"
                />
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Features */}
        <TabsContent value="features" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Feature Toggles</CardTitle>
              <CardDescription>Enable or disable features for your tenant</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {Object.entries(settings.features).map(([feature, enabled]) => (
                <div key={feature} className="flex items-center justify-between p-3 border rounded-lg">
                  <div>
                    <p className="font-medium capitalize">{feature.replace(/([A-Z])/g, ' $1')}</p>
                    <p className="text-sm text-gray-600">
                      {enabled ? 'Currently enabled' : 'Currently disabled'}
                    </p>
                  </div>
                  <Button
                    variant={enabled ? 'default' : 'outline'}
                    onClick={() => handleFeatureToggle(feature)}
                    className="w-24"
                  >
                    {enabled ? 'Enabled' : 'Disabled'}
                  </Button>
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Audit Log */}
        <TabsContent value="audit" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Change Audit Log</CardTitle>
              <CardDescription>All changes to tenant settings are logged</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {auditLog.map((entry) => (
                  <div key={entry.id} className="border rounded-lg p-4 space-y-2">
                    <div className="flex items-start justify-between">
                      <div>
                        <p className="font-medium">{entry.action}</p>
                        <p className="text-sm text-gray-600">{entry.user}</p>
                      </div>
                      <Badge variant="outline">
                        {entry.timestamp.toLocaleString()}
                      </Badge>
                    </div>
                    <div className="bg-gray-50 p-2 rounded text-sm">
                      <p className="text-gray-600">
                        <strong>Before:</strong> {entry.changes.before}
                      </p>
                      <p className="text-gray-600">
                        <strong>After:</strong> {entry.changes.after}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Action Buttons */}
      <div className="flex gap-3 justify-end">
        <Button
          variant="outline"
          onClick={handleReset}
          disabled={!unsavedChanges}
        >
          <RotateCcw className="mr-2 h-4 w-4" />
          Reset
        </Button>
        <Button
          onClick={handleSave}
          disabled={!unsavedChanges}
        >
          <Save className="mr-2 h-4 w-4" />
          Save Changes
        </Button>
      </div>
    </div>
  );
}
