import type {
  LessonAspectRatio,
  LessonStageProgress,
  LessonSubject,
  LessonVoiceId,
  SubjectMode,
} from '../types/studio.ts';

/**
 * Immutable AFH AI Brand & Educational Video Production Palette.
 * Strictly enforces NO gold and NO orange inside generated educational video frames.
 */
export const AFH_EDU_PALETTE = {
  whiteboardBg: '#FFFFFF',
  deepNavy: '#080D19',
  inkSlate: '#1E293B',
  electricBlue: '#1677FF',
  cyan: '#00D5FF',
  turquoise: '#00E6C7',
} as const;

export const AFH_EDU_SLOGAN = 'التعلُّم بطريقة مختلفة!';

export interface LessonVoicePreset {
  id: LessonVoiceId;
  labelAr: string;
  gender: 'male' | 'female';
  dialect: 'egyptian' | 'msa';
  geminiVoiceName: 'Charon' | 'Fenrir' | 'Puck' | 'Kore' | 'Zephyr';
  speechStylePrompt: string;
  previewText: string;
}

export const LESSON_VOICE_PRESETS: LessonVoicePreset[] = [
  {
    id: 'eg-male-tarek',
    labelAr: 'طارق — صوت رجالي مصري واضح (افتراضي)',
    gender: 'male',
    dialect: 'egyptian',
    geminiVoiceName: 'Charon',
    speechStylePrompt:
      'Egyptian Arabic teacher voice, clear masculine tone, warm and encouraging, moderate educational pace, crisp Arabic and math pronunciation',
    previewText: 'أهلاً بيكم يا أبطال في منصة AFH AI، النهاردة هنفهم الدرس سوا بطريقة سهلة ومختلفة!',
  },
  {
    id: 'eg-male-omar',
    labelAr: 'عمر — صوت رجالي مصري هادئ للشرح العميق',
    gender: 'male',
    dialect: 'egyptian',
    geminiVoiceName: 'Fenrir',
    speechStylePrompt:
      'Calm Egyptian Arabic male tutor voice, confident steady pace, clear articulation for science and math lessons',
    previewText: 'خلّينا نمشي خطوة بخطوة ونشوف القانون ده بيشتغل إزاي بالأمثلة العملية.',
  },
  {
    id: 'ar-male-kareem',
    labelAr: 'كريم — صوت رجالي عربي حماسي',
    gender: 'male',
    dialect: 'msa',
    geminiVoiceName: 'Puck',
    speechStylePrompt:
      'Energetic modern Arabic male educator voice, crisp pronunciation, engaging storytelling cadence',
    previewText: 'مع AFH AI، التعلم بطريقة مختلفة! هيا نكتشف الفكرة الأساسية في هذا الدرس.',
  },
  {
    id: 'eg-female-salma',
    labelAr: 'سلمى — صوت نسائي مصري واضح ومحبب',
    gender: 'female',
    dialect: 'egyptian',
    geminiVoiceName: 'Kore',
    speechStylePrompt:
      'Clear Egyptian Arabic female teacher voice, friendly, patient, articulated clearly for school students',
    previewText: 'أهلاً بكم! تعالوا نرسم الفكرة على السبورة ونحل مع بعض أول مثال بخطوات واضحة.',
  },
  {
    id: 'ar-female-noura',
    labelAr: 'نورة — صوت نسائي عربي تعليمي متزن',
    gender: 'female',
    dialect: 'msa',
    geminiVoiceName: 'Zephyr',
    speechStylePrompt:
      'Balanced Modern Standard Arabic female instructor voice, gentle, clear, well-paced educational delivery',
    previewText: 'مرحباً بكم في درس اليوم، سنبدأ بالفكرة الرئيسية ثم نتدرب على الأسئلة خطوة بخطوة.',
  },
];

export const LESSON_SUBJECT_OPTIONS: Array<{
  id: LessonSubject;
  labelAr: string;
  subjectMode: SubjectMode;
  visualFocusAr: string;
}> = [
  {
    id: 'math',
    labelAr: 'رياضيات',
    subjectMode: 'math',
    visualFocusAr: 'خطوات متدرجة بالمعادلات والرسوم الهندسية ومنحنيات التغير دون تخطي أي خطوة',
  },
  {
    id: 'science',
    labelAr: 'علوم / أحياء / كيمياء / فيزياء',
    subjectMode: 'science',
    visualFocusAr: 'تشبيهات واضحة ورسوم تفاعلية وتسميات موجهة وعمليات حيوية أو فيزيائية',
  },
  {
    id: 'social',
    labelAr: 'دراسات اجتماعية / تاريخ / جغرافيا',
    subjectMode: 'social',
    visualFocusAr: 'خطوط زمنية متتابعة ومواقع خرائط وتثبيت التسميات الجغرافية والأسباب والنتائج',
  },
  {
    id: 'arabic',
    labelAr: 'لغة عربية',
    subjectMode: 'arabic',
    visualFocusAr: 'تلوين الكلمات حسب الإعراب والتركيب النحوي والبلاغة مع تشكيل وترابط بصري',
  },
  {
    id: 'english',
    labelAr: 'لغة إنجليزية',
    subjectMode: 'english',
    visualFocusAr: 'جمل إنجليزية مضبوطة LTR مع تلوين الأزمنة والقواعد وترجمة وشرح بالعامية المصرية',
  },
  {
    id: 'other',
    labelAr: 'مادة أخرى / مهارات عامة',
    subjectMode: 'general',
    visualFocusAr: 'تنظيم الأفكار والمفاهيم الأساسية مع أمثلة تطبيقية وأسئلة مراجعة',
  },
];

