import { useEffect, useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Edit2, Trash2, Plus, Save, X } from 'lucide-react';
import { trpc } from '@/lib/trpc';
import { useAuth } from '@/_core/hooks/useAuth';
import { PageHelpButton } from "@/components/PageHelpButton";

interface HelpContent {
  id: number;
  templateId: string;
  pageId: string;
  title: string;
  description?: string;
  tips?: string[];
  shortcuts?: Array<{ key: string; description: string }>;
  relatedResources?: Array<{ title: string; url: string; type: string }>;
  videoUrl?: string;
  videoTitle?: string;
  documentationUrl?: string;
  isActive: boolean;
}

export default function HelpContentManagementCMS() {
  const { user } = useAuth();
  const [contents, setContents] = useState<HelpContent[]>([]);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [formData, setFormData] = useState<Partial<HelpContent>>({});
  const [showDialog, setShowDialog] = useState(false);

  const allContentQuery = trpc.helpAnalytics.getAllContent.useQuery(undefined, { enabled: !!user });
  const createMutation = trpc.helpAnalytics.createContent.useMutation();
  const updateMutation = trpc.helpAnalytics.updateContent.useMutation();
  const deleteMutation = trpc.helpAnalytics.deleteContent.useMutation();
  const toggleMutation = trpc.helpAnalytics.toggleContentActive.useMutation();

  useEffect(() => {
    if (allContentQuery.data) {
      setContents(allContentQuery.data as HelpContent[]);
    }
  }, [allContentQuery.data]);

  const handleEdit = (content: HelpContent) => {
    setFormData(content);
    setEditingId(content.id);
    setShowDialog(true);
  };

  const handleCreate = () => {
    setFormData({});
    setEditingId(null);
    setShowDialog(true);
  };

  const handleSave = async () => {
    try {
      if (editingId) {
        await updateMutation.mutateAsync({
          id: editingId,
          ...formData,
        });
      } else {
        await createMutation.mutateAsync({
          templateId: formData.templateId || 'default',
          pageId: formData.pageId || '',
          title: formData.title || '',
          description: formData.description,
          tips: formData.tips,
          shortcuts: formData.shortcuts,
          relatedResources: formData.relatedResources,
          videoUrl: formData.videoUrl,
          videoTitle: formData.videoTitle,
          documentationUrl: formData.documentationUrl,
        });
      }
      setShowDialog(false);
      allContentQuery.refetch();
    } catch (error) {
      console.error('Error saving help content:', error);
    }
  };

  const handleDelete = async (id: number) => {
    if (confirm('Are you sure you want to delete this help content?')) {
      await deleteMutation.mutateAsync({ id });
      allContentQuery.refetch();
    }
  };

  const handleToggle = async (id: number, isActive: boolean) => {
    await toggleMutation.mutateAsync({ id, isActive: !isActive });
    allContentQuery.refetch();
  };

  return (
    <div className="space-y-6 p-6">
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center justify-between gap-2">
            <h1 className="text-3xl font-bold">Help Content Management</h1>
            <PageHelpButton />
          </div>
          <p className="text-gray-600 mt-1">Create and manage help content for all pages without code changes</p>
        </div>
        <Dialog open={showDialog} onOpenChange={setShowDialog}>
          <DialogTrigger asChild>
            <Button onClick={handleCreate} className="gap-2">
              <Plus className="w-4 h-4" />
              Add Help Content
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>{editingId ? 'Edit Help Content' : 'Create Help Content'}</DialogTitle>
              <DialogDescription>
                {editingId ? 'Update the help content below' : 'Create new help content for a page'}
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4">
              {/* Template ID */}
              <div>
                <label className="block text-sm font-medium mb-1">Template Type</label>
                <select
                  value={formData.templateId || 'default'}
                  onChange={(e) => setFormData({ ...formData, templateId: e.target.value })}
                  className="w-full px-3 py-2 border rounded-md"
                >
                  <option value="default">Default</option>
                  <option value="admin">Admin</option>
                  <option value="compliance">Compliance</option>
                  <option value="reports">Reports</option>
                  <option value="analytics">Analytics</option>
                  <option value="loans">Loans</option>
                  <option value="auth">Auth</option>
                  <option value="notifications">Notifications</option>
                </select>
              </div>

              {/* Page ID */}
              <div>
                <label className="block text-sm font-medium mb-1">Page ID</label>
                <Input
                  value={formData.pageId || ''}
                  onChange={(e) => setFormData({ ...formData, pageId: e.target.value })}
                  placeholder="e.g., dashboard, leads, deals"
                />
              </div>

              {/* Title */}
              <div>
                <label className="block text-sm font-medium mb-1">Title</label>
                <Input
                  value={formData.title || ''}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  placeholder="Help section title"
                />
              </div>

              {/* Description */}
              <div>
                <label className="block text-sm font-medium mb-1">Description</label>
                <Textarea
                  value={formData.description || ''}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="Detailed help description"
                  rows={3}
                />
              </div>

              {/* Video URL */}
              <div>
                <label className="block text-sm font-medium mb-1">Video URL</label>
                <Input
                  value={formData.videoUrl || ''}
                  onChange={(e) => setFormData({ ...formData, videoUrl: e.target.value })}
                  placeholder="https://youtube.com/..."
                />
              </div>

              {/* Documentation URL */}
              <div>
                <label className="block text-sm font-medium mb-1">Documentation URL</label>
                <Input
                  value={formData.documentationUrl || ''}
                  onChange={(e) => setFormData({ ...formData, documentationUrl: e.target.value })}
                  placeholder="https://docs.example.com/..."
                />
              </div>

              {/* Save Button */}
              <div className="flex gap-2 pt-4">
                <Button onClick={handleSave} disabled={createMutation.isPending || updateMutation.isPending} className="gap-2">
                  <Save className="w-4 h-4" />
                  {createMutation.isPending || updateMutation.isPending ? 'Saving...' : 'Save'}
                </Button>
                <Button variant="outline" onClick={() => setShowDialog(false)}>
                  Cancel
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {/* Content List */}
      <div className="space-y-3">
        {contents.length === 0 ? (
          <Card>
            <CardContent className="py-8 text-center text-gray-500">
              No help content created yet. Click "Add Help Content" to get started.
            </CardContent>
          </Card>
        ) : (
          contents.map((content) => (
            <Card key={content.id}>
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <CardTitle className="text-lg">{content.title}</CardTitle>
                      <span className={`px-2 py-1 text-xs rounded-full ${content.isActive ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-700'}`}>
                        {content.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </div>
                    <CardDescription className="mt-1">
                      Page: <span className="font-semibold">{content.pageId}</span> • Template: <span className="font-semibold">{content.templateId}</span>
                    </CardDescription>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleToggle(content.id, content.isActive)}
                      className="gap-1"
                    >
                      {content.isActive ? 'Deactivate' : 'Activate'}
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => handleEdit(content)}
                      className="gap-1"
                    >
                      <Edit2 className="w-4 h-4" />
                      Edit
                    </Button>
                    <Button
                      variant="destructive"
                      size="sm"
                      onClick={() => handleDelete(content.id)}
                      className="gap-1"
                    >
                      <Trash2 className="w-4 h-4" />
                      Delete
                    </Button>
                  </div>
                </div>
              </CardHeader>
              {content.description && (
                <CardContent className="pt-0">
                  <p className="text-sm text-gray-600 line-clamp-2">{content.description}</p>
                  {(content.videoUrl || content.documentationUrl) && (
                    <div className="flex gap-3 mt-3">
                      {content.videoUrl && (
                        <a href={content.videoUrl} target="_blank" rel="noopener noreferrer" className="text-sm text-blue-600 hover:underline">
                          📹 Video Tutorial
                        </a>
                      )}
                      {content.documentationUrl && (
                        <a href={content.documentationUrl} target="_blank" rel="noopener noreferrer" className="text-sm text-blue-600 hover:underline">
                          📖 Documentation
                        </a>
                      )}
                    </div>
                  )}
                </CardContent>
              )}
            </Card>
          ))
        )}
      </div>
    </div>
  );
}
