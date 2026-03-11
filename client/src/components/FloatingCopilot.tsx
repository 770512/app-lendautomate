/**
 * Floating Copilot Chat Window
 * A prominent, draggable chat window for AI assistance on deal pages
 */

import { useState, useRef, useEffect, useCallback } from 'react';
import { X, Minimize2, Maximize2, MessageCircle, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DealCopilot } from '@/components/DealCopilot';
import { cn } from '@/lib/utils';
import { useCopilotQuery } from '@/contexts/CopilotQueryContext';

const FLOATING_COPILOT_STORAGE_KEY = 'floating-copilot-state';

interface FloatingCopilotProps {
  dealId?: number;
  context?: Record<string, any>;
  initialMessage?: string;
  onMessageSent?: () => void;
  className?: string;
}

export function FloatingCopilot({ dealId, context, initialMessage, onMessageSent, className }: FloatingCopilotProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [position, setPosition] = useState({ x: typeof window !== 'undefined' ? Math.max(10, window.innerWidth - 520) : 20, y: 100 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const [pendingMessage, setPendingMessage] = useState<string | null>(null);
  const windowRef = useRef<HTMLDivElement>(null);
  const { pendingQuery, setPendingQuery, setIsProcessing } = useCopilotQuery();

  // Persist state to localStorage
  useEffect(() => {
    const savedState = localStorage.getItem(FLOATING_COPILOT_STORAGE_KEY);
    if (savedState) {
      try {
        const { isOpen: savedIsOpen, isMinimized: savedIsMinimized, position: savedPosition } = JSON.parse(savedState);
        setIsOpen(savedIsOpen);
        setIsMinimized(savedIsMinimized);
        setPosition(savedPosition);
      } catch (e) {
        // Ignore parse errors
      }
    }
  }, []);

  // Save state to localStorage
  useEffect(() => {
    localStorage.setItem(FLOATING_COPILOT_STORAGE_KEY, JSON.stringify({ isOpen, isMinimized, position }));
  }, [isOpen, isMinimized, position]);

  // Handle drag start
  const handleMouseDown = (e: React.MouseEvent) => {
    if ((e.target as HTMLElement).closest('button, textarea, input')) return;
    
    setIsDragging(true);
    const rect = windowRef.current?.getBoundingClientRect();
    if (rect) {
      setDragOffset({
        x: e.clientX - rect.left,
        y: e.clientY - rect.top,
      });
    }
  };

  // Handle drag move
  useEffect(() => {
    if (!isDragging) return;

    const handleMouseMove = (e: MouseEvent) => {
      setPosition({
        x: e.clientX - dragOffset.x,
        y: e.clientY - dragOffset.y,
      });
    };

    const handleMouseUp = () => {
      setIsDragging(false);
    };

    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseup', handleMouseUp);

    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isDragging, dragOffset]);

  // Listen for pending queries from search bar
  useEffect(() => {
    if (pendingQuery) {
      // Open copilot and set pending message
      setIsOpen(true);
      setIsMinimized(false);
      setPendingMessage(pendingQuery.query);
      // Clear the pending query after processing
      setPendingQuery(null);
      setIsProcessing(false);
    }
  }, [pendingQuery, setPendingQuery, setIsProcessing]);

  if (!isOpen) {
    return (
      <button
        onClick={() => setIsOpen(true)}
        className={cn(
          'fixed bottom-6 right-6 z-40 p-3 rounded-full bg-gradient-to-r from-blue-600 to-blue-700 text-white shadow-lg hover:shadow-xl transition-all hover:scale-110',
          className
        )}
        title="Open AI Copilot"
      >
        <Sparkles className="w-6 h-6" />
      </button>
    );
  }

  return (
    <div
      ref={windowRef}
      className="fixed z-50 w-[500px] bg-white rounded-lg shadow-2xl border border-gray-200 overflow-hidden flex flex-col"
      style={{
        left: `${position.x}px`,
        top: `${position.y}px`,
        cursor: isDragging ? 'grabbing' : 'grab',
      }}
    >
      {/* Header */}
      <div
        onMouseDown={handleMouseDown}
        className="bg-gradient-to-r from-blue-600 to-blue-700 text-white p-4 flex items-center justify-between cursor-grab active:cursor-grabbing"
      >
        <div className="flex items-center gap-2">
          <Sparkles className="w-5 h-5" />
          <h3 className="font-semibold">Deal Copilot</h3>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setIsMinimized(!isMinimized)}
            className="text-white hover:bg-blue-600"
          >
            {isMinimized ? (
              <Maximize2 className="w-4 h-4" />
            ) : (
              <Minimize2 className="w-4 h-4" />
            )}
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setIsOpen(false)}
            className="text-white hover:bg-blue-600"
          >
            <X className="w-4 h-4" />
          </Button>
        </div>
      </div>

      {/* Content */}
      {!isMinimized && (
        <div className="flex-1 min-h-[400px] max-h-[600px] overflow-y-auto bg-white">
          {dealId ? (
            <DealCopilot
              dealId={dealId}
              height="100%"
              showTabs={false}
              className="h-full"
              pendingMessage={pendingMessage}
            />
          ) : (
            <div className="h-full flex items-center justify-center text-gray-500">
              <div className="text-center p-4">
                <MessageCircle className="w-8 h-8 mx-auto mb-2 opacity-50" />
                <p className="text-sm">Open a deal to use Copilot</p>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Minimized State */}
      {isMinimized && (
        <div className="bg-gray-50 p-3 text-center text-sm text-gray-600 border-t">
          Click maximize to expand
        </div>
      )}
    </div>
  );
}
