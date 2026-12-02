import type {
  AdminAIModelConfig,
  AFHCapability,
  AFHModelId,
  AIModelInfo,
  AIProviderId,
  ChatAttachment,
  ModelAvailabilityStatus,
} from '../types/studio.ts';

export const PRIMARY_ADMIN_EMAIL = 'bodygad174@gmail.com';

export interface AFHModelSeedConfig extends AdminAIModelConfig {
  defaultSystemGuidance: string;
}

export const UNIVERSAL_MIME_PREFIXES: string[] = ['*/*'];

export const DEFAULT_AFH_MODEL_SEEDS: AFHModelSeedConfig[] = [
  {
    id: 'afh-flash',
    name: 'AFH Flash',
    badgeAr: 'سريع ومجاني',
    badgeEn: 'Fast · Free',
    capabilities: ['chat', 'code', 'documents', 'vision', 'audio'],
    acceptedMimePrefixes: [...UNIVERSAL_MIME_PREFIXES],
    provider: 'gemini',
    providerModel: 'gemini-3.1-flash-lite',
    configured: true,
    enabled: true,
    availability: 'available',
    tier: 'free',
    isDefault: true,
    dailyLimit: 250,
    monthlyLimit: 5000,
    sortOrder: 1,
    descriptionAr: 'نموذج AFH السريع للمحادثات اليومية، تحليل جميع أنواع الملفات والصور، وصياغة النصوص باستجابة فورية.',
    descriptionEn: 'Ultra-fast AFH model for everyday answers, all file types, image inspection, and clean workflows.',
    defaultSystemGuidance:
      'Be crisp, responsive, direct, and well-structured using clean Markdown.',
  },
  {
    id: 'afh-pro',
    name: 'AFH Pro',
    badgeAr: 'تحليل عميق',
    badgeEn: 'Deep Reasoning',
    capabilities: ['chat', 'code', 'vision', 'documents', 'audio'],
    acceptedMimePrefixes: [...UNIVERSAL_MIME_PREFIXES],
    provider: 'gemini',
    providerModel: 'gemini-4-hydrogen',
    configured: true,
    enabled: true,
    availability: 'available',
    tier: 'free',
    isDefault: false,
    dailyLimit: 120,
    monthlyLimit: 2400,
    sortOrder: 2,
    descriptionAr: 'نموذج الاستدلال المتقدم للمهام المعقدة، التخطيط الاستراتيجي، وتحليل جميع المستندات والملفات.',
    descriptionEn: 'Advanced AFH reasoning model for complex analysis, strategy, and all file formats.',
    defaultSystemGuidance:
      'Think systematically step-by-step, verify assumptions, and give comprehensive high-clarity answers.',
  },
  {
    id: 'afh-code',
    name: 'AFH Code',
    badgeAr: 'هندسة برمجيات',
    badgeEn: 'Code & Arch',
    capabilities: ['chat', 'code', 'documents', 'vision', 'audio'],
    acceptedMimePrefixes: [...UNIVERSAL_MIME_PREFIXES],
    provider: 'gemini',
    providerModel: 'gemini-4-hydrogen',
    configured: true,
    enabled: true,
    availability: 'available',
    tier: 'free',
    isDefault: false,
    dailyLimit: 160,
    monthlyLimit: 3200,
    sortOrder: 3,
    descriptionAr: 'متخصص في كتابة الأكواد النظيفة، تصحيح الأخطاء، وهندسة الأنظمة مع قبول كافة الملفات والصور.',
    descriptionEn: 'Purpose-built AFH coding specialist for clean architecture, debugging, and all project file types.',
    defaultSystemGuidance:
      'Respond like a Principal Software Engineer. Always format code in fenced language blocks, cover edge cases, and keep explanations practical.',
  },
  {
    id: 'afh-study',
    name: 'AFH Study',
    badgeAr: 'شرح وتبسيط',
    badgeEn: 'Guided Study',
    capabilities: ['chat', 'vision', 'documents', 'audio'],
    acceptedMimePrefixes: [...UNIVERSAL_MIME_PREFIXES],
    provider: 'gemini',
    providerModel: 'gemini-3.1-flash-lite',
    configured: true,
    enabled: true,
    availability: 'available',
    tier: 'free',
    isDefault: false,
    dailyLimit: 200,
    monthlyLimit: 4000,
    sortOrder: 4,
    descriptionAr: 'شروحات منظمة خطوة بخطوة، تبسيط المفاهيم الصعبة، وحل التمارين من أي ملف أو صورة.',
    descriptionEn: 'Structured step-by-step explanations, concept breakdowns, and study help across any file type.',
    defaultSystemGuidance:
      'Explain concepts clearly step-by-step with intuitive examples, concise summary tables, and clear formulas.',
  },
  {
    id: 'afh-creative',
    name: 'AFH Creative',
    badgeAr: 'إبداع ومحتوى',
    badgeEn: 'Creative & Media',
    capabilities: ['chat', 'image', 'vision', 'documents', 'audio'],
    acceptedMimePrefixes: [...UNIVERSAL_MIME_PREFIXES],
    provider: 'gemini',
    providerModel: 'gemini-4-hydrogen',
    configured: true,
    enabled: true,
    availability: 'available',
    tier: 'free',
    isDefault: false,
    dailyLimit: 140,
    monthlyLimit: 2800,
    sortOrder: 5,
    descriptionAr: 'توليد الأفكار الإبداعية، كتابة السيناريوهات، وإخراج المحتوى المرئي مع قبول جميع الملفات.',
    descriptionEn: 'Creative writing, storyboarding, brand copywriting, and visual direction with all file types.',
    defaultSystemGuidance:
      'Craft imaginative, vivid, brand-aligned Arabic and English copy, visual directions, and scripts.',
  },
  {
    id: 'afh-vision',
    name: 'AFH Vision',
    badgeAr: 'رؤية ووسائط',
    badgeEn: 'Multimodal',
    capabilities: ['chat', 'vision', 'documents', 'image', 'audio'],
    acceptedMimePrefixes: [...UNIVERSAL_MIME_PREFIXES],
    provider: 'gemini',
    providerModel: 'gemini-4-hydrogen',
    configured: true,
    enabled: true,
    availability: 'available',
    tier: 'free',
    isDefault: false,
    dailyLimit: 100,
    monthlyLimit: 2000,
    sortOrder: 6,
    descriptionAr: 'فهم الصور والملفات المرئية، استخراج النصوص (OCR)، وتحليل الصوت والفيديو وكافة الملفات.',
    descriptionEn: 'Visual intelligence for image understanding, OCR, PDF inspection, audio, video, and any file.',
    defaultSystemGuidance:
      'Inspect attached visual, document, and media payloads thoroughly without inventing unseen details.',
  },
  {
    id: 'afh-research',
    name: 'AFH Research',
    badgeAr: 'بحث موثّق',
    badgeEn: 'Web Research',
    capabilities: ['chat', 'research', 'search', 'documents', 'vision', 'audio'],
    acceptedMimePrefixes: [...UNIVERSAL_MIME_PREFIXES],
    provider: 'gemini',
    providerModel: 'gemini-4-hydrogen',
    configured: true,
    enabled: true,
    availability: 'available',
    tier: 'free',
    isDefault: false,
    dailyLimit: 90,
    monthlyLimit: 1800,
    sortOrder: 7,
    descriptionAr: 'بحث متعمق مدعوم بمصادر الويب الموثقة وتحليل كافة أنواع المستندات والملفات.',
    descriptionEn: 'Deep web-grounded research, citation verification, and analysis across all file types.',
    defaultSystemGuidance:
      'Provide thorough, source-verified research synthesis with clear sections and verified facts.',
  },
];

