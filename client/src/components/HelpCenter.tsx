import React, { useState, useMemo } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Search, X, BookOpen, MessageCircle, FileText, Lightbulb } from 'lucide-react';

export interface HelpArticle {
  id: string;
  title: string;
  description: string;
  category: 'guide' | 'faq' | 'troubleshooting' | 'video';
  content: string;
  keywords: string[];
  relatedArticles?: string[];
}

export interface HelpCenterProps {
  articles: HelpArticle[];
  onClose?: () => void;
  isOpen?: boolean;
}

export const HelpCenter: React.FC<HelpCenterProps> = ({
  articles,
  onClose,
  isOpen = true,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedArticle, setSelectedArticle] = useState<HelpArticle | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);

  const filteredArticles = useMemo(() => {
    return articles.filter((article) => {
      const matchesSearch =
        searchQuery === '' ||
        article.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        article.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
        article.keywords.some((kw) =>
          kw.toLowerCase().includes(searchQuery.toLowerCase())
        );

      const matchesCategory =
        selectedCategory === null || article.category === selectedCategory;

      return matchesSearch && matchesCategory;
    });
  }, [searchQuery, selectedCategory, articles]);

  const categories = [
    { id: 'guide', label: 'Guides', icon: BookOpen },
    { id: 'faq', label: 'FAQ', icon: MessageCircle },
    { id: 'troubleshooting', label: 'Troubleshooting', icon: Lightbulb },
    { id: 'video', label: 'Videos', icon: FileText },
  ];

  const getCategoryIcon = (category: string) => {
    const cat = categories.find((c) => c.id === category);
    return cat ? <cat.icon size={16} /> : null;
  };

  if (!isOpen) {
    return null;
  }

  if (selectedArticle) {
    return (
      <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
        <Card className="w-full max-w-2xl max-h-[90vh] overflow-y-auto">
          <CardHeader className="sticky top-0 bg-white border-b flex items-center justify-between">
            <div>
              <CardTitle>{selectedArticle.title}</CardTitle>
              <CardDescription className="flex items-center gap-2 mt-2">
                {getCategoryIcon(selectedArticle.category)}
                <span className="capitalize">{selectedArticle.category}</span>
              </CardDescription>
            </div>
            <button
              onClick={() => setSelectedArticle(null)}
              className="text-gray-400 hover:text-gray-600"
            >
              <X size={20} />
            </button>
          </CardHeader>

          <CardContent className="pt-6 space-y-6">
            <div className="prose prose-sm max-w-none">
              {selectedArticle.content}
            </div>

            {selectedArticle.relatedArticles && selectedArticle.relatedArticles.length > 0 && (
              <div className="border-t pt-6">
                <h4 className="font-semibold text-sm mb-3">Related Articles</h4>
                <div className="space-y-2">
                  {selectedArticle.relatedArticles.map((relatedId) => {
                    const related = articles.find((a) => a.id === relatedId);
                    return related ? (
                      <button
                        key={related.id}
                        onClick={() => setSelectedArticle(related)}
                        className="block w-full text-left p-3 rounded-lg hover:bg-gray-50 border border-gray-200 hover:border-gray-300 transition-colors"
                      >
                        <div className="font-sm text-blue-600 hover:text-blue-700">
                          {related.title}
                        </div>
                        <div className="text-xs text-gray-500 mt-1">
                          {related.description}
                        </div>
                      </button>
                    ) : null;
                  })}
                </div>
              </div>
            )}

            <div className="flex gap-2 pt-4 border-t">
              <Button
                variant="outline"
                onClick={() => setSelectedArticle(null)}
              >
                Back to Help
              </Button>
              <Button
                variant="outline"
                asChild
              >
                <a href="mailto:support@lendautomate.com?subject=Help%20Request">
                  Contact Support
                </a>
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
      <Card className="w-full max-w-3xl max-h-[90vh] overflow-y-auto">
        <CardHeader className="sticky top-0 bg-white border-b flex items-center justify-between">
          <div>
            <CardTitle>Help Center</CardTitle>
            <CardDescription>Find answers and get support</CardDescription>
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600"
          >
            <X size={20} />
          </button>
        </CardHeader>

        <CardContent className="pt-6 space-y-6">
          {/* Search */}
          <div className="relative">
            <Search className="absolute left-3 top-3 text-gray-400" size={18} />
            <Input
              placeholder="Search help articles..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10"
            />
          </div>

          {/* Categories */}
          <div className="flex flex-wrap gap-2">
            <Button
              variant={selectedCategory === null ? 'default' : 'outline'}
              size="sm"
              onClick={() => setSelectedCategory(null)}
            >
              All
            </Button>
            {categories.map((cat) => (
              <Button
                key={cat.id}
                variant={selectedCategory === cat.id ? 'default' : 'outline'}
                size="sm"
                onClick={() => setSelectedCategory(cat.id)}
                className="flex items-center gap-2"
              >
                <cat.icon size={14} />
                {cat.label}
              </Button>
            ))}
          </div>

          {/* Articles grid */}
          {filteredArticles.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredArticles.map((article) => (
                <button
                  key={article.id}
                  onClick={() => setSelectedArticle(article)}
                  className="text-left p-4 rounded-lg border border-gray-200 hover:border-gray-300 hover:bg-gray-50 transition-colors"
                >
                  <div className="flex items-start gap-3">
                    <div className="text-blue-600 mt-1">
                      {getCategoryIcon(article.category)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <h4 className="font-semibold text-gray-900 mb-1 line-clamp-2">
                        {article.title}
                      </h4>
                      <p className="text-sm text-gray-600 line-clamp-2">
                        {article.description}
                      </p>
                      <div className="flex items-center gap-1 mt-2 text-xs text-gray-500">
                        <span className="capitalize">{article.category}</span>
                      </div>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          ) : (
            <div className="text-center py-8">
              <p className="text-gray-500 mb-4">
                No articles found for "{searchQuery}"
              </p>
              <Button
                variant="outline"
                onClick={() => setSearchQuery('')}
              >
                Clear search
              </Button>
            </div>
          )}

          {/* Contact support */}
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
            <h4 className="font-semibold text-blue-900 mb-2">Can't find what you need?</h4>
            <p className="text-sm text-blue-800 mb-3">
              Our support team is here to help. Contact us for assistance.
            </p>
            <Button
              asChild
              size="sm"
            >
              <a href="mailto:support@lendautomate.com">
                Contact Support
              </a>
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};
