export type ShortcutCategory = 'playback' | 'workspace' | 'scenes' | 'navigation';

export type ShortcutActionId =
  | 'close-modal'
  | 'toggle-shortcuts'
  | 'toggle-play'
  | 'new-chat'
  | 'add-scene'
  | 'restart-playback'
  | 'toggle-mute'
  | 'nav-home'
  | 'nav-chat'
  | 'nav-images'
  | 'nav-production'
  | 'open-projects-memory'
  | 'open-settings';

export interface ShortcutMatcher {
  key?: string;
  code?: string;
  ctrlOrMeta?: boolean;
  shift?: boolean;
}

export interface ShortcutDefinition {
  id: ShortcutActionId;
  category: ShortcutCategory;
  keys: string[];
  matchers: ShortcutMatcher[];
  allowInInputs: boolean;
  allowWhenModalOpen: boolean;
  preventDefault: boolean;
  labelAr: string;
  labelEn: string;
  descAr: string;
  descEn: string;
}

export interface ShortcutKeyEventLike {
  key: string;
  code?: string;
  ctrlKey: boolean;
  metaKey: boolean;
  altKey: boolean;
  shiftKey: boolean;
  repeat?: boolean;
  isComposing?: boolean;
  target: EventTarget | null;
}

export const GLOBAL_SHORTCUT_DEFINITIONS: ShortcutDefinition[] = [
  {
    id: 'close-modal',
    category: 'navigation',
    keys: ['Esc'],
    matchers: [{ key: 'Escape', code: 'Escape', ctrlOrMeta: false, shift: false }],
    allowInInputs: true,
    allowWhenModalOpen: true,
    preventDefault: true,
    labelAr: 'إغلاق النافذة النشطة',
    labelEn: 'Close Active Modal',
    descAr: 'يغلق نافذة الاختصارات أو أي نافذة منبثقة مفتوحة حالياً.',
    descEn: 'Closes the shortcuts overlay or any currently open dialog.',
  },
  {
    id: 'toggle-shortcuts',
    category: 'navigation',
    keys: ['?'],
    matchers: [
      { key: '?', ctrlOrMeta: false },
      { key: '/', code: 'Slash', ctrlOrMeta: true, shift: false },
    ],
    allowInInputs: false,
    allowWhenModalOpen: false,
    preventDefault: true,
    labelAr: 'دليل اختصارات لوحة المفاتيح',
    labelEn: 'Keyboard Shortcuts Guide',
    descAr: 'يفتح أو يغلق نافذة استعراض جميع الاختصارات (أو عبر Ctrl / ⌘ + /).',
    descEn: 'Opens or closes this shortcuts reference (also Ctrl / ⌘ + /).',
  },
  {
    id: 'toggle-play',
    category: 'playback',
    keys: ['Space'],
    matchers: [{ key: ' ', code: 'Space', ctrlOrMeta: false, shift: false }],
    allowInInputs: false,
    allowWhenModalOpen: false,
    preventDefault: true,
    labelAr: 'تشغيل / إيقاف مؤقت للفيديو',
    labelEn: 'Play / Pause Video',
    descAr: 'يشغّل أو يوقف معاينة الفيديو والخط الزمني في اللوحة التفاعلية.',
    descEn: 'Toggles video simulation playback on the timeline stage.',
  },
  {
    id: 'new-chat',
    category: 'workspace',
    keys: ['Ctrl / ⌘', 'N'],
    matchers: [{ key: 'n', code: 'KeyN', ctrlOrMeta: true, shift: false }],
    allowInInputs: true,
    allowWhenModalOpen: false,
    preventDefault: true,
    labelAr: 'محادثة جديدة',
    labelEn: 'New Chat',
    descAr: 'ينشئ جلسة محادثة جديدة وينقلك إلى مساحة المحادثة.',
    descEn: 'Starts a fresh AI chat session and opens the Chat workspace.',
  },
  {
    id: 'add-scene',
    category: 'scenes',
    keys: ['Ctrl / ⌘', 'S'],
    matchers: [{ key: 's', code: 'KeyS', ctrlOrMeta: true, shift: false }],
    allowInInputs: true,
    allowWhenModalOpen: false,
    preventDefault: true,
    labelAr: 'إضافة مشهد جديد',
    labelEn: 'Add Scene',
    descAr: 'يضيف مشهداً جديداً إلى مشروع الفيديو ويفتح استوديو الإنتاج.',
    descEn: 'Appends a new scene to the project and opens Video Studio.',
  },
  {
    id: 'restart-playback',
    category: 'playback',
    keys: ['R'],
    matchers: [{ key: 'r', code: 'KeyR', ctrlOrMeta: false, shift: false }],
    allowInInputs: false,
    allowWhenModalOpen: false,
    preventDefault: true,
    labelAr: 'إعادة تشغيل من البداية',
    labelEn: 'Restart Simulation',
    descAr: 'يعيد مؤشر العرض إلى الثانية 0.00 ويبدأ التشغيل في استوديو الفيديو.',
    descEn: 'Rewinds the timeline to 0.00s and starts playback in Video Studio.',
  },
  {
    id: 'toggle-mute',
    category: 'playback',
    keys: ['M'],
    matchers: [{ key: 'm', code: 'KeyM', ctrlOrMeta: false, shift: false }],
    allowInInputs: false,
    allowWhenModalOpen: false,
    preventDefault: true,
    labelAr: 'كتم / تفعيل صوت العرض',
    labelEn: 'Mute / Unmute Stage',
    descAr: 'يكتم أو يعيد الصوت والموسيقى في لوحة معاينة الفيديو.',
    descEn: 'Mutes or unmutes narration and background music on the stage.',
  },
  {
    id: 'open-projects-memory',
    category: 'workspace',
    keys: ['Ctrl / ⌘', 'K'],
    matchers: [{ key: 'k', code: 'KeyK', ctrlOrMeta: true, shift: false }],
    allowInInputs: true,
    allowWhenModalOpen: false,
    preventDefault: true,
    labelAr: 'المشاريع الذكية والذاكرة والملفات',
    labelEn: 'AI Projects, Memory & Files',
    descAr: 'يفتح نافذة المشاريع السحابية، الذاكرة الدائمة، وملفات المعرفة.',
    descEn: 'Opens AI Projects, persistent memory, and knowledge files.',
  },
  {
    id: 'open-settings',
    category: 'workspace',
    keys: ['Ctrl / ⌘', ','],
    matchers: [{ key: ',', code: 'Comma', ctrlOrMeta: true, shift: false }],
    allowInInputs: true,
    allowWhenModalOpen: false,
    preventDefault: true,
    labelAr: 'إعدادات المنصة والهوية',
    labelEn: 'Platform Settings',
    descAr: 'يفتح نافذة المظهر واللغة والنماذج الافتراضية.',
    descEn: 'Opens theme, language, model, and workspace preferences.',
  },
  {
    id: 'nav-home',
    category: 'navigation',
    keys: ['Ctrl / ⌘', '1'],
    matchers: [{ key: '1', code: 'Digit1', ctrlOrMeta: true, shift: false }],
    allowInInputs: true,
    allowWhenModalOpen: false,
    preventDefault: true,
    labelAr: 'الانتقال للرئيسية',
    labelEn: 'Go to Home',
    descAr: 'يعرض الصفحة الرئيسية لمنصة AFH AI.',
    descEn: 'Switches to the AFH AI Home overview.',
  },
  {
    id: 'nav-chat',
    category: 'navigation',
    keys: ['Ctrl / ⌘', '2'],
    matchers: [{ key: '2', code: 'Digit2', ctrlOrMeta: true, shift: false }],
    allowInInputs: true,
    allowWhenModalOpen: false,
    preventDefault: true,
    labelAr: 'الانتقال للمحادثة',
    labelEn: 'Go to Chat',
    descAr: 'يفتح مساحة المحادثة الذكية.',
    descEn: 'Switches to the AI Chat workspace.',
  },
  {
    id: 'nav-images',
    category: 'navigation',
    keys: ['Ctrl / ⌘', '3'],
    matchers: [{ key: '3', code: 'Digit3', ctrlOrMeta: true, shift: false }],
    allowInInputs: true,
    allowWhenModalOpen: false,
    preventDefault: true,
    labelAr: 'الانتقال لاستوديو الصور',
    labelEn: 'Go to Image Studio',
    descAr: 'يفتح مساحة توليد وتصميم الصور بالذكاء الاصطناعي.',
    descEn: 'Switches to the AI Image Generator workspace.',
  },
  {
    id: 'nav-production',
    category: 'navigation',
    keys: ['Ctrl / ⌘', '4'],
    matchers: [{ key: '4', code: 'Digit4', ctrlOrMeta: true, shift: false }],
    allowInInputs: true,
    allowWhenModalOpen: false,
    preventDefault: true,
    labelAr: 'الانتقال لاستوديو الفيديو',
    labelEn: 'Go to Video Studio',
    descAr: 'يفتح محرر المشاهد واللوحة التفاعلية للفيديو.',
    descEn: 'Switches to the Video Production stage.',
  },
];