export const AFH_MODEL_IDS: AFHModelId[] = DEFAULT_AFH_MODEL_SEEDS.map(
  (m) => m.id as AFHModelId
);

/**
 * Strips ALL internal provider names & raw external model IDs before sending
 * model catalogs to public clients or normal user UI.
 */
export function sanitizeModelForPublic(
  model: AdminAIModelConfig,
  providerConfigured?: boolean
): AIModelInfo {
  const isConfigured = providerConfigured !== undefined ? providerConfigured : model.configured;
  let availability: ModelAvailabilityStatus = model.availability;
  if (!model.enabled) {
    availability = 'disabled';
  } else if (!isConfigured) {
    availability = 'unconfigured';
  } else if (model.dailyLimit > 0 && model.dailyLimit <= 25) {
    availability = 'limited';
  } else {
    availability = 'available';
  }

  return {
    id: model.id,
    name: model.name,
    badgeAr: model.badgeAr,
    badgeEn: model.badgeEn,
    capabilities: [...model.capabilities],
    acceptedMimePrefixes: [...model.acceptedMimePrefixes],
    configured: Boolean(isConfigured),
    enabled: Boolean(model.enabled),
    availability,
    tier: !isConfigured ? 'unconfigured' : model.tier === 'paid' ? 'paid' : 'free',
    isDefault: Boolean(model.isDefault),
    dailyLimit: Number(model.dailyLimit) || 0,
    monthlyLimit: Number(model.monthlyLimit) || 0,
    descriptionAr: model.descriptionAr,
    descriptionEn: model.descriptionEn,
  };
}

