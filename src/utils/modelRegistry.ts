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

export const DEFAULT_AFH_MODEL_SEEDS: AFHModelSeedConfig[] = [
  {
    id: 'afh-flash',
    name: 'AFH Flash',
    badgeAr: 'سريع ومجاني',
    badgeEn: 'Fast · Free',
    capabilities: ['chat', 'code', 'documents'],
    acceptedMimePrefixes: ['text/', 'application/pdf', 'application/json'],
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
    descriptionAr: 'نموذج AFH السريع للمحادثات اليومية، التلخيص، وصياغة النصوص باستجابة فورية.',
    descriptionEn: 'Ultra-fast AFH model for everyday answers, summaries, and clean daily workflows.',
    defaultSystemGuidance:
      'Be crisp, responsive, direct, and well-structured using clean Markdown.',
  },
  {
    id: 'afh-pro',
    name: 'AFH Pro',
    badgeAr: 'تحليل عميق',
    badgeEn: 'Deep Reasoning',
    capabilities: ['chat', 'code', 'vision', 'documents'],
    acceptedMimePrefixes: ['image/', 'text/', 'application/pdf', 'application/json'],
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
    descriptionAr: 'نموذج الاستدلال المتقدم للمهام المعقدة، التخطيط الاستراتيجي، وتحليل المستندات.',
    descriptionEn: 'Advanced AFH reasoning model for complex analysis, strategy, and multi-step logic.',
    defaultSystemGuidance:
      'Think systematically step-by-step, verify assumptions, and give comprehensive high-clarity answers.',
  },
  {
    id: 'afh-code',
    name: 'AFH Code',
    badgeAr: 'هندسة برمجيات',
    badgeEn: 'Code & Arch',
    capabilities: ['chat', 'code', 'documents'],
    acceptedMimePrefixes: ['text/', 'application/json', 'application/pdf'],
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
    descriptionAr: 'متخصص في كتابة الأكواد النظيفة، تصحيح الأخطاء، وهندسة الأنظمة والواجهات.',
    descriptionEn: 'Purpose-built AFH coding specialist for clean architecture, debugging, and TypeScript/SQL/APIs.',
    defaultSystemGuidance:
      'Respond like a Principal Software Engineer. Always format code in fenced language blocks, cover edge cases, and keep explanations practical.',
  },
  {
    id: 'afh-study',
    name: 'AFH Study',
    badgeAr: 'شرح وتبسيط',
    badgeEn: 'Guided Study',
    capabilities: ['chat', 'vision', 'documents'],
    acceptedMimePrefixes: ['image/', 'text/', 'application/pdf'],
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
    descriptionAr: 'شروحات منظمة خطوة بخطوة، تبسيط المفاهيم الصعبة، وحل التمارين بوضوح.',
    descriptionEn: 'Structured step-by-step explanations, concept breakdowns, and interactive study assistance.',
    defaultSystemGuidance:
      'Explain concepts clearly step-by-step with intuitive examples, concise summary tables, and clear formulas.',
  },
  {
    id: 'afh-creative',
    name: 'AFH Creative',
    badgeAr: 'إبداع ومحتوى',
    badgeEn: 'Creative & Media',
    capabilities: ['chat', 'image'],
    acceptedMimePrefixes: ['image/', 'text/'],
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
    descriptionAr: 'توليد الأفكار الإبداعية، كتابة السيناريوهات، وإخراج المحتوى المرئي والصور.',
    descriptionEn: 'Creative writing, storyboarding, brand copywriting, and visual prompt direction.',
    defaultSystemGuidance:
      'Craft imaginative, vivid, brand-aligned Arabic and English copy, visual directions, and scripts.',
  },
  {
    id: 'afh-vision',
    name: 'AFH Vision',
    badgeAr: 'رؤية ووسائط',
    badgeEn: 'Multimodal',
    capabilities: ['chat', 'vision', 'documents', 'image', 'audio'],
    acceptedMimePrefixes: ['image/', 'audio/', 'video/', 'application/pdf', 'text/'],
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
    descriptionAr: 'فهم الصور والملفات المرئية، استخراج النصوص (OCR)، وتحليل الصوت والفيديو.',
    descriptionEn: 'Visual intelligence for image understanding, OCR, PDF inspection, and multimodal media.',
    defaultSystemGuidance:
      'Inspect attached visual, document, and media payloads thoroughly without inventing unseen details.',
  },
  {
    id: 'afh-research',
    name: 'AFH Research',
    badgeAr: 'بحث موثّق',
    badgeEn: 'Web Research',
    capabilities: ['chat', 'research', 'search', 'documents'],
    acceptedMimePrefixes: ['text/', 'application/pdf', 'application/json'],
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
    descriptionAr: 'بحث متعمق مدعوم بمصادر الويب الموثقة وتقارير منظمة طويلة النفس.',
    descriptionEn: 'Deep web-grounded research, citation verification, and structured long-form reports.',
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

  const incompatibleFiles: string[] = [];
  for (const att of attachments) {
    const mime = (att.mimeType || 'application/octet-stream').toLowerCase();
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
  {
    provider: 'openai_compat',
    displayName: 'OpenAI-Compatible Endpoint',
    envVar: 'OPENAI_COMPAT_API_KEY',
    defaultModel: 'custom-model',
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
