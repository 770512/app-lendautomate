/**
 * Alert Template Manager
 * Admin page for creating and managing alert templates
 */

import React, { useState, useEffect } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { AlertCircle, Plus, Edit2, Trash2, Eye } from "lucide-react";
import { toast } from "sonner";

interface TemplateFormData {
  alertType: string;
  title: string;
  messageTemplate: string;
  severity: "low" | "medium" | "high" | "critical";
  description: string;
  variables: string[];
  enabled: boolean;
}

const SEVERITY_COLORS = {
  low: "bg-blue-100 text-blue-800",
  medium: "bg-yellow-100 text-yellow-800",
  high: "bg-orange-100 text-orange-800",
  critical: "bg-red-100 text-red-800",
};

export default function AlertTemplateManager() {
  const [templates, setTemplates] = useState<any[]>([]);
  const [formData, setFormData] = useState<TemplateFormData>({
    alertType: "",
    title: "",
    messageTemplate: "",
    severity: "medium",
    description: "",
    variables: [],
    enabled: true,
  });
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [previewData, setPreviewData] = useState<Record<string, any>>({});
  const [validationErrors, setValidationErrors] = useState<string[]>([]);
  const [editingType, setEditingType] = useState<string | null>(null);

  const getAllTemplates = trpc.alertTemplates.getAll.useQuery({
    enabledOnly: false,
  });

  const createOrUpdateMutation = trpc.alertTemplates.createOrUpdate.useMutation(
    {
      onSuccess: () => {
        toast.success(
          editingType
            ? "Template updated successfully"
            : "Template created successfully"
        );
        getAllTemplates.refetch();
        resetForm();
        setIsDialogOpen(false);
      },
      onError: (error) => {
        toast.error(`Error: ${error.message}`);
      },
    }
  );

  const deleteMutation = trpc.alertTemplates.delete.useMutation({
    onSuccess: () => {
      toast.success("Template deleted successfully");
      getAllTemplates.refetch();
    },
    onError: (error) => {
      toast.error(`Error: ${error.message}`);
    },
  });

  const validateMutation = trpc.alertTemplates.validate.useQuery(
    {
      title: formData.title,
      messageTemplate: formData.messageTemplate,
      variables: formData.variables,
    },
    { enabled: formData.title.length > 0 || formData.messageTemplate.length > 0 }
  );

  const getPreviewMutation = trpc.alertTemplates.getPreview.useQuery(
    {
      alertType: editingType || formData.alertType,
      sampleData: previewData,
    },
    { enabled: isPreviewOpen && (editingType || formData.alertType).length > 0 }
  );

  useEffect(() => {
    if (getAllTemplates.data) {
      setTemplates(getAllTemplates.data);
    }
  }, [getAllTemplates.data]);

  const resetForm = () => {
    setFormData({
      alertType: "",
      title: "",
      messageTemplate: "",
      severity: "medium",
      description: "",
      variables: [],
      enabled: true,
    });
    setEditingType(null);
    setPreviewData({});
    setValidationErrors([]);
  };

  const handleSubmit = async () => {
    if (!formData.alertType || !formData.title || !formData.messageTemplate) {
      toast.error("Please fill in all required fields");
      return;
    }

    if (validateMutation.data?.missingVars.length > 0) {
      setValidationErrors(
        validateMutation.data.missingVars.map(
          (v) => `Missing variable: ${v}`
        )
      );
      return;
    }

    await createOrUpdateMutation.mutateAsync({
      alertType: formData.alertType,
      title: formData.title,
      messageTemplate: formData.messageTemplate,
      severity: formData.severity,
      description: formData.description,
      variables: validateMutation.data?.extractedVariables || [],
      enabled: formData.enabled,
    });
  };

  const handleEdit = (template: any) => {
    setFormData({
      alertType: template.alertType,
      title: template.title,
      messageTemplate: template.messageTemplate,
      severity: template.severity,
      description: template.description || "",
      variables: template.variables || [],
      enabled: template.enabled,
    });
    setEditingType(template.alertType);
    setIsDialogOpen(true);
  };

  const handleDelete = (alertType: string) => {
    if (confirm(`Delete template for "${alertType}"?`)) {
      deleteMutation.mutate({ alertType });
    }
  };

  const handlePreviewSampleData = (variable: string, value: string) => {
    setPreviewData({ ...previewData, [variable]: value });
  };

  return (
    <div className="space-y-6 p-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold">Alert Templates</h1>
          <p className="text-gray-600 mt-2">
            Customize alert titles, messages, and severity levels without code
            changes
          </p>
        </div>
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogTrigger asChild>
            <Button onClick={() => resetForm()}>
              <Plus className="w-4 h-4 mr-2" />
              New Template
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>
                {editingType ? "Edit Template" : "Create New Template"}
              </DialogTitle>
              <DialogDescription>
                Define how alerts are displayed to users
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4">
              {/* Alert Type */}
              <div>
                <label className="block text-sm font-medium mb-2">
                  Alert Type *
                </label>
                <Input
                  placeholder="e.g., error_rate, response_time, sync_failed"
                  value={formData.alertType}
                  onChange={(e) =>
                    setFormData({ ...formData, alertType: e.target.value })
                  }
                  disabled={!!editingType}
                />
              </div>

              {/* Title */}
              <div>
                <label className="block text-sm font-medium mb-2">
                  Alert Title *
                </label>
                <Input
                  placeholder="e.g., Error Rate Spike - {{service}}"
                  value={formData.title}
                  onChange={(e) =>
                    setFormData({ ...formData, title: e.target.value })
                  }
                />
              </div>

              {/* Message Template */}
              <div>
                <label className="block text-sm font-medium mb-2">
                  Message Template *
                </label>
                <Textarea
                  placeholder="e.g., Error rate for {{service}} has exceeded {{threshold}}% (current: {{currentRate}}%)"
                  value={formData.messageTemplate}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      messageTemplate: e.target.value,
                    })
                  }
                  rows={4}
                />
              </div>

              {/* Severity */}
              <div>
                <label className="block text-sm font-medium mb-2">
                  Severity
                </label>
                <Select value={formData.severity} onValueChange={(value: any) =>
                  setFormData({ ...formData, severity: value })
                }>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="low">Low</SelectItem>
                    <SelectItem value="medium">Medium</SelectItem>
                    <SelectItem value="high">High</SelectItem>
                    <SelectItem value="critical">Critical</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Description */}
              <div>
                <label className="block text-sm font-medium mb-2">
                  Description
                </label>
                <Textarea
                  placeholder="Internal notes about this template"
                  value={formData.description}
                  onChange={(e) =>
                    setFormData({ ...formData, description: e.target.value })
                  }
                  rows={2}
                />
              </div>

              {/* Validation Results */}
              {validateMutation.data && (
                <Card className={validateMutation.data.valid ? "bg-green-50" : "bg-red-50"}>
                  <CardContent className="pt-4">
                    <div className="space-y-2">
                      <p className="font-medium">
                        Extracted Variables:{" "}
                        {validateMutation.data.extractedVariables.length > 0
                          ? validateMutation.data.extractedVariables.join(", ")
                          : "None"}
                      </p>
                      {validateMutation.data.missingVars.length > 0 && (
                        <p className="text-red-600">
                          Missing: {validateMutation.data.missingVars.join(", ")}
                        </p>
                      )}
                      {validateMutation.data.unusedVars.length > 0 && (
                        <p className="text-yellow-600">
                          Unused: {validateMutation.data.unusedVars.join(", ")}
                        </p>
                      )}
                    </div>
                  </CardContent>
                </Card>
              )}

              {/* Preview Button */}
              {validateMutation.data?.valid && (
                <Dialog open={isPreviewOpen} onOpenChange={setIsPreviewOpen}>
                  <DialogTrigger asChild>
                    <Button variant="outline" className="w-full">
                      <Eye className="w-4 h-4 mr-2" />
                      Preview Template
                    </Button>
                  </DialogTrigger>
                  <DialogContent>
                    <DialogHeader>
                      <DialogTitle>Template Preview</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-4">
                      {/* Sample Data Inputs */}
                      {validateMutation.data?.extractedVariables.map((variable) => (
                        <div key={variable}>
                          <label className="block text-sm font-medium mb-1">
                            {variable}
                          </label>
                          <Input
                            placeholder={`Enter sample value for {{${variable}}}}`}
                            value={previewData[variable] || ""}
                            onChange={(e) =>
                              handlePreviewSampleData(variable, e.target.value)
                            }
                          />
                        </div>
                      ))}

                      {/* Preview Output */}
                      {getPreviewMutation.data && (
                        <Card className="bg-gray-50">
                          <CardHeader>
                            <CardTitle className="text-base">
                              {getPreviewMutation.data.title}
                            </CardTitle>
                          </CardHeader>
                          <CardContent>
                            <p className="text-sm text-gray-700">
                              {getPreviewMutation.data.message}
                            </p>
                          </CardContent>
                        </Card>
                      )}
                    </div>
                  </DialogContent>
                </Dialog>
              )}

              {/* Enabled Toggle */}
              <div className="flex items-center space-x-2">
                <input
                  type="checkbox"
                  id="enabled"
                  checked={formData.enabled}
                  onChange={(e) =>
                    setFormData({ ...formData, enabled: e.target.checked })
                  }
                  className="rounded"
                />
                <label htmlFor="enabled" className="text-sm font-medium">
                  Enabled
                </label>
              </div>

              {/* Submit Button */}
              <Button
                onClick={handleSubmit}
                disabled={createOrUpdateMutation.isPending}
                className="w-full"
              >
                {createOrUpdateMutation.isPending
                  ? "Saving..."
                  : editingType
                    ? "Update Template"
                    : "Create Template"}
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {/* Templates Table */}
      <Card>
        <CardHeader>
          <CardTitle>Alert Templates</CardTitle>
          <CardDescription>
            {templates.length} template{templates.length !== 1 ? "s" : ""} configured
          </CardDescription>
        </CardHeader>
        <CardContent>
          {templates.length === 0 ? (
            <div className="flex items-center justify-center py-8 text-gray-500">
              <AlertCircle className="w-5 h-5 mr-2" />
              No templates yet. Create one to get started.
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Alert Type</TableHead>
                  <TableHead>Title</TableHead>
                  <TableHead>Severity</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {templates.map((template) => (
                  <TableRow key={template.alertType}>
                    <TableCell className="font-medium">
                      {template.alertType}
                    </TableCell>
                    <TableCell>{template.title}</TableCell>
                    <TableCell>
                      <Badge className={SEVERITY_COLORS[template.severity]}>
                        {template.severity}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <Badge variant={template.enabled ? "default" : "secondary"}>
                        {template.enabled ? "Enabled" : "Disabled"}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-right space-x-2">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleEdit(template)}
                      >
                        <Edit2 className="w-4 h-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDelete(template.alertType)}
                      >
                        <Trash2 className="w-4 h-4 text-red-600" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