export function isEditableElement(target: EventTarget | null): boolean {
  if (!target || typeof target !== 'object') return false;
  const el = target as {
    tagName?: string;
    isContentEditable?: boolean;
    getAttribute?: (name: string) => string | null;
    closest?: (selector: string) => unknown;
  };
  const tag = (el.tagName || '').toUpperCase();
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
    return true;
  }
  if (el.isContentEditable) return true;
  const role = el.getAttribute?.('role');
  if (role === 'textbox' || role === 'combobox') return true;
  if (typeof el.closest === 'function') {
    return Boolean(el.closest('input, textarea, select, [contenteditable="true"], [role="textbox"]'));
  }
  return false;
}

export function isInteractiveControl(target: EventTarget | null): boolean {
  if (!target || typeof target !== 'object') return false;
  const el = target as {
    tagName?: string;
    getAttribute?: (name: string) => string | null;
    closest?: (selector: string) => unknown;
  };
  const tag = (el.tagName || '').toUpperCase();
  if (tag === 'BUTTON' || tag === 'A' || tag === 'SUMMARY') {
    return true;
  }
  const role = el.getAttribute?.('role');
  if (role === 'button' || role === 'link' || role === 'menuitem' || role === 'tab' || role === 'switch') {
    return true;
  }
  if (typeof el.closest === 'function') {
    return Boolean(
      el.closest('button, a, summary, [role="button"], [role="link"], [role="menuitem"], [role="tab"], [role="switch"]')
    );
  }
  return false;
}

