import React, { useState } from 'react';
import {
  Check,
  Clapperboard,
  Clock,
  Cloud,
  Download,
  FileText,
  HelpCircle,
  Image as ImageIcon,
  MessageSquare,
  Plus,
  Settings,
  Share2,
} from 'lucide-react';
import { FALLBACK_AFH_LOGO_PATH, OFFICIAL_AFH_BANNER_PATH } from '../data/presets';
import type { AIModelInfo, AspectRatio, WorkspaceSection } from '../types/studio';
import type { LayoutMode } from '../utils/layoutMode';
import { PWAInstallButton } from './PWAInstallModal';

export type WorkspaceView = WorkspaceSection;

interface TopBarProps {
  layoutMode?: LayoutMode;
  workspaceView?: WorkspaceSection;
  onChangeWorkspaceView?: (view: WorkspaceSection) => void;
  onNewChat: () => void;
  activeChatTitle?: string;
  isTemporaryChat?: boolean;
  onToggleTemporaryChat?: () => void;
  onShareChat?: () => void;
  models?: AIModelInfo[];
  selectedModel?: string;
  onChangeModel?: (modelId: string) => void;
  onOpenSettings: () => void;
  onOpenHelp: () => void;
  onOpenTemplates: () => void;
  onOpenReference: () => void;
  onOpenPromptExport: () => void;
  onResetProject: () => void;
  onOpenExport: () => void;
  onOpenInstallApp: () => void;
  onOpenCloudProjects: () => void;
  isSignedIn?: boolean;
  totalDurationSec: number;
  sceneCount: number;
  aspectRatio: AspectRatio;
  customWidth?: number;
  customHeight?: number;
}

