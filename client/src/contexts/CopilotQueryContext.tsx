/**
 * CopilotQueryContext
 * Manages global copilot state for search bar integration
 */

import { createContext, useContext, useState, useCallback, ReactNode } from 'react';

export interface CopilotQuery {
  query: string;
  context?: Record<string, any>;
  timestamp: number;
}

interface CopilotQueryContextType {
  pendingQuery: CopilotQuery | null;
  setPendingQuery: (query: CopilotQuery | null) => void;
  isProcessing: boolean;
  setIsProcessing: (processing: boolean) => void;
  submitQuery: (query: string, context?: Record<string, any>) => void;
}

const CopilotQueryContext = createContext<CopilotQueryContextType | undefined>(undefined);

export function CopilotQueryProvider({ children }: { children: ReactNode }) {
  const [pendingQuery, setPendingQuery] = useState<CopilotQuery | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);

  const submitQuery = useCallback((query: string, context?: Record<string, any>) => {
    setPendingQuery({
      query,
      context,
      timestamp: Date.now(),
    });
    setIsProcessing(true);
  }, []);

  return (
    <CopilotQueryContext.Provider
      value={{
        pendingQuery,
        setPendingQuery,
        isProcessing,
        setIsProcessing,
        submitQuery,
      }}
    >
      {children}
    </CopilotQueryContext.Provider>
  );
}

export function useCopilotQuery() {
  const context = useContext(CopilotQueryContext);
  if (!context) {
    throw new Error('useCopilotQuery must be used within CopilotQueryProvider');
  }
  return context;
}
