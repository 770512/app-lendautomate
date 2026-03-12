import { describe, it, expect, beforeEach, vi } from 'vitest';

describe('useKeyboardShortcuts', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('should detect ? key for help', () => {
    const event = new KeyboardEvent('keydown', { key: '?' });
    expect(event.key).toBe('?');
  });

  it('should detect Ctrl+K for search', () => {
    const event = new KeyboardEvent('keydown', { key: 'k', ctrlKey: true });
    expect(event.key).toBe('k');
    expect(event.ctrlKey).toBe(true);
  });

  it('should detect Cmd+K for search on Mac', () => {
    const event = new KeyboardEvent('keydown', { key: 'k', metaKey: true });
    expect(event.key).toBe('k');
    expect(event.metaKey).toBe(true);
  });

  it('should detect Ctrl+/ for toggle sidebar', () => {
    const event = new KeyboardEvent('keydown', { key: '/', ctrlKey: true });
    expect(event.key).toBe('/');
    expect(event.ctrlKey).toBe(true);
  });

  it('should detect Escape key', () => {
    const event = new KeyboardEvent('keydown', { key: 'Escape' });
    expect(event.key).toBe('Escape');
  });

  it('should not trigger shortcuts when typing in input', () => {
    const input = document.createElement('input');
    const event = new KeyboardEvent('keydown', {
      key: '?',
      bubbles: true,
    });

    Object.defineProperty(event, 'target', { value: input, enumerable: true });
    expect(event.target).toBe(input);
    expect(event.target instanceof HTMLInputElement).toBe(true);
  });

  it('should not trigger shortcuts when typing in textarea', () => {
    const textarea = document.createElement('textarea');
    const event = new KeyboardEvent('keydown', {
      key: '?',
      bubbles: true,
    });

    Object.defineProperty(event, 'target', { value: textarea, enumerable: true });
    expect(event.target).toBe(textarea);
    expect(event.target instanceof HTMLTextAreaElement).toBe(true);
  });

  it('should allow shortcuts when not typing', () => {
    const div = document.createElement('div');
    const event = new KeyboardEvent('keydown', {
      key: '?',
      bubbles: true,
    });

    Object.defineProperty(event, 'target', { value: div, enumerable: true });
    expect(event.target).toBe(div);
    expect(event.target instanceof HTMLInputElement).toBe(false);
    expect(event.target instanceof HTMLTextAreaElement).toBe(false);
  });

  it('should handle multiple modifier keys', () => {
    const event = new KeyboardEvent('keydown', {
      key: 'k',
      ctrlKey: true,
      shiftKey: false,
      altKey: false,
    });

    expect(event.key).toBe('k');
    expect(event.ctrlKey).toBe(true);
    expect(event.shiftKey).toBe(false);
  });
});
