import { useEffect } from 'react';

export interface KeyboardShortcutsConfig {
  onHelp?: () => void;
  onSearch?: () => void;
  onToggleSidebar?: () => void;
  onEscape?: () => void;
}

export const useKeyboardShortcuts = (config: KeyboardShortcutsConfig) => {
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      // Check if user is typing in an input or textarea
      const isTyping = 
        event.target instanceof HTMLInputElement ||
        event.target instanceof HTMLTextAreaElement;

      // ? - Open help
      if (event.key === '?' && !isTyping) {
        event.preventDefault();
        config.onHelp?.();
      }

      // Ctrl/Cmd + K - Open search
      if ((event.ctrlKey || event.metaKey) && event.key === 'k' && !isTyping) {
        event.preventDefault();
        config.onSearch?.();
      }

      // Ctrl/Cmd + / - Toggle sidebar
      if ((event.ctrlKey || event.metaKey) && event.key === '/' && !isTyping) {
        event.preventDefault();
        config.onToggleSidebar?.();
      }

      // Escape - Close modals/dialogs
      if (event.key === 'Escape') {
        config.onEscape?.();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [config]);
};