export const DEFAULT_PUBLIC_MODELS: AIModelInfo[] = DEFAULT_AFH_MODEL_SEEDS.map((seed) =>
  sanitizeModelForPublic(seed, true)
);

export function getSeedModelById(id?: string): AFHModelSeedConfig {
  return (
    DEFAULT_AFH_MODEL_SEEDS.find((m) => m.id === id) || DEFAULT_AFH_MODEL_SEEDS[0]
  );
}

export function isAdminEmail(email?: string | null, extraEnvList?: string): boolean {
  if (!email) return false;
  const normalized = email.trim().toLowerCase();
  if (!normalized) return false;
  const allowSet = new Set<string>([PRIMARY_ADMIN_EMAIL.toLowerCase()]);
  const rawExtra =
    extraEnvList ??
    (typeof process !== 'undefined' ? process.env?.ADMIN_EMAILS : undefined) ??
    '';
  for (const part of rawExtra.split(',')) {
    const cleaned = part.trim().toLowerCase();
    if (cleaned) allowSet.add(cleaned);
  }
  return allowSet.has(normalized);
}

export function inferAttachmentMimeType(name?: string, mimeType?: string): string {
  const raw = (mimeType || '').trim().toLowerCase();
  if (raw && raw !== 'application/octet-stream') {
    return raw;
  }
  const ext = (name || '').trim().toLowerCase().split('.').pop() || '';
  switch (ext) {
    case 'jpg':
    case 'jpeg':
      return 'image/jpeg';
    case 'png':
      return 'image/png';
    case 'webp':
      return 'image/webp';
    case 'gif':
      return 'image/gif';
    case 'svg':
      return 'image/svg+xml';
    case 'bmp':
      return 'image/bmp';
    case 'ico':
      return 'image/x-icon';
    case 'heic':
      return 'image/heic';
    case 'heif':
      return 'image/heif';
    case 'pdf':
      return 'application/pdf';
    case 'json':
      return 'application/json';
    case 'xml':
      return 'application/xml';
    case 'doc':
      return 'application/msword';
    case 'docx':
      return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
    case 'xls':
      return 'application/vnd.ms-excel';
    case 'xlsx':
      return 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
    case 'ppt':
      return 'application/vnd.ms-powerpoint';
    case 'pptx':
      return 'application/vnd.openxmlformats-officedocument.presentationml.presentation';
    case 'zip':
      return 'application/zip';
    case 'txt':
    case 'md':
    case 'markdown':
    case 'csv':
    case 'tsv':
    case 'ts':
    case 'tsx':
    case 'js':
    case 'jsx':
    case 'py':
    case 'sql':
    case 'html':
    case 'css':
    case 'yml':
    case 'yaml':
    case 'sh':
    case 'env':
    case 'log':
    case 'java':
    case 'cpp':
    case 'c':
    case 'go':
    case 'rs':
    case 'php':
      return 'text/plain';
    case 'mp3':
      return 'audio/mpeg';
    case 'wav':
      return 'audio/wav';
    case 'ogg':
      return 'audio/ogg';
    case 'm4a':
      return 'audio/mp4';
    case 'aac':
      return 'audio/aac';
    case 'flac':
      return 'audio/flac';
    case 'mp4':
      return 'video/mp4';
    case 'webm':
      return 'video/webm';
    case 'mov':
      return 'video/quicktime';
    case 'avi':
      return 'video/x-msvideo';
    case 'mkv':
      return 'video/x-matroska';
    default:
      return raw || 'application/octet-stream';
  }
}