export function matchesShortcutEvent(
  def: ShortcutDefinition,
  event: ShortcutKeyEventLike
): boolean {
  if (event.altKey) return false;
  const hasCtrlOrMeta = Boolean(event.ctrlKey || event.metaKey);
  const eventKeyLower = (event.key || '').toLowerCase();

  return def.matchers.some((m) => {
    if (m.ctrlOrMeta !== undefined && m.ctrlOrMeta !== hasCtrlOrMeta) {
      return false;
    }
    if (m.shift !== undefined && m.shift !== Boolean(event.shiftKey)) {
      return false;
    }
    const keyMatch =
      m.key !== undefined &&
      (m.key === ' '
        ? event.key === ' ' || event.key === 'Spacebar'
        : eventKeyLower === m.key.toLowerCase());
    const codeMatch = m.code !== undefined && event.code === m.code;
    return Boolean(keyMatch || codeMatch);
  });
}

export interface ResolveShortcutOptions {
  enabled?: boolean;
  isModalOpen: boolean;
  isShortcutsOpen: boolean;
  isActionAvailable?: (id: ShortcutActionId) => boolean;
}

export function resolveGlobalShortcut(
  event: ShortcutKeyEventLike,
  options: ResolveShortcutOptions,
  definitions: ShortcutDefinition[] = GLOBAL_SHORTCUT_DEFINITIONS
): ShortcutDefinition | null {
  if (options.enabled === false) return null;
  if (event.repeat || event.isComposing) return null;

  const editable = isEditableElement(event.target);
  const interactive = isInteractiveControl(event.target);

  for (const def of definitions) {
    if (!matchesShortcutEvent(def, event)) continue;

    // Escape always works unless action availability explicitly blocks it.
    // Toggle-shortcuts (Ctrl+/ or ?) is also allowed to close an open shortcuts modal.
    const canBypassModalLock =
      def.allowWhenModalOpen ||
      (options.isShortcutsOpen && def.id === 'toggle-shortcuts');

    if (options.isModalOpen && !canBypassModalLock) {
      continue;
    }

    // Allow Ctrl+/ even if focus was inside an input when closing shortcuts or opening shortcuts?
    // Keep bare '?' blocked in inputs, while Ctrl+/ works everywhere.
    const isCtrlSlash =
      def.id === 'toggle-shortcuts' && Boolean(event.ctrlKey || event.metaKey);

    if (!def.allowInInputs && !isCtrlSlash && editable) {
      continue;
    }

    // Preserve native Space activation on focused buttons/links/tabs/switches.
    if (def.id === 'toggle-play' && interactive) {
      continue;
    }

    if (options.isActionAvailable && !options.isActionAvailable(def.id)) {
      continue;
    }

    return def;
  }

  return null;
}
