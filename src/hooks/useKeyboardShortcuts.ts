import { useEffect, useRef } from 'react';
import {
  GLOBAL_SHORTCUT_DEFINITIONS,
  resolveGlobalShortcut,
  type ShortcutActionId,
  type ShortcutDefinition,
} from '../utils/keyboardShortcuts';

export interface UseKeyboardShortcutsOptions {
  enabled?: boolean;
  isModalOpen: boolean;
  isShortcutsOpen: boolean;
  actions: Partial<Record<ShortcutActionId, () => void>>;
  isActionAvailable?: (id: ShortcutActionId) => boolean;
  onShortcutTriggered?: (def: ShortcutDefinition) => void;
}

export function useKeyboardShortcuts(options: UseKeyboardShortcutsOptions): void {
  const latestRef = useRef(options);
  latestRef.current = options;

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const current = latestRef.current;
      const matched = resolveGlobalShortcut(
        event,
        {
          enabled: current.enabled,
          isModalOpen: current.isModalOpen,
          isShortcutsOpen: current.isShortcutsOpen,
          isActionAvailable: (id) => {
            if (typeof current.actions[id] !== 'function') return false;
            return current.isActionAvailable ? current.isActionAvailable(id) : true;
          },
        },
        GLOBAL_SHORTCUT_DEFINITIONS
      );

      if (!matched) return;

      if (matched.preventDefault) {
        event.preventDefault();
      }

      const handler = current.actions[matched.id];
      if (handler) {
        handler();
        current.onShortcutTriggered?.(matched);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);
}
