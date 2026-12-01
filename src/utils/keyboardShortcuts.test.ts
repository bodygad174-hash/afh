import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  isEditableElement,
  isInteractiveControl,
  resolveGlobalShortcut,
  type ShortcutKeyEventLike,
} from './keyboardShortcuts.ts';

function makeEvent(overrides: Partial<ShortcutKeyEventLike> = {}): ShortcutKeyEventLike {
  return {
    key: '',
    code: '',
    ctrlKey: false,
    metaKey: false,
    altKey: false,
    shiftKey: false,
    repeat: false,
    isComposing: false,
    target: null,
    ...overrides,
  };
}

describe('keyboardShortcuts engine', () => {
  it('resolves Space to toggle-play when focus is on non-interactive stage', () => {
    const matched = resolveGlobalShortcut(
      makeEvent({ key: ' ', code: 'Space', target: { tagName: 'DIV' } as unknown as EventTarget }),
      { isModalOpen: false, isShortcutsOpen: false }
    );
    assert.equal(matched?.id, 'toggle-play');
  });

  it('suppresses Space toggle-play inside editable inputs and focused buttons', () => {
    const inputTarget = { tagName: 'TEXTAREA' } as unknown as EventTarget;
    const buttonTarget = { tagName: 'BUTTON' } as unknown as EventTarget;
    assert.equal(isEditableElement(inputTarget), true);
    assert.equal(isInteractiveControl(buttonTarget), true);

    assert.equal(
      resolveGlobalShortcut(
        makeEvent({ key: ' ', code: 'Space', target: inputTarget }),
        { isModalOpen: false, isShortcutsOpen: false }
      ),
      null
    );
    assert.equal(
      resolveGlobalShortcut(
        makeEvent({ key: ' ', code: 'Space', target: buttonTarget }),
        { isModalOpen: false, isShortcutsOpen: false }
      ),
      null
    );
  });

  it('resolves Ctrl+N and Cmd+N to new-chat (including non-Latin keyboard code fallback)', () => {
    const ctrlN = resolveGlobalShortcut(
      makeEvent({ key: 'n', code: 'KeyN', ctrlKey: true }),
      { isModalOpen: false, isShortcutsOpen: false }
    );
    const cmdNArabic = resolveGlobalShortcut(
      makeEvent({ key: 'ى', code: 'KeyN', metaKey: true }),
      { isModalOpen: false, isShortcutsOpen: false }
    );
    assert.equal(ctrlN?.id, 'new-chat');
    assert.equal(cmdNArabic?.id, 'new-chat');
  });

  it('resolves Ctrl+S and Cmd+S to add-scene and ignores Ctrl+Shift+S', () => {
    const ctrlS = resolveGlobalShortcut(
      makeEvent({ key: 's', code: 'KeyS', ctrlKey: true }),
      { isModalOpen: false, isShortcutsOpen: false }
    );
    const cmdS = resolveGlobalShortcut(
      makeEvent({ key: 'س', code: 'KeyS', metaKey: true }),
      { isModalOpen: false, isShortcutsOpen: false }
    );
    const ctrlShiftS = resolveGlobalShortcut(
      makeEvent({ key: 'S', code: 'KeyS', ctrlKey: true, shiftKey: true }),
      { isModalOpen: false, isShortcutsOpen: false }
    );
    assert.equal(ctrlS?.id, 'add-scene');
    assert.equal(cmdS?.id, 'add-scene');
    assert.equal(ctrlShiftS, null);
  });

  it('ignores repeated keydown events and respects modal locking while allowing Escape', () => {
    assert.equal(
      resolveGlobalShortcut(
        makeEvent({ key: 's', code: 'KeyS', ctrlKey: true, repeat: true }),
        { isModalOpen: false, isShortcutsOpen: false }
      ),
      null
    );

    assert.equal(
      resolveGlobalShortcut(
        makeEvent({ key: 'n', code: 'KeyN', ctrlKey: true }),
        { isModalOpen: true, isShortcutsOpen: false }
      ),
      null
    );

    const esc = resolveGlobalShortcut(
      makeEvent({ key: 'Escape', code: 'Escape' }),
      { isModalOpen: true, isShortcutsOpen: false }
    );
    assert.equal(esc?.id, 'close-modal');
  });

  it('resolves shortcuts cheat sheet via ? and Ctrl+/', () => {
    const qMark = resolveGlobalShortcut(
      makeEvent({ key: '?', code: 'Slash', shiftKey: true }),
      { isModalOpen: false, isShortcutsOpen: false }
    );
    const ctrlSlash = resolveGlobalShortcut(
      makeEvent({ key: '/', code: 'Slash', ctrlKey: true }),
      { isModalOpen: true, isShortcutsOpen: true }
    );
    assert.equal(qMark?.id, 'toggle-shortcuts');
    assert.equal(ctrlSlash?.id, 'toggle-shortcuts');
  });
});
