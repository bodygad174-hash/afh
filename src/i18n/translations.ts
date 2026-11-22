export type UILanguage = 'ar' | 'en';

export interface PlatformCopy {
  brandName: string;
  slogan: string;
  tagline: string;
  nav: {
    home: string;
    chat: string;
    models: string;
    images: string;
    video: string;
    admin: string;
    startChatting: string;
  };
  home: {
    heroTitle: string;
    heroSubtitle: string;
    primaryCta: string;
    secondaryCta: string;
    modelsTitle: string;
    modelsSubtitle: string;
    featuresTitle: string;
    featuresSubtitle: string;
    howTitle: string;
    howSubtitle: string;
    privacyTitle: string;
    privacySubtitle: string;
    footerNote: string;
    openWorkspace: string;
  };
  chat: {
    newChat: string;
    searchPlaceholder: string;
    heroTitle: string;
    heroSubtitle: string;
    composerPlaceholder: string;
    send: string;
    stop: string;
    files: string;
    tools: string;
    mic: string;
    liveVoice: string;
    temporaryChat: string;
    webSearch: string;
    codeAssist: string;
    noHistoryMatch: string;
  };
  auth: {
    signIn: string;
    signUp: string;
    signOut: string;
    googleCta: string;
    emailLabel: string;
    passwordLabel: string;
    nameLabel: string;
    forgotPassword: string;
    sendReset: string;
    resetSent: string;
    accountOverview: string;
    deleteAccount: string;
  };
  admin: {
    title: string;
    subtitle: string;
    usersTab: string;
    modelsTab: string;
    providersTab: string;
    logsTab: string;
    overviewTab: string;
    accessDenied: string;
  };
}