export const TopBar: React.FC<TopBarProps> = ({
  layoutMode = 'desktop',
  workspaceView = 'chat',
  onChangeWorkspaceView,
  onNewChat,
  isTemporaryChat = false,
  onToggleTemporaryChat,
  onShareChat,
  models = [],
  selectedModel = 'gemini-4-hydrogen',
  onChangeModel,
  onOpenSettings,
  onOpenHelp,
  onOpenTemplates,
  onOpenReference,
  onOpenPromptExport,
  onResetProject,
  onOpenExport,
  onOpenInstallApp,
  onOpenCloudProjects,
  isSignedIn = false,
  sceneCount,
}) => {
  const [bannerSrc, setBannerSrc] = useState(OFFICIAL_AFH_BANNER_PATH);
  const [sharedCopied, setSharedCopied] = useState(false);

  const handleShare = () => {
    onShareChat?.();
    setSharedCopied(true);
    setTimeout(() => setSharedCopied(false), 1800);
  };

  if (layoutMode === 'mobile') {
    return (
      <header
        data-testid="topbar-mobile"
        className="h-[54px] px-2.5 bg-white border-b border-[#CBD5E1] flex items-center justify-between gap-1.5 shrink-0"
      >
        <a
          href="#top"
          onClick={(e) => e.preventDefault()}
          className="inline-flex items-center gap-1.5 text-sm font-extrabold tracking-tight text-[#2A3890] whitespace-nowrap shrink-0"
        >
          <img
            src={bannerSrc}
            alt="AFH Nexus"
            onError={() => setBannerSrc(FALLBACK_AFH_LOGO_PATH)}
            className="h-[22px] w-auto object-contain shrink-0"
          />
          <span dir="ltr" className="hidden min-[360px]:inline text-xs font-extrabold text-[#2A3890]">
            AFH Nexus
          </span>
        </a>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={onNewChat}
            aria-label="محادثة جديدة"
            className="inline-flex items-center justify-center min-h-[38px] min-w-[38px] rounded-lg border border-[#CBD5E1] bg-[#F6F8FA] text-[#2A3890] cursor-pointer"
          >
            <Plus className="w-4 h-4 text-[#FF6F61]" />
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="الإعدادات"
            className="inline-flex items-center justify-center min-h-[38px] min-w-[38px] rounded-lg border border-[#CBD5E1] bg-[#F6F8FA] text-[#2A3890] cursor-pointer"
          >
            <Settings className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onOpenCloudProjects}
            aria-label="حسابي ومشاريعي"
            className="inline-flex items-center gap-1 min-h-[38px] px-2 text-[11px] font-semibold text-[#2D3748] bg-[#F6F8FA] border border-[#CBD5E1] rounded-lg cursor-pointer"
          >
            <Cloud className={`w-3.5 h-3.5 ${isSignedIn ? 'text-[#10B981]' : 'text-[#2A3890]'}`} />
            <span>مشاريعي</span>
          </button>

          <button
            type="button"
            onClick={onOpenExport}
            className="inline-flex items-center gap-1 min-h-[38px] px-2.5 text-[11px] font-semibold text-white bg-[#2A3890] rounded-lg cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>تصدير</span>
          </button>
        </div>
      </header>
    );
  }

  if (layoutMode === 'tablet') {
    return (
      <header
        data-testid="topbar-tablet"
        className="h-14 px-3.5 bg-white border-b border-[#CBD5E1] flex items-center justify-between gap-2 shrink-0"
      >
        <div className="flex items-center gap-2 shrink-0">
          <a
            href="#top"
            onClick={(e) => e.preventDefault()}
            className="inline-flex items-center gap-1.5 text-base font-extrabold tracking-tight text-[#2A3890] whitespace-nowrap shrink-0"
          >
            <img
              src={bannerSrc}
              alt="AFH Nexus"
              onError={() => setBannerSrc(FALLBACK_AFH_LOGO_PATH)}
              className="h-6 w-auto object-contain shrink-0"
            />
            <span dir="ltr" className="text-xs font-extrabold text-[#2A3890]">
              AFH Nexus
            </span>
          </a>

          {onChangeWorkspaceView && (
            <div className="flex items-center gap-1 p-0.5 bg-[#EDF2F7] rounded-lg border border-[#E2E8F0]">
              <button
                type="button"
                onClick={() => onChangeWorkspaceView('chat')}
                className={`inline-flex items-center gap-1 min-h-[34px] px-2 text-xs font-bold rounded-md cursor-pointer ${
                  workspaceView === 'chat' ? 'bg-white text-[#2A3890] shadow-xs' : 'text-[#2D3748]/80'
                }`}
              >
                <MessageSquare className="w-3.5 h-3.5 text-[#FF6F61]" />
                <span>المحادثة</span>
              </button>
              <button
                type="button"
                onClick={() => onChangeWorkspaceView('images')}
                className={`inline-flex items-center gap-1 min-h-[34px] px-2 text-xs font-bold rounded-md cursor-pointer ${
                  workspaceView === 'images' ? 'bg-white text-[#2A3890] shadow-xs' : 'text-[#2D3748]/80'
                }`}
              >
                <ImageIcon className="w-3.5 h-3.5 text-[#FF6F61]" />
                <span>الصور</span>
              </button>
              <button
                type="button"
                onClick={() => onChangeWorkspaceView('production')}
                className={`inline-flex items-center gap-1 min-h-[34px] px-2 text-xs font-bold rounded-md cursor-pointer ${
                  workspaceView === 'production'
                    ? 'bg-white text-[#2A3890] shadow-xs'
                    : 'text-[#2D3748]/80'
                }`}
              >
                <Clapperboard className="w-3.5 h-3.5 text-[#FF6F61]" />
                <span>الفيديو ({sceneCount})</span>
              </button>
            </div>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="الإعدادات"
            className="p-2 rounded-lg border border-[#CBD5E1] bg-[#F6F8FA] text-[#2A3890] cursor-pointer"
          >
            <Settings className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onOpenCloudProjects}
            className="inline-flex items-center gap-1.5 min-h-[38px] px-2.5 text-xs font-semibold text-[#2D3748] bg-[#F6F8FA] border border-[#CBD5E1] rounded-lg cursor-pointer"
          >
            <Cloud className={`w-4 h-4 ${isSignedIn ? 'text-[#10B981]' : 'text-[#2A3890]'}`} />
            <span>{isSignedIn ? 'مشاريعي · متصل' : 'مشاريعي'}</span>
          </button>
          <button
            type="button"
            onClick={onOpenExport}
            className="inline-flex items-center gap-1.5 min-h-[38px] px-3 text-xs font-semibold text-white bg-[#2A3890] rounded-lg cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>تصدير</span>
          </button>
        </div>
      </header>
    );
  }

  return (
    <header data-testid="topbar-desktop" className="bg-white border-b border-[#CBD5E1] shrink-0">
      <div className="h-[60px] px-4 flex items-center justify-between gap-2.5">
        {/* Zone 1: Brand + Workspace Switcher */}
        <div className="flex items-center gap-2.5 shrink-0">
          <a
            href="#top"
            onClick={(e) => e.preventDefault()}
            className="inline-flex items-center gap-2 text-base font-extrabold tracking-tight text-[#2A3890] whitespace-nowrap shrink-0"
          >
            <img
              src={bannerSrc}
              alt="AFH Nexus"
              onError={() => setBannerSrc(FALLBACK_AFH_LOGO_PATH)}
              className="h-7 w-auto object-contain shrink-0"
            />
            <span dir="ltr" className="text-sm font-extrabold text-[#2A3890]">
              AFH Nexus
            </span>
          </a>

          {onChangeWorkspaceView && (
            <div className="flex items-center gap-1 p-1 bg-[#EDF2F7] rounded-lg border border-[#E2E8F0]">
              <button
                type="button"
                onClick={() => onChangeWorkspaceView('chat')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-bold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  workspaceView === 'chat'
                    ? 'bg-white text-[#2A3890] shadow-xs'
                    : 'text-[#2D3748]/80 hover:text-[#2A3890]'
                }`}
              >
                <MessageSquare
                  className={`w-3.5 h-3.5 ${workspaceView === 'chat' ? 'text-[#FF6F61]' : 'text-[#2A3890]'}`}
                />
                <span>المحادثة</span>
              </button>
              <button
                type="button"
                onClick={() => onChangeWorkspaceView('images')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-bold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  workspaceView === 'images'
                    ? 'bg-white text-[#2A3890] shadow-xs'
                    : 'text-[#2D3748]/80 hover:text-[#2A3890]'
                }`}
              >
                <ImageIcon
                  className={`w-3.5 h-3.5 ${workspaceView === 'images' ? 'text-[#FF6F61]' : 'text-[#2A3890]'}`}
                />
                <span>الصور</span>
              </button>
              <button
                type="button"
                onClick={() => onChangeWorkspaceView('production')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-bold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  workspaceView === 'production'
                    ? 'bg-white text-[#2A3890] shadow-xs'
                    : 'text-[#2D3748]/80 hover:text-[#2A3890]'
                }`}
              >
                <Clapperboard
                  className={`w-3.5 h-3.5 ${workspaceView === 'production' ? 'text-[#FF6F61]' : 'text-[#2A3890]'}`}
                />
                <span>الفيديو والمشاهد ({sceneCount})</span>
              </button>
            </div>
          )}
        </div>

        {/* Zone 2: Model selector + Quick utility actions */}
        <div className="flex items-center gap-2 min-w-0">
          {models.length > 0 && onChangeModel && (
            <select
              aria-label="اختيار نموذج الذكاء الاصطناعي"
              value={selectedModel}
              onChange={(e) => onChangeModel(e.target.value)}
              dir="ltr"
              className="hidden xl:block max-w-[258px] rounded-lg border border-[#CBD5E1] bg-[#F6F8FA] px-2.5 py-1.5 text-[11px] font-semibold text-[#2A3890] focus:border-[#FF6F61] focus:outline-none cursor-pointer"
            >
              {models
                .filter((m) => m.capabilities.includes('chat'))
                .map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
            </select>
          )}

          <button
            type="button"
            onClick={onNewChat}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#CBD5E1] bg-white hover:border-[#FF6F61] text-xs font-semibold text-[#2A3890] cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5 text-[#FF6F61]" />
            <span>محادثة جديدة</span>
          </button>

          {onToggleTemporaryChat && (
            <button
              type="button"
              onClick={onToggleTemporaryChat}
              aria-pressed={isTemporaryChat}
              title="محادثة مؤقتة لا تُحفظ في السجل"
              className={`hidden lg:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer whitespace-nowrap ${
                isTemporaryChat
                  ? 'border-[#FF6F61] bg-[#FF6F61]/12 text-[#2A3890]'
                  : 'border-[#CBD5E1] bg-white hover:border-[#FF6F61] text-[#2D3748]'
              }`}
            >
              <Clock className="w-3.5 h-3.5 text-[#FF6F61]" />
              <span>{isTemporaryChat ? 'مؤقتة (مفعّل)' : 'مؤقتة'}</span>
            </button>
          )}

          <nav aria-label="أدوات سريعة" className="hidden 2xl:flex items-center gap-3 text-xs font-medium text-[#2D3748]">
            <button
              type="button"
              onClick={onOpenTemplates}
              className="hover:text-[#2A3890] cursor-pointer whitespace-nowrap"
            >
              القوالب
            </button>
            <button
              type="button"
              onClick={onOpenReference}
              className="hover:text-[#2A3890] cursor-pointer whitespace-nowrap"
            >
              المرجع
            </button>
            <button
              type="button"
              onClick={onOpenPromptExport}
              className="inline-flex items-center gap-1 hover:text-[#2A3890] cursor-pointer whitespace-nowrap"
            >
              <FileText className="w-3.5 h-3.5 text-[#FF6F61]" />
              <span>برومبت المشروع</span>
            </button>
            <button
              type="button"
              onClick={onResetProject}
              className="hover:text-red-700 cursor-pointer whitespace-nowrap"
            >
              تصفير
            </button>
          </nav>
        </div>

        {/* Zone 3: Share + Settings + Help + Cloud Projects + Export */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={handleShare}
            aria-label="مشاركة المحادثة"
            title="نسخ ملخص المحادثة للمشاركة"
            className="p-2 rounded-lg border border-[#CBD5E1] bg-[#F6F8FA] hover:border-[#FF6F61] text-[#2A3890] cursor-pointer"
          >
            {sharedCopied ? <Check className="w-4 h-4 text-[#10B981]" /> : <Share2 className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="الإعدادات"
            title="إعدادات AFH Nexus"
            className="p-2 rounded-lg border border-[#CBD5E1] bg-[#F6F8FA] hover:border-[#FF6F61] text-[#2A3890] cursor-pointer"
          >
            <Settings className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onOpenHelp}
            aria-label="المساعدة والدعم"
            title="المساعدة والدعم"
            className="hidden xl:inline-flex p-2 rounded-lg border border-[#CBD5E1] bg-[#F6F8FA] hover:border-[#FF6F61] text-[#2A3890] cursor-pointer"
          >
            <HelpCircle className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onOpenCloudProjects}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#2D3748] bg-[#F6F8FA] hover:bg-[#EDF2F7] border border-[#CBD5E1] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Cloud className={`w-4 h-4 ${isSignedIn ? 'text-[#10B981]' : 'text-[#2A3890]'}`} />
            <span>{isSignedIn ? 'مشاريعي · متصل' : 'مشاريعي'}</span>
          </button>

          <div className="hidden xl:block">
            <PWAInstallButton onOpenModal={onOpenInstallApp} />
          </div>

          <button
            type="button"
            onClick={onOpenExport}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#2A3890] hover:bg-[#1F2B73] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>تصدير الفيديو</span>
          </button>
        </div>
      </div>
    </header>
  );
};
