import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Check, Copy, Zap, AlertCircle, Plus } from 'lucide-react';

/**
 * Template Management UI Component
 * 
 * Features:
 * - Browse preset templates
 * - Create custom templates
 * - Apply templates with one click
 * - Compare templates
 * - Template preview
 */

interface RuleTemplate {
  id: string;
  name: string;
  description: string;
  category: 'preset' | 'custom';
  ruleCount: number;
  approvalRate?: number;
  createdBy?: string;
  createdAt?: Date;
}

interface TemplateManagementUIProps {
  templates?: RuleTemplate[];
  onApplyTemplate?: (templateId: string) => void;
  onCreateTemplate?: (name: string, description: string) => void;
}

export default function TemplateManagementUI({
  templates,
  onApplyTemplate,
  onCreateTemplate,
}: TemplateManagementUIProps) {
  const [selectedTemplate, setSelectedTemplate] = useState<string | null>(null);
  const [compareMode, setCompareMode] = useState(false);
  const [appliedTemplate, setAppliedTemplate] = useState<string | null>(null);

  // Mock templates
  const mockTemplates: RuleTemplate[] = [
    {
      id: 'template_conservative',
      name: 'Conservative',
      description: 'Strict approval criteria with high risk thresholds',
      category: 'preset',
      ruleCount: 3,
      approvalRate: 45,
    },
    {
      id: 'template_balanced',
      name: 'Balanced',
      description: 'Moderate approval criteria balancing risk and volume',
      category: 'preset',
      ruleCount: 3,
      approvalRate: 68,
    },
    {
      id: 'template_aggressive',
      name: 'Aggressive',
      description: 'Lenient approval criteria to maximize volume',
      category: 'preset',
      ruleCount: 3,
      approvalRate: 82,
    },
    {
      id: 'template_custom_1',
      name: 'Q1 2026 Strategy',
      description: 'Custom template optimized for Q1 2026 market conditions',
      category: 'custom',
      ruleCount: 5,
      approvalRate: 72,
      createdBy: 'John Smith',
      createdAt: new Date('2026-03-01'),
    },
  ];

  const displayTemplates = templates || mockTemplates;

  const handleApplyTemplate = (templateId: string) => {
    setAppliedTemplate(templateId);
    if (onApplyTemplate) onApplyTemplate(templateId);
  };

  const getTemplateDetails = (templateId: string) => {
    return displayTemplates.find((t) => t.id === templateId);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Rule Templates</h2>
          <p className="text-gray-600 mt-1">Quick-apply preset configurations or create custom templates</p>
        </div>
        <Dialog>
          <DialogTrigger asChild>
            <Button className="bg-blue-600 hover:bg-blue-700 flex items-center gap-2">
              <Plus className="w-4 h-4" />
              Create Template
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Create Custom Template</DialogTitle>
              <DialogDescription>
                Create a new template from your current rules
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-4">
              <div>
                <label className="text-sm font-semibold text-gray-700 block mb-2">Template Name</label>
                <input
                  type="text"
                  placeholder="e.g., Q2 2026 Strategy"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="text-sm font-semibold text-gray-700 block mb-2">Description</label>
                <textarea
                  placeholder="Describe the purpose and characteristics of this template..."
                  rows={3}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div className="flex gap-2 pt-4">
                <Button variant="outline" className="flex-1">
                  Cancel
                </Button>
                <Button className="flex-1 bg-blue-600 hover:bg-blue-700">
                  Create Template
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {/* Tabs */}
      <Tabs defaultValue="all" className="space-y-4">
        <TabsList>
          <TabsTrigger value="all">All Templates</TabsTrigger>
          <TabsTrigger value="presets">Presets</TabsTrigger>
          <TabsTrigger value="custom">Custom</TabsTrigger>
          <TabsTrigger value="compare">Compare</TabsTrigger>
        </TabsList>

        {/* All Templates */}
        <TabsContent value="all" className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            {displayTemplates.map((template) => (
              <Card
                key={template.id}
                className={`cursor-pointer transition ${
                  selectedTemplate === template.id ? 'ring-2 ring-blue-500' : 'hover:shadow-lg'
                }`}
                onClick={() => setSelectedTemplate(template.id)}
              >
                <CardHeader>
                  <div className="flex items-start justify-between">
                    <div>
                      <CardTitle className="text-lg">{template.name}</CardTitle>
                      <Badge className="mt-2" variant={template.category === 'preset' ? 'default' : 'secondary'}>
                        {template.category === 'preset' ? 'Preset' : 'Custom'}
                      </Badge>
                    </div>
                    {appliedTemplate === template.id && (
                      <Check className="w-5 h-5 text-green-600" />
                    )}
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <p className="text-sm text-gray-600">{template.description}</p>

                  <div className="space-y-2 text-sm">
                    <div className="flex items-center justify-between">
                      <span className="text-gray-600">Rules</span>
                      <span className="font-semibold text-gray-900">{template.ruleCount}</span>
                    </div>
                    {template.approvalRate && (
                      <div className="flex items-center justify-between">
                        <span className="text-gray-600">Avg Approval Rate</span>
                        <span className="font-semibold text-green-600">{template.approvalRate}%</span>
                      </div>
                    )}
                    {template.createdBy && (
                      <div className="flex items-center justify-between text-xs text-gray-500">
                        <span>Created by {template.createdBy}</span>
                        {template.createdAt && (
                          <span>{new Date(template.createdAt).toLocaleDateString()}</span>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="flex gap-2 pt-2">
                    <Button
                      variant="outline"
                      size="sm"
                      className="flex-1"
                      onClick={() => setSelectedTemplate(template.id)}
                    >
                      Preview
                    </Button>
                    <Button
                      size="sm"
                      className="flex-1 bg-blue-600 hover:bg-blue-700 flex items-center gap-2"
                      onClick={() => handleApplyTemplate(template.id)}
                    >
                      <Zap className="w-3 h-3" />
                      Apply
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>

        {/* Presets */}
        <TabsContent value="presets" className="space-y-4">
          <div className="grid grid-cols-3 gap-4">
            {displayTemplates
              .filter((t) => t.category === 'preset')
              .map((template) => (
                <Card key={template.id} className="hover:shadow-lg transition">
                  <CardHeader>
                    <CardTitle>{template.name}</CardTitle>
                    <CardDescription className="text-xs">{template.description}</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="space-y-2 text-sm">
                      <div className="flex justify-between">
                        <span className="text-gray-600">Rules</span>
                        <span className="font-semibold">{template.ruleCount}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-gray-600">Approval Rate</span>
                        <span className="font-semibold text-green-600">{template.approvalRate}%</span>
                      </div>
                    </div>
                    <Button
                      className="w-full bg-blue-600 hover:bg-blue-700"
                      onClick={() => handleApplyTemplate(template.id)}
                    >
                      Apply Template
                    </Button>
                  </CardContent>
                </Card>
              ))}
          </div>
        </TabsContent>

        {/* Custom */}
        <TabsContent value="custom" className="space-y-4">
          {displayTemplates.filter((t) => t.category === 'custom').length === 0 ? (
            <Card>
              <CardContent className="pt-6 text-center">
                <AlertCircle className="w-8 h-8 text-gray-400 mx-auto mb-2" />
                <p className="text-gray-600">No custom templates yet</p>
                <p className="text-sm text-gray-500 mt-1">Create your first custom template to get started</p>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-4">
              {displayTemplates
                .filter((t) => t.category === 'custom')
                .map((template) => (
                  <Card key={template.id}>
                    <CardHeader>
                      <div className="flex items-center justify-between">
                        <div>
                          <CardTitle>{template.name}</CardTitle>
                          <CardDescription>{template.description}</CardDescription>
                        </div>
                        <Badge variant="secondary">Custom</Badge>
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-4">
                      <div className="grid grid-cols-3 gap-4 text-sm">
                        <div>
                          <p className="text-gray-600">Rules</p>
                          <p className="font-semibold text-lg">{template.ruleCount}</p>
                        </div>
                        <div>
                          <p className="text-gray-600">Approval Rate</p>
                          <p className="font-semibold text-lg text-green-600">{template.approvalRate}%</p>
                        </div>
                        <div>
                          <p className="text-gray-600">Created</p>
                          <p className="font-semibold text-lg">
                            {template.createdAt
                              ? new Date(template.createdAt).toLocaleDateString()
                              : 'N/A'}
                          </p>
                        </div>
                      </div>
                      <div className="flex gap-2 pt-2">
                        <Button variant="outline" className="flex-1" size="sm">
                          Edit
                        </Button>
                        <Button
                          className="flex-1 bg-blue-600 hover:bg-blue-700"
                          size="sm"
                          onClick={() => handleApplyTemplate(template.id)}
                        >
                          Apply
                        </Button>
                        <Button variant="outline" className="flex-1" size="sm">
                          Delete
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ))}
            </div>
          )}
        </TabsContent>

        {/* Compare */}
        <TabsContent value="compare" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Template Comparison</CardTitle>
              <CardDescription>Compare different templates side-by-side</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-gray-200">
                      <th className="text-left py-3 px-4 font-semibold text-gray-900">Metric</th>
                      {displayTemplates.slice(0, 3).map((template) => (
                        <th key={template.id} className="text-left py-3 px-4 font-semibold text-gray-900">
                          {template.name}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    <tr className="border-b border-gray-100">
                      <td className="py-3 px-4 text-gray-600">Rules</td>
                      {displayTemplates.slice(0, 3).map((template) => (
                        <td key={template.id} className="py-3 px-4 text-gray-900 font-semibold">
                          {template.ruleCount}
                        </td>
                      ))}
                    </tr>
                    <tr className="border-b border-gray-100">
                      <td className="py-3 px-4 text-gray-600">Approval Rate</td>
                      {displayTemplates.slice(0, 3).map((template) => (
                        <td key={template.id} className="py-3 px-4 text-green-600 font-semibold">
                          {template.approvalRate}%
                        </td>
                      ))}
                    </tr>
                    <tr className="border-b border-gray-100">
                      <td className="py-3 px-4 text-gray-600">Category</td>
                      {displayTemplates.slice(0, 3).map((template) => (
                        <td key={template.id} className="py-3 px-4">
                          <Badge variant={template.category === 'preset' ? 'default' : 'secondary'}>
                            {template.category}
                          </Badge>
                        </td>
                      ))}
                    </tr>
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Template Preview */}
      {selectedTemplate && (
        <Card>
          <CardHeader>
            <CardTitle>Template Preview</CardTitle>
          </CardHeader>
          <CardContent>
            {getTemplateDetails(selectedTemplate) && (
              <div className="space-y-4">
                <div>
                  <h3 className="font-semibold text-gray-900 mb-2">
                    {getTemplateDetails(selectedTemplate)?.name}
                  </h3>
                  <p className="text-sm text-gray-600">
                    {getTemplateDetails(selectedTemplate)?.description}
                  </p>
                </div>
                <div className="bg-gray-50 p-4 rounded-lg">
                  <p className="text-xs text-gray-600 mb-2">Rules included:</p>
                  <ul className="space-y-2">
                    <li className="text-sm text-gray-900">• Auto-Approve Low Risk (Risk: 0-30, Credit: 700+)</li>
                    <li className="text-sm text-gray-900">• Manual Review Medium Risk (Risk: 30-70)</li>
                    <li className="text-sm text-gray-900">• Auto-Reject High Risk (Risk: 70+)</li>
                  </ul>
                </div>
                <Button
                  className="w-full bg-blue-600 hover:bg-blue-700"
                  onClick={() => handleApplyTemplate(selectedTemplate)}
                >
                  Apply This Template
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}
