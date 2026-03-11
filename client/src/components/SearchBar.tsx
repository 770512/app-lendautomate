/**
 * SearchBar Component
 * Integrated search/ask bar for accessing copilot from anywhere in the app
 */

import { useState, useEffect } from 'react';
import { Search, Sparkles, X } from 'lucide-react';
import { useCopilot } from '@/contexts/CopilotContext';
import { useLocation } from 'wouter';

interface SearchBarProps {
  className?: string;
}

export function SearchBar({ className = '' }: SearchBarProps) {
  const [query, setQuery] = useState('');
  const [isSearchMode, setIsSearchMode] = useState(true);
  const { openCopilot, setSearchMode } = useCopilot();
  const [location] = useLocation();

  // Keyboard shortcut: Cmd+K or Ctrl+K to focus search
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        const input = document.getElementById('search-bar-input') as HTMLInputElement;
        if (input) input.focus();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;

    // Detect context based on current route
    const context = detectContext(location);

    // Open copilot with the query
    setSearchMode(isSearchMode);
    openCopilot(query, context);
    setQuery('');
  };

  const handleToggleMode = () => {
    setIsSearchMode(!isSearchMode);
  };

  return (
    <form onSubmit={handleSubmit} className={`w-full max-w-md ${className}`}>
      <div className="relative flex items-center">
        {/* Search/Ask input */}
        <div className="flex-1 flex items-center gap-2 px-4 py-2.5 rounded-lg border border-input bg-background hover:bg-accent/50 transition-colors">
          {isSearchMode ? (
            <Search className="w-4 h-4 text-muted-foreground flex-shrink-0" />
          ) : (
            <Sparkles className="w-4 h-4 text-blue-500 flex-shrink-0" />
          )}

          <input
            id="search-bar-input"
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={isSearchMode ? 'Search...' : 'Ask AI...'}
            className="flex-1 bg-transparent outline-none text-sm placeholder:text-muted-foreground"
          />

          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="text-muted-foreground hover:text-foreground transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Mode toggle button */}
        <button
          type="button"
          onClick={handleToggleMode}
          className="ml-2 px-3 py-2 rounded-lg border border-input bg-background hover:bg-accent text-xs font-medium transition-colors"
          title={isSearchMode ? 'Switch to Ask mode' : 'Switch to Search mode'}
        >
          {isSearchMode ? 'Ask' : 'Search'}
        </button>

        {/* Keyboard shortcut hint */}
        <div className="ml-2 hidden sm:flex items-center gap-1 px-2 py-1 rounded bg-muted text-xs text-muted-foreground">
          <span>⌘K</span>
        </div>
      </div>
    </form>
  );
}

/**
 * Detect context based on current route
 */
function detectContext(location: string): Record<string, any> {
  const context: Record<string, any> = {
    currentRoute: location,
  };

  // Deal context
  if (location.includes('/deals/')) {
    const dealId = extractIdFromPath(location, '/deals/');
    if (dealId) {
      context.contextType = 'deal';
      context.dealId = parseInt(dealId);
    }
  }

  // Loan context
  if (location.includes('/loans/') && !location.includes('/loans/delinquent') && !location.includes('/loans/maturing')) {
    const loanId = extractIdFromPath(location, '/loans/');
    if (loanId) {
      context.contextType = 'loan';
      context.loanId = parseInt(loanId);
    }
  }

  // Collections context
  if (location.includes('/collections')) {
    context.contextType = 'collections';
  }

  // Delinquent loans context
  if (location.includes('/loans/delinquent')) {
    context.contextType = 'delinquent_loans';
  }

  // Lead context
  if (location.includes('/leads/') && !location.includes('/leads/intake')) {
    const leadId = extractIdFromPath(location, '/leads/');
    if (leadId) {
      context.contextType = 'lead';
      context.leadId = parseInt(leadId);
    }
  }

  // Fund context
  if (location.includes('/funds/')) {
    const fundId = extractIdFromPath(location, '/funds/');
    if (fundId) {
      context.contextType = 'fund';
      context.fundId = parseInt(fundId);
    }
  }

  return context;
}

/**
 * Extract ID from path
 */
function extractIdFromPath(path: string, prefix: string): string | null {
  const match = path.match(new RegExp(`${prefix.replace(/\//g, '\\/')}([^/]+)`));
  return match ? match[1] : null;
}