export function checkAttachmentCompatibility(
  model: Pick<AIModelInfo, 'id' | 'name' | 'capabilities' | 'acceptedMimePrefixes'>,
  attachments: Array<Pick<ChatAttachment, 'name' | 'mimeType'>>
): {
  compatible: boolean;
  incompatibleFiles: string[];
  reasonAr: string;
  reasonEn: string;
} {
  if (!attachments || attachments.length === 0) {
    return { compatible: true, incompatibleFiles: [], reasonAr: '', reasonEn: '' };
  }

  // Universal wildcard support: allow all file types if model accepts */* or *
  const allowsAll = model.acceptedMimePrefixes.some((prefix) => {
    const p = prefix.trim().toLowerCase();
    return p === '*/*' || p === '*' || p === '';
  });
  if (allowsAll) {
    return { compatible: true, incompatibleFiles: [], reasonAr: '', reasonEn: '' };
  }

  const incompatibleFiles: string[] = [];
  for (const att of attachments) {
    const mime = inferAttachmentMimeType(att.name, att.mimeType);
    const isImage = mime.startsWith('image/');
    const isAudioOrVideo = mime.startsWith('audio/') || mime.startsWith('video/');

    if (isImage && !model.capabilities.includes('vision')) {
      incompatibleFiles.push(att.name || 'image');
      continue;
    }
    if (isAudioOrVideo && !model.capabilities.includes('audio')) {
      incompatibleFiles.push(att.name || 'media');
      continue;
    }
    const prefixAccepted = model.acceptedMimePrefixes.some((prefix) =>
      mime.startsWith(prefix.toLowerCase())
    );
    if (!prefixAccepted) {
      incompatibleFiles.push(att.name || 'file');
    }
  }

  if (incompatibleFiles.length === 0) {
    return { compatible: true, incompatibleFiles: [], reasonAr: '', reasonEn: '' };
  }

  const list = incompatibleFiles.join('، ');
  return {
    compatible: false,
    incompatibleFiles,
    reasonAr: `النموذج ${model.name} لا يدعم نوع الملفات المرفقة (${list}). اختر AFH Vision أو أزل المرفقات للمتابعة.`,
    reasonEn: `${model.name} does not support the attached file type (${incompatibleFiles.join(', ')}). Switch to AFH Vision or remove the attachment.`,
  };
}

export function findCompatibleModelForAttachments(
  models: AIModelInfo[],
  attachments: Array<Pick<ChatAttachment, 'name' | 'mimeType'>>,
  preferredIds: string[] = ['afh-vision', 'afh-pro', 'afh-flash']
): AIModelInfo | undefined {
  if (!attachments || attachments.length === 0) return undefined;
  const usable = models.filter(
    (m) =>
      m.enabled &&
      m.configured &&
      m.availability !== 'disabled' &&
      m.availability !== 'unconfigured' &&
      checkAttachmentCompatibility(m, attachments).compatible
  );
  if (usable.length === 0) return undefined;
  for (const prefId of preferredIds) {
    const match = usable.find((m) => m.id === prefId);
    if (match) return match;
  }
  return usable[0];
}

