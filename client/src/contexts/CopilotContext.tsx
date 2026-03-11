/**
 * CopilotContext
 * Global context for managing copilot state and access from anywhere in the app
 */

import React, { createContext, useContext, useState, useCallback, ReactNode } from 'react';

export interface CopilotContextType {
  // Copilot window state
  isOpen: boolean;
  openCopilot: (initialMessage?: string, context?: Record<string, any>) => void;
  closeCopilot: () => void;
  toggleCopilot: () => void;

  // Current context
  currentContext: Record<string, any> | null;
  setContext: (context: Record<string, any>) => void;

  // Initial message
  initialMessage: string | null;
  setInitialMessage: (message: string) => void;

  // Search mode vs ask mode
  isSearchMode: boolean;
  setSearchMode: (isSearch: boolean) => void;
}

const CopilotContext = createContext<CopilotContextType | undefined>(undefined);

export function CopilotProvider({ children }: { children: ReactNode }) {
  const [isOpen, setIsOpen] = useState(false);
  const [currentContext, setCurrentContext] = useState<Record<string, any> | null>(null);
  const [initialMessage, setInitialMessage] = useState<string | null>(null);
  const [isSearchMode, setIsSearchMode] = useState(false);

  const openCopilot = useCallback((initialMessage?: string, context?: Record<string, any>) => {
    setIsOpen(true);
    if (initialMessage) setInitialMessage(initialMessage);
    if (context) setCurrentContext(context);
  }, []);

  const closeCopilot = useCallback(() => {
    setIsOpen(false);
    setInitialMessage(null);
  }, []);

  const toggleCopilot = useCallback(() => {
    setIsOpen(prev => !prev);
  }, []);

  const value: CopilotContextType = {
    isOpen,
    openCopilot,
    closeCopilot,
    toggleCopilot,
    currentContext,
    setContext: setCurrentContext,
    initialMessage,
    setInitialMessage,
    isSearchMode,
    setSearchMode: setIsSearchMode,
  };

  return (
    <CopilotContext.Provider value={value}>
      {children}
    </CopilotContext.Provider>
  );
}

export function useCopilot(): CopilotContextType {
  const context = useContext(CopilotContext);
  if (!context) {
    throw new Error('useCopilot must be used within CopilotProvider');
  }
  return context;
}
