import { useState } from 'react';
import { trpc } from '@/lib/trpc';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { toast } from 'sonner';
import {
import { PageHelpButton } from "@/components/PageHelpButton";
  Plus, Search, Trash2, Edit2, Share2, Star, Copy, X, Check,
  Loader2, Filter, ChevronRight, AlertCircle, Zap
} from 'lucide-react';

interface PromptFormData {
  title: string;
  description: string;
  promptText: string;
  category: string;
  contextType: 'loan' | 'deal' | 'lead' | 'collection' | 'bulk';
  isPublic: boolean;
  tags: string[];
}

const CONTEXT_TYPES = [
  { value: 'loan', label: 'Loan' },
  { value: 'deal', label: 'Deal' },
  { value: 'lead', label: 'Lead' },
  { value: 'collection', label: 'Collection' },
  { value: 'bulk', label: 'Bulk Operations' },
];

const CATEGORIES = [
  { value: 'collection', label: 'Collection' },
  { value: 'underwriting', label: 'Underwriting' },
  { value: 'risk', label: 'Risk Assessment' },
  { value: 'communication', label: 'Communication' },
  { value: 'analysis', label: 'Analysis' },
  { value: 'custom', label: 'Custom' },
];

export default function PromptLibrary() {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('');
  const [contextFilter, setContextFilter] = useState<string>('');
  const [page, setPage] = useState(1);
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [editingPrompt, setEditingPrompt] = useState<any>(null);
  const [formData, setFormData] = useState<PromptFormData>({
    title: '',
    description: '',
    promptText: '',
    category: 'custom',
    contextType: 'loan',
    isPublic: false,
    tags: [],
  });
  const [tagInput, setTagInput] = useState('');

  const utils = trpc.useUtils();

  // Fetch prompts
  const { data: promptsData, isLoading } = trpc.promptLibrary.list.useQuery({
    search,
    category: categoryFilter || undefined,
    contextType: (contextFilter as any) || undefined,
    page,
    limit: 10,
  });

  // Mutations
  const createMutation = trpc.promptLibrary.create.useMutation({
    onSuccess: () => {
      toast.success('Prompt created successfully');
      setShowCreateDialog(false);
      resetForm();
      utils.promptLibrary.list.invalidate();
    },
    onError: (err) => toast.error(err.message),
  });

  const updateMutation = trpc.promptLibrary.update.useMutation({
    onSuccess: () => {
      toast.success('Prompt updated successfully');
      setShowCreateDialog(false);
      setEditingPrompt(null);
      resetForm();
      utils.promptLibrary.list.invalidate();
    },
    onError: (err) => toast.error(err.message),
  });

  const deleteMutation = trpc.promptLibrary.delete.useMutation({
    onSuccess: () => {
      toast.success('Prompt deleted successfully');
      utils.promptLibrary.list.invalidate();
    },
    onError: (err) => toast.error(err.message),
  });

  const incrementUsageMutation = trpc.promptLibrary.incrementUsage.useMutation();

  const resetForm = () => {
    setFormData({
      title: '',
      description: '',
      promptText: '',
      category: 'custom',
      contextType: 'loan',
      isPublic: false,
      tags: [],
    });
    setTagInput('');
  };

  const handleAddTag = () => {
    if (tagInput.trim() && !formData.tags.includes(tagInput.trim())) {
      setFormData({
        ...formData,
        tags: [...formData.tags, tagInput.trim()],
      });
      setTagInput('');
    }
  };

  const handleRemoveTag = (tag: string) => {
    setFormData({
      ...formData,
      tags: formData.tags.filter((t) => t !== tag),
    });
  };

  const handleSavePrompt = async () => {
    if (!formData.title || !formData.promptText) {
      toast.error('Title and prompt text are required');
      return;
    }

    if (editingPrompt) {
      await updateMutation.mutateAsync({
        id: editingPrompt.id,
        ...formData,
      });
    } else {
      await createMutation.mutateAsync(formData);
    }
  };

  const handleEditPrompt = (prompt: any) => {
    setEditingPrompt(prompt);
    setFormData({
      title: prompt.title,
      description: prompt.description || '',
      promptText: prompt.promptText,
      category: prompt.category,
      contextType: prompt.contextType,
      isPublic: prompt.isPublic,
      tags: prompt.tags || [],
    });
    setShowCreateDialog(true);
  };

  const handleCopyPrompt = (prompt: any) => {
    navigator.clipboard.writeText(prompt.promptText);
    toast.success('Prompt copied to clipboard');
    incrementUsageMutation.mutate({ id: prompt.id });
  };

  const handleDeletePrompt = (id: number) => {
    if (confirm('Are you sure you want to delete this prompt?')) {
      deleteMutation.mutate({ id });
    }
  };

  const prompts = promptsData?.prompts || [];
  const total = promptsData?.total || 0;
  const pages = promptsData?.pages || 1;

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <div className="flex items-center justify-between gap-2">
            <h1 className="text-3xl font-bold">Prompt Library</h1>
            <PageHelpButton />
          </div>
          <p className="text-muted-foreground mt-1">Create and manage custom AI prompts for your team</p>
        </div>
        <Dialog open={showCreateDialog} onOpenChange={(open) => {
          setShowCreateDialog(open);
          if (!open) {
            setEditingPrompt(null);
            resetForm();
          }
        }}>
          <DialogTrigger asChild>
            <Button>
              <Plus className="h-4 w-4 mr-2" /> New Prompt
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>{editingPrompt ? 'Edit Prompt' : 'Create New Prompt'}</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 py-4">
              {/* Title */}
              <div>
                <Label htmlFor="title">Title *</Label>
                <Input
                  id="title"
                  value={formData.title}
                  onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                  placeholder="e.g., Collection Follow-up Email"
                  className="mt-1"
                />
              </div>

              {/* Description */}
              <div>
                <Label htmlFor="description">Description</Label>
                <Input
                  id="description"
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="Brief description of when to use this prompt"
                  className="mt-1"
                />
              </div>

              {/* Prompt Text */}
              <div>
                <Label htmlFor="promptText">Prompt Text *</Label>
                <Textarea
                  id="promptText"
                  value={formData.promptText}
                  onChange={(e) => setFormData({ ...formData, promptText: e.target.value })}
                  placeholder="Enter the AI prompt text..."
                  rows={6}
                  className="mt-1 font-mono text-sm"
                />
              </div>

              {/* Category and Context Type */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="category">Category *</Label>
                  <Select value={formData.category} onValueChange={(value) => setFormData({ ...formData, category: value })}>
                    <SelectTrigger className="mt-1">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {CATEGORIES.map((cat) => (
                        <SelectItem key={cat.value} value={cat.value}>
                          {cat.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label htmlFor="contextType">Context Type *</Label>
                  <Select value={formData.contextType} onValueChange={(value: any) => setFormData({ ...formData, contextType: value })}>
                    <SelectTrigger className="mt-1">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {CONTEXT_TYPES.map((ctx) => (
                        <SelectItem key={ctx.value} value={ctx.value}>
                          {ctx.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* Tags */}
              <div>
                <Label htmlFor="tags">Tags</Label>
                <div className="flex gap-2 mt-1">
                  <Input
                    id="tags"
                    value={tagInput}
                    onChange={(e) => setTagInput(e.target.value)}
                    onKeyPress={(e) => e.key === 'Enter' && (e.preventDefault(), handleAddTag())}
                    placeholder="Add a tag and press Enter"
                  />
                  <Button variant="outline" onClick={handleAddTag} size="sm">
                    Add
                  </Button>
                </div>
                {formData.tags.length > 0 && (
                  <div className="flex flex-wrap gap-2 mt-2">
                    {formData.tags.map((tag) => (
                      <Badge key={tag} variant="secondary" className="cursor-pointer" onClick={() => handleRemoveTag(tag)}>
                        {tag} <X className="h-3 w-3 ml-1" />
                      </Badge>
                    ))}
                  </div>
                )}
              </div>

              {/* Public Toggle */}
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="isPublic"
                  checked={formData.isPublic}
                  onChange={(e) => setFormData({ ...formData, isPublic: e.target.checked })}
                  className="rounded"
                />
                <Label htmlFor="isPublic" className="cursor-pointer">
                  Share with team (make public)
                </Label>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setShowCreateDialog(false)}>
                Cancel
              </Button>
              <Button
                onClick={handleSavePrompt}
                disabled={createMutation.isPending || updateMutation.isPending}
              >
                {createMutation.isPending || updateMutation.isPending ? (
                  <><Loader2 className="h-4 w-4 mr-2 animate-spin" /> Saving...</>
                ) : (
                  <>{editingPrompt ? 'Update' : 'Create'} Prompt</>
                )}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>

      {/* Filters */}
      <Card>
        <CardContent className="pt-6">
          <div className="flex gap-4 flex-wrap">
            <div className="flex-1 min-w-64">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search prompts..."
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  className="pl-10"
                />
              </div>
            </div>
            <Select value={categoryFilter} onValueChange={(value) => {
              setCategoryFilter(value);
              setPage(1);
            }}>
              <SelectTrigger className="w-48">
                <SelectValue placeholder="Filter by category" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="">All Categories</SelectItem>
                {CATEGORIES.map((cat) => (
                  <SelectItem key={cat.value} value={cat.value}>
                    {cat.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={contextFilter} onValueChange={(value) => {
              setContextFilter(value);
              setPage(1);
            }}>
              <SelectTrigger className="w-48">
                <SelectValue placeholder="Filter by context" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="">All Contexts</SelectItem>
                {CONTEXT_TYPES.map((ctx) => (
                  <SelectItem key={ctx.value} value={ctx.value}>
                    {ctx.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Prompts Table */}
      <Card>
        <CardHeader>
          <CardTitle>Your Prompts ({total})</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
            </div>
          ) : prompts.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <AlertCircle className="h-12 w-12 text-muted-foreground mb-4" />
              <p className="text-muted-foreground">No prompts found. Create your first prompt to get started!</p>
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Title</TableHead>
                      <TableHead>Category</TableHead>
                      <TableHead>Context</TableHead>
                      <TableHead className="text-center">Uses</TableHead>
                      <TableHead className="text-center">Rating</TableHead>
                      <TableHead className="text-center">Shared</TableHead>
                      <TableHead className="text-right">Actions</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {prompts.map((prompt: any) => (
                      <TableRow key={prompt.id}>
                        <TableCell>
                          <div>
                            <p className="font-medium">{prompt.title}</p>
                            {prompt.description && (
                              <p className="text-xs text-muted-foreground">{prompt.description}</p>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline">{prompt.category}</Badge>
                        </TableCell>
                        <TableCell>
                          <Badge variant="secondary">{prompt.contextType}</Badge>
                        </TableCell>
                        <TableCell className="text-center">
                          <div className="flex items-center justify-center gap-1">
                            <Zap className="h-3 w-3 text-yellow-500" />
                            {prompt.usageCount || 0}
                          </div>
                        </TableCell>
                        <TableCell className="text-center">
                          {prompt.averageRating > 0 ? (
                            <div className="flex items-center justify-center gap-1">
                              <Star className="h-3 w-3 fill-yellow-500 text-yellow-500" />
                              {parseFloat(prompt.averageRating).toFixed(1)}
                            </div>
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </TableCell>
                        <TableCell className="text-center">
                          {prompt.isPublic ? (
                            <Badge className="bg-green-100 text-green-800">Public</Badge>
                          ) : (
                            <Badge variant="outline">Private</Badge>
                          )}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex items-center justify-end gap-2">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleCopyPrompt(prompt)}
                              title="Copy prompt text"
                            >
                              <Copy className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleEditPrompt(prompt)}
                              title="Edit prompt"
                            >
                              <Edit2 className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => handleDeletePrompt(prompt.id)}
                              title="Delete prompt"
                              className="text-destructive hover:text-destructive"
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              {/* Pagination */}
              {pages > 1 && (
                <div className="flex items-center justify-between mt-6 pt-6 border-t">
                  <p className="text-sm text-muted-foreground">
                    Page {page} of {pages}
                  </p>
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setPage(Math.max(1, page - 1))}
                      disabled={page === 1}
                    >
                      Previous
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setPage(Math.min(pages, page + 1))}
                      disabled={page === pages}
                    >
                      Next
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
