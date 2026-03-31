/**
 * SimpleSearchBar Component
 * Minimal search bar for accessing copilot from the app header
 */

import { useState } from 'react';
import { Search, Sparkles } from 'lucide-react';
import { useCopilotQuery } from '@/contexts/CopilotQueryContext';

interface SimpleSearchBarProps {
  onAskClick?: (query: string) => void;
  className?: string;
}

export function SimpleSearchBar({ onAskClick, className = '' }: SimpleSearchBarProps) {
  const [query, setQuery] = useState('');
  const { submitQuery } = useCopilotQuery();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (query.trim()) {
      // Submit query to copilot context
      submitQuery(query);
      // Also call onAskClick if provided
      if (onAskClick) {
        onAskClick(query);
      }
      setQuery('');
    }
  };

  return (
    <form onSubmit={handleSubmit} className={`w-full max-w-md ${className}`}>
      <div className="flex items-center gap-2">
        {/* Search input */}
        <div className="flex-1 flex items-center gap-2 px-3 py-2 rounded-lg border border-input bg-background hover:bg-accent/50 transition-colors">
          <Search className="w-4 h-4 text-muted-foreground flex-shrink-0" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Ask AI..."
            className="flex-1 bg-transparent outline-none text-sm placeholder:text-muted-foreground"
          />
          <kbd className="hidden sm:inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded border border-border bg-muted text-[10px] text-muted-foreground font-mono select-none">
            ⌘K
          </kbd>
        </div>

        {/* Ask button */}
        <button
          type="submit"
          disabled={!query.trim()}
          className="px-3 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
        >
          <Sparkles className="w-4 h-4" />
          <span className="hidden sm:inline">Ask</span>
        </button>
      </div>
    </form>
  );
}
