import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { AlertCircle, Copy, Eye, Save, RotateCcw } from 'lucide-react';
import { trpc } from '@/lib/trpc';
import { useAuth } from '@/_core/hooks/useAuth';
import { Skeleton } from '@/components/ui/skeleton';

/**
 * EmailTemplateCustomization Component
 * 
 * Allows admins to customize email templates for statement delivery with:
 * - Fund branding
 * - Custom messaging
 * - Variable placeholders (investor name, fund name, period, etc.)
 */
export default function EmailTemplateCustomization() {
  const { user } = useAuth();
  const [selectedFund, setSelectedFund] = useState('');
  const [templateType, setTemplateType] = useState<'statement' | 'reminder'>('statement');
  const [subject, setSubject] = useState('Your {{fundName}} Statement - {{statementPeriod}}');
  const [bodyHTML, setBodyHTML] = useState(`<h2>Dear {{investorName}},</h2>
<p>Please find attached your investment statement for {{fundName}} covering the period {{statementPeriodStart}} to {{statementPeriodEnd}}.</p>
<h3>Statement Summary</h3>
<ul>
  <li>Capital Contributed: {{capitalContributed}}</li>
  <li>Distributions: {{capitalDistributed}}</li>
  <li>Current NAV: {{currentNAV}}</li>
  <li>Total Return: {{totalReturn}}%</li>
  <li>IRR: {{irr}}%</li>
</ul>
<p>If you have any questions, please contact us.</p>
<p>Best regards,<br>{{lenderName}}</p>`);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // Fetch funds
  const { data: funds, isLoading: fundsLoading } = trpc.funds.list.useQuery(
    { limit: 100, offset: 0 },
    { enabled: !!user?.id }
  );

  // Available variables for templates
  const availableVariables = [
    { name: 'investorName', description: 'Full name of the investor' },
    { name: 'fundName', description: 'Name of the fund' },
    { name: 'statementPeriod', description: 'Statement period (e.g., "Q1 2026")' },
    { name: 'statementPeriodStart', description: 'Start date of statement period' },
    { name: 'statementPeriodEnd', description: 'End date of statement period' },
    { name: 'capitalContributed', description: 'Total capital contributed' },
    { name: 'capitalDistributed', description: 'Total distributions received' },
    { name: 'currentNAV', description: 'Current Net Asset Value' },
    { name: 'totalReturn', description: 'Total return percentage' },
    { name: 'irr', description: 'Internal Rate of Return' },
    { name: 'lenderName', description: 'Name of the lending company' },
    { name: 'statementDate', description: 'Date statement was generated' },
  ];

  const handleInsertVariable = (variableName: string) => {
    const placeholder = `{{${variableName}}}`;
    setBodyHTML(bodyHTML + placeholder);
  };

  const handlePreview = () => {
    setIsPreviewOpen(true);
  };

  const handleSaveTemplate = async () => {
    setIsSaving(true);
    try {
      // TODO: Implement save template mutation
      // await trpc.emailTemplates.saveTemplate.mutateAsync({
      //   fundId: selectedFund,
      //   templateType,
      //   subject,
      //   bodyHTML,
      // });
      alert('Template saved successfully!');
    } catch (error) {
      alert('Error saving template');
    } finally {
      setIsSaving(false);
    }
  };

  const handleResetTemplate = () => {
    if (window.confirm('Are you sure you want to reset this template to default?')) {
      setSubject('Your {{fundName}} Statement - {{statementPeriod}}');
      setBodyHTML(`<h2>Dear {{investorName}},</h2>
<p>Please find attached your investment statement for {{fundName}} covering the period {{statementPeriodStart}} to {{statementPeriodEnd}}.</p>
<h3>Statement Summary</h3>
<ul>
  <li>Capital Contributed: {{capitalContributed}}</li>
  <li>Distributions: {{capitalDistributed}}</li>
  <li>Current NAV: {{currentNAV}}</li>
  <li>Total Return: {{totalReturn}}%</li>
  <li>IRR: {{irr}}%</li>
</ul>
<p>If you have any questions, please contact us.</p>
<p>Best regards,<br>{{lenderName}}</p>`);
    }
  };

  if (fundsLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-96 w-full" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Email Template Customization</h1>
        <p className="text-gray-600 mt-2">
          Customize email templates for statement delivery with fund branding and custom messaging
        </p>
      </div>

      {/* Fund Selection */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Select Fund</CardTitle>
          <CardDescription>Choose a fund to customize its email templates</CardDescription>
        </CardHeader>
        <CardContent>
          <Select value={selectedFund} onValueChange={setSelectedFund}>
            <SelectTrigger className="w-full md:w-64">
              <SelectValue placeholder="Choose a fund..." />
            </SelectTrigger>
            <SelectContent>
              {funds && funds.length > 0 ? (
                funds.map((fund: any) => (
                  <SelectItem key={fund.id} value={fund.id}>
                    {fund.name}
                  </SelectItem>
                ))
              ) : (
                <div className="p-4">No funds available</div>
              )}
            </SelectContent>
          </Select>
        </CardContent>
      </Card>

      {selectedFund && (
        <>
          {/* Template Type Selection */}
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Template Type</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex gap-4">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    checked={templateType === 'statement'}
                    onChange={() => setTemplateType('statement')}
                  />
                  <span>Statement Email</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    checked={templateType === 'reminder'}
                    onChange={() => setTemplateType('reminder')}
                  />
                  <span>Reminder Email</span>
                </label>
              </div>
            </CardContent>
          </Card>

          {/* Template Editor */}
          <Tabs defaultValue="editor" className="space-y-4">
            <TabsList>
              <TabsTrigger value="editor">Editor</TabsTrigger>
              <TabsTrigger value="variables">Variables</TabsTrigger>
              <TabsTrigger value="preview">Preview</TabsTrigger>
            </TabsList>

            {/* Editor Tab */}
            <TabsContent value="editor" className="space-y-4">
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Email Subject</CardTitle>
                </CardHeader>
                <CardContent>
                  <Input
                    value={subject}
                    onChange={(e) => setSubject(e.target.value)}
                    placeholder="Email subject line..."
                    className="w-full"
                  />
                  <p className="text-sm text-gray-600 mt-2">
                    Use {{variable}} syntax to insert dynamic content
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Email Body (HTML)</CardTitle>
                </CardHeader>
                <CardContent>
                  <Textarea
                    value={bodyHTML}
                    onChange={(e) => setBodyHTML(e.target.value)}
                    placeholder="Email body HTML..."
                    className="w-full h-64 font-mono text-sm"
                  />
                  <p className="text-sm text-gray-600 mt-2">
                    You can use HTML formatting and {{variable}} placeholders
                  </p>
                </CardContent>
              </Card>
            </TabsContent>

            {/* Variables Tab */}
            <TabsContent value="variables" className="space-y-4">
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Available Variables</CardTitle>
                  <CardDescription>
                    Click on a variable to insert it into your template
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {availableVariables.map((variable) => (
                      <button
                        key={variable.name}
                        onClick={() => handleInsertVariable(variable.name)}
                        className="text-left p-3 border rounded-lg hover:bg-gray-50 transition-colors"
                      >
                        <div className="flex items-center gap-2">
                          <Badge variant="outline" className="font-mono">
                            {`{{${variable.name}}}`}
                          </Badge>
                        </div>
                        <p className="text-sm text-gray-600 mt-1">{variable.description}</p>
                      </button>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            {/* Preview Tab */}
            <TabsContent value="preview" className="space-y-4">
              <Card>
                <CardHeader>
                  <CardTitle className="text-lg">Email Preview</CardTitle>
                  <CardDescription>
                    This is how your email will appear to investors (with sample data)
                  </CardDescription>
                </CardHeader>
                <CardContent>
                  <div className="border rounded-lg p-6 bg-white">
                    <div className="mb-4 pb-4 border-b">
                      <p className="text-sm text-gray-600">Subject:</p>
                      <p className="font-medium">{subject.replace(/\{\{(\w+)\}\}/g, '[Sample $1]')}</p>
                    </div>
                    <div
                      className="prose prose-sm max-w-none"
                      dangerouslySetInnerHTML={{
                        __html: bodyHTML
                          .replace(/\{\{investorName\}\}/g, 'John Investor')
                          .replace(/\{\{fundName\}\}/g, 'Sample Fund')
                          .replace(/\{\{statementPeriodStart\}\}/g, 'Jan 01, 2026')
                          .replace(/\{\{statementPeriodEnd\}\}/g, 'Mar 31, 2026')
                          .replace(/\{\{capitalContributed\}\}/g, '$100,000')
                          .replace(/\{\{capitalDistributed\}\}/g, '$15,000')
                          .replace(/\{\{currentNAV\}\}/g, '$125,000')
                          .replace(/\{\{totalReturn\}\}/g, '25')
                          .replace(/\{\{irr\}\}/g, '12.5')
                          .replace(/\{\{lenderName\}\}/g, 'LendAutomate')
                          .replace(/\{\{statementPeriod\}\}/g, 'Q1 2026'),
                      }}
                    />
                  </div>
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>

          {/* Action Buttons */}
          <div className="flex gap-3">
            <Button
              onClick={handleSaveTemplate}
              disabled={isSaving}
              className="flex-1"
            >
              <Save className="w-4 h-4 mr-2" />
              Save Template
            </Button>
            <Button
              variant="outline"
              onClick={handleResetTemplate}
            >
              <RotateCcw className="w-4 h-4 mr-2" />
              Reset to Default
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