export const TRANSLATIONS: Record<UILanguage, PlatformCopy> = {
  ar: {
    brandName: 'AFH AI',
    slogan: 'كل الذكاء الاصطناعي في مكان واحد',
    tagline: 'منصة ذكاء اصطناعي موحدة للمحادثة، البرمجة، الرؤية، البحث، وإنتاج الصور والفيديو.',
    nav: {
      home: 'الرئيسية',
      chat: 'المحادثة',
      models: 'النماذج',
      images: 'الصور',
      video: 'الفيديو',
      admin: 'لوحة الإدارة',
      startChatting: 'ابدأ المحادثة',
    },
    home: {
      heroTitle: 'ذكاؤك الاصطناعي.. كله في مكان واحد',
      heroSubtitle:
        'منصة واحدة متكاملة تجمع المحادثة الذكية، البرمجة، تحليل المستندات والصور، البحث العميق، وإنتاج الصور والفيديو بهوية AFH AI المستقلة.',
      primaryCta: 'ابدأ المحادثة الآن',
      secondaryCta: 'استكشف نماذج AFH AI',
      modelsTitle: 'سبعة نماذج متخصصة من AFH AI',
      modelsSubtitle: 'اختر النموذج الأنسب لمهمتك — من الإجابات الفورية إلى الهندسة البرمجية والبحث العميق.',
      featuresTitle: 'قدرات منصة AFH AI المتكاملة',
      featuresSubtitle: 'بيئة عمل حقيقية تربط الفهم النصي والبصري بالإنتاج الصوتي والمرئي.',
      howTitle: 'كيف تعمل المنصة في ٣ خطوات',
      howSubtitle: 'تجربة سلسة تبدأ من سؤالك وتصل إلى النتيجة النهائية مباشرة.',
      privacyTitle: 'الخصوصية والأمان والاعتمادية',
      privacySubtitle: 'مفاتيح تشغيل معزولة على الخادم، مصادقة موثوقة، وتحكم كامل في جلساتك المؤقتة والسحابية.',
      footerNote: '© AFH AI — كل الذكاء الاصطناعي في مكان واحد',
      openWorkspace: 'فتح مساحة العمل',
    },
    chat: {
      newChat: 'محادثة جديدة',
      searchPlaceholder: 'بحث في السجل...',
      heroTitle: 'كل الذكاء الاصطناعي في مكان واحد',
      heroSubtitle:
        'اختر نموذج AFH المناسب، أرفق ملفاتك، أو ابدأ بمحادثة صوتية أو إنتاج صور وفيديو مباشرة.',
      composerPlaceholder:
        'اسأل AFH AI أي سؤال، اطلب كوداً، أرفق ملف PDF/صورة/صوت، أو اطلب إنشاء فيديو...',
      send: 'إرسال',
      stop: 'إيقاف',
      files: 'ملفات',
      tools: 'الأدوات',
      mic: 'المايك',
      liveVoice: 'تحدث لايف',
      temporaryChat: 'محادثة مؤقتة',
      webSearch: 'بحث الويب',
      codeAssist: 'مساعد برمجي',
      noHistoryMatch: 'لا توجد محادثات مطابقة',
    },
    auth: {
      signIn: 'تسجيل الدخول',
      signUp: 'إنشاء حساب جديد',
      signOut: 'تسجيل الخروج',
      googleCta: 'المتابعة بحساب Google',
      emailLabel: 'البريد الإلكتروني',
      passwordLabel: 'كلمة المرور',
      nameLabel: 'الاسم الكامل',
      forgotPassword: 'نسيت كلمة المرور؟',
      sendReset: 'إرسال رابط الاستعادة',
      resetSent: 'تم إرسال رابط إعادة تعيين كلمة المرور إلى بريدك الإلكتروني.',
      accountOverview: 'ملخص الحساب والاستهلاك',
      deleteAccount: 'حذف الحساب نهائياً',
    },
    admin: {
      title: 'لوحة إدارة منصة AFH AI',
      subtitle: 'إدارة المستخدمين، الحصص، توجيه النماذج السبعة، حالة المزودين، وسجلات الأخطاء.',
      usersTab: 'المستخدمون',
      modelsTab: 'النماذج والتوجيه',
      providersTab: 'المزودون والربط',
      logsTab: 'سجل الأخطاء',
      overviewTab: 'نظرة عامة',
      accessDenied: 'هذه الصفحة مخصصة لمدير النظام فقط.',
    },
  },
  en: {
    brandName: 'AFH AI',
    slogan: 'One Platform. Your AI. Your Identity.',
    tagline: 'A unified AI workspace for chat, engineering, vision, deep research, image generation, and video production.',
    nav: {
      home: 'Home',
      chat: 'Chat',
      models: 'Models',
      images: 'Images',
      video: 'Video',
      admin: 'Admin',
      startChatting: 'Start Chatting',
    },
    home: {
      heroTitle: 'Your Intelligence. One Platform.',
      heroSubtitle:
        'One unified workspace combining instant chat, software engineering, document & visual intelligence, web research, and media generation under AFH AI.',
      primaryCta: 'Start Chatting',
      secondaryCta: 'Explore AFH AI',
      modelsTitle: 'Seven Purpose-Built AFH Models',
      modelsSubtitle: 'Pick the right model for every task — from instant answers to deep reasoning and research.',
      featuresTitle: 'Unified AFH AI Capabilities',
      featuresSubtitle: 'Built for real production across text, code, voice, images, and motion scenes.',
      howTitle: 'How AFH AI Works',
      howSubtitle: 'From prompt or file upload to verified answers and media output in seconds.',
      privacyTitle: 'Security, Privacy & Isolation',
      privacySubtitle: 'Server-only secrets, verified authentication, role-based access, and ephemeral chat controls.',
      footerNote: '© AFH AI — One Platform. Your AI. Your Identity.',
      openWorkspace: 'Open Workspace',
    },
    chat: {
      newChat: 'New Chat',
      searchPlaceholder: 'Search history...',
      heroTitle: 'One Platform. Your AI. Your Identity.',
      heroSubtitle:
        'Choose any AFH model, attach documents or images, or switch to Live Voice, Image Studio, or Video Scenes.',
      composerPlaceholder:
        'Ask AFH AI anything, write code, attach PDF/image/audio, or request a video...',
      send: 'Send',
      stop: 'Stop',
      files: 'Files',
      tools: 'Tools',
      mic: 'Mic',
      liveVoice: 'Live Voice',
      temporaryChat: 'Temporary Chat',
      webSearch: 'Web Search',
      codeAssist: 'Code Assist',
      noHistoryMatch: 'No matching conversations',
    },
    auth: {
      signIn: 'Sign In',
      signUp: 'Create Account',
      signOut: 'Sign Out',
      googleCta: 'Continue with Google',
      emailLabel: 'Email Address',
      passwordLabel: 'Password',
      nameLabel: 'Full Name',
      forgotPassword: 'Forgot password?',
      sendReset: 'Send Reset Link',
      resetSent: 'A password reset email has been sent to your inbox.',
      accountOverview: 'Account & Usage Quota',
      deleteAccount: 'Delete Account Permanently',
    },
    admin: {
      title: 'AFH AI Admin Control Center',
      subtitle: 'Manage users, quotas, internal model routing, provider health, and error logs.',
      usersTab: 'Users',
      modelsTab: 'Models & Routing',
      providersTab: 'Providers',
      logsTab: 'Error Logs',
      overviewTab: 'Overview',
      accessDenied: 'Administrator access is required to view this console.',
    },
  },
};