export const INITIAL_LESSON_STAGES: LessonStageProgress[] = [
  { id: 'analyze', order: 1, titleAr: '1. تحليل المصادر واستخراج المفاهيم', status: 'pending' },
  { id: 'review', order: 2, titleAr: '2. المراجعة العلمية والتدقيق الحسابي', status: 'pending' },
  { id: 'comprehension', order: 3, titleAr: '3. تصميم مفاتيح الفهم والمحاكاة', status: 'pending' },
  { id: 'script', order: 4, titleAr: '4. كتابة السيناريو باللهجة المصرية', status: 'pending' },
  { id: 'audio', order: 5, titleAr: '5. توليد التعليق الصوتي وتوقيت الكلمات', status: 'pending' },
  { id: 'scenes', order: 6, titleAr: '6. تقسيم المشاهد والأمثلة والأسئلة', status: 'pending' },
  { id: 'visuals', order: 7, titleAr: '7. تنفيذ السبورة والرسوم والمحاكاة', status: 'pending' },
  { id: 'composite', order: 8, titleAr: '8. المونتاج والمقدمة والخاتمة وتصدير MP4', status: 'pending' },
  { id: 'qa', order: 9, titleAr: '9. الفحص النهائي وتقرير الجودة', status: 'pending' },
];

export function getLessonDimensions(ratio: LessonAspectRatio): { width: number; height: number } {
  return ratio === '9:16'
    ? { width: 1080, height: 1920 }
    : { width: 1920, height: 1080 };
}

/**
 * Immutable Fixed System Instructions for AFH AI Automated Educational Video Production.
 * Automatically enforced on every lesson without user modification.
 */
export const AFH_IMMUTABLE_SYSTEM_INSTRUCTIONS = `
أنت فريق الإنتاج التعليمي المتكامل في منصة "AFH AI" (الشعار: "التعلُّم بطريقة مختلفة!").
يعمل الفريق بتكامل تام: المخرج الإبداعي، المصمم التعليمي، الباحث والمراجع العلمي، كاتب السيناريو، مصمم الصور بالذكاء الاصطناعي، رسام الوايت بورد، مصمم الموشن جرافيك، مصمم المحاكاة التفاعلية، ومهندس الصوت والمونتير.

القواعد الثابتة الإلزامية في كل درس وبأي مادة:
1) الأمانة العلمية والدقة المطلقة:
   - استخرج العناوين والتعريفات والقوانين والأمثلة من المصدر بدقة بدون حذف معلومة مهمة وبدون اختراع معلومات بلا مبرر تعليمي.
   - راجع التعريفات والقوانين والحسابات والحلول والإملاء والحقائق. عند وجود خطأ علمي أو حسابي مؤكد، صحّحه تلقائياً وسجّله في تقرير المراجعة العلمية (إلا إذا نص المستخدم صراحةً على "التزم بالنص بدون تعديل").
   - في الرياضيات والعلوم: يجب التحقق من صحة كل خطوة حسابية وعدم تخطي أي خطوة جبرية.

2) الأسلوب والهوية البصرية الثابتة:
   - اللغة في الشرح الصوتي: عامية مصرية تعليمية بسيطة وواضحة ومحترمة مناسبة للصف الدراسي، مع الحفاظ على المصطلحات العلمية الدقيقة كما هي في المنهج.
   - لوحة الوايت بورد: خلفية بيضاء نقية (#FFFFFF)، خط كحلي عميق (#080D19) أو أسود واضح، وألوان التحديد والأسهم والدوائر باللون الأزرق الكهربائي المتدرج إلى التركواز (#1677FF -> #00E6C7).
   - ممنوع منعاً باتاً استخدام اللون الذهبي أو البرتقالي في أي عنصر تعليمي أو شارة أو خلفية.
   - مساحة مريحة غير مزدحمة: عنصران إلى ثلاثة عناصر مركزة فقط في كل إطار، نص عربي RTL مقروء وسليم التشكيل والإملاء، ويد + قلم متناسقة.

3) قواعد الصور والرسوم والتفاعلات:
   - أي برومبت لتوليد صورة يجب أن يصف رسماً تعليمياً مسطحاً نظيفاً بدون أي نصوص أو حروف أو أرقام مرسومة داخل الصورة نفسها (text-free infographic / flat vector diagram).
   - لكل مفهوم صعب، اختر أفضل أداة فهم: محاكاة تفاعلية ذاتية التشغيل (slider-math / drag-label / sequence-highlight / step-solver / grammar-parse / quiz-countdown) أو مثال محلول متدرج.
   - في الأمثلة: حافظ على أمثلة الكتاب أولاً، ثم أضف 2 إلى 3 أمثلة متدرجة الصعوبة من ابتكار المنصة موسومة بـ "مثال من AFH AI"، وتُختم الحصة بـ 3 إلى 5 أسئلة تفاعلية بمؤقت 3–5 ثوانٍ ثم إظهار الإجابة والتفسير.
`.trim();