export function checkModelSwitchCompatibility(
  fromModel: AIModelInfo | undefined,
  toModel: AIModelInfo | undefined,
  pendingAttachments: Array<Pick<ChatAttachment, 'name' | 'mimeType'>> = []
): {
  hasWarning: boolean;
  warningAr: string;
  warningEn: string;
} {
  if (!toModel) {
    return { hasWarning: false, warningAr: '', warningEn: '' };
  }

  if (!toModel.enabled || !toModel.configured || toModel.availability === 'disabled' || toModel.availability === 'unconfigured') {
    return {
      hasWarning: true,
      warningAr: `النموذج ${toModel.name} غير متاح حالياً (${!toModel.enabled ? 'معطّل من الإدارة' : 'بانتظار التهيئة'}).`,
      warningEn: `${toModel.name} is currently unavailable (${!toModel.enabled ? 'disabled by admin' : 'unconfigured'}).`,
    };
  }

  const attCheck = checkAttachmentCompatibility(toModel, pendingAttachments);
  if (!attCheck.compatible) {
    return {
      hasWarning: true,
      warningAr: attCheck.reasonAr,
      warningEn: attCheck.reasonEn,
    };
  }

  if (fromModel && fromModel.capabilities.includes('vision') && !toModel.capabilities.includes('vision')) {
    return {
      hasWarning: true,
      warningAr: `ملاحظة السياق: التبديل إلى ${toModel.name} يعني عدم تحليل الصور المرفقة مباشرة في الردود القادمة (استخدم AFH Vision أو AFH Pro للصور).`,
      warningEn: `Context notice: ${toModel.name} focuses on text & code and does not inspect images directly (use AFH Vision or AFH Pro for visuals).`,
    };
  }

  return { hasWarning: false, warningAr: '', warningEn: '' };
}

export function evaluateUserQuota(params: {
  isSuspended?: boolean;
  dailyUsed: number;
  dailyLimit: number;
  monthlyUsed: number;
  monthlyLimit: number;
}): {
  allowed: boolean;
  reasonAr?: string;
  reasonEn?: string;
} {
  if (params.isSuspended) {
    return {
      allowed: false,
      reasonAr: 'تم تعليق هذا الحساب مؤقتاً من قِبل الإدارة.',
      reasonEn: 'This account has been suspended by an administrator.',
    };
  }
  if (params.dailyLimit > 0 && params.dailyUsed >= params.dailyLimit) {
    return {
      allowed: false,
      reasonAr: `تجاوزت الحد اليومي المسموح (${params.dailyLimit} طلب/يوم).`,
      reasonEn: `Daily request quota exceeded (${params.dailyLimit}/day).`,
    };
  }
  if (params.monthlyLimit > 0 && params.monthlyUsed >= params.monthlyLimit) {
    return {
      allowed: false,
      reasonAr: `تجاوزت الحد الشهري المسموح (${params.monthlyLimit} طلب/شهر).`,
      reasonEn: `Monthly request quota exceeded (${params.monthlyLimit}/month).`,
    };
  }
  return { allowed: true };
}

export const SUPPORTED_PROVIDERS: Array<{
  provider: AIProviderId;
  displayName: string;
  envVar: string;
  defaultModel: string;
}> = [
  {
    provider: 'gemini',
    displayName: 'Google Gemini API',
    envVar: 'GEMINI_API_KEY',
    defaultModel: 'gemini-4-hydrogen',
  },
  {
    provider: 'openai',
    displayName: 'OpenAI API',
    envVar: 'OPENAI_API_KEY',
    defaultModel: 'gpt-4o-mini',
  },
  {
    provider: 'anthropic',
    displayName: 'Anthropic Claude API',
    envVar: 'ANTHROPIC_API_KEY',
    defaultModel: 'claude-3-5-sonnet-latest',
  },
  {
    provider: 'deepseek',
    displayName: 'DeepSeek API',
    envVar: 'DEEPSEEK_API_KEY',
    defaultModel: 'deepseek-chat',
  },
];

export const CAPABILITY_LABELS: Record<
  AFHCapability,
  { ar: string; en: string }
> = {
  chat: { ar: 'محادثة', en: 'Chat' },
  code: { ar: 'برمجة', en: 'Code' },
  vision: { ar: 'رؤية بصرية', en: 'Vision' },
  documents: { ar: 'مستندات', en: 'Docs' },
  image: { ar: 'توليد صور', en: 'Images' },
  audio: { ar: 'صوت ووسائط', en: 'Audio' },
  search: { ar: 'بحث الويب', en: 'Search' },
  maps: { ar: 'خرائط', en: 'Maps' },
  research: { ar: 'بحث عميق', en: 'Research' },
  transcribe: { ar: 'تفريغ صوتي', en: 'Transcribe' },
};
