/**
 * GlobalCopilot Component
 * Global copilot window that can be opened from anywhere in the app via CopilotProvider
 */

import { useEffect, useState } from 'react';
import { useCopilot } from '@/contexts/CopilotContext';
import { FloatingCopilot } from './FloatingCopilot';

export function GlobalCopilot() {
  const { isOpen, currentContext, initialMessage, setInitialMessage } = useCopilot();
  const [mounted, setMounted] = useState(false);

  // Ensure component is mounted before rendering to avoid hydration issues
  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted || !isOpen) return null;

  return (
    <FloatingCopilot
      context={currentContext || {}}
      initialMessage={initialMessage || undefined}
      onMessageSent={() => {
        // Clear initial message after first send
        setInitialMessage(null);
      }}
    />
  );
}
