import React, { useId } from 'react';
import { BookOpen, Code2, Eye, Globe, Sparkles, Cpu, Zap } from 'lucide-react';
import type { AFHModelId } from '../types/studio';

export interface AFHLogoProps {
  variant?: 'icon' | 'horizontal' | 'square' | 'animated';
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  tone?: 'auto' | 'light' | 'dark';
  subtitle?: string;
  className?: string;
}

const ICON_PX: Record<NonNullable<AFHLogoProps['size']>, number> = {
  xs: 24,
  sm: 32,
  md: 40,
  lg: 56,
  xl: 88,
};

export const AFHLogo: React.FC<AFHLogoProps> = ({
  variant = 'horizontal',
  size = 'md',
  tone = 'auto',
  subtitle,
  className = '',
}) => {
  const uid = useId().replace(/:/g, '');
  const gradMain = `afh-grad-${uid}`;
  const gradNode = `afh-node-${uid}`;
  const px = ICON_PX[size];

  const isLightText =
    tone === 'dark' ? true : tone === 'light' ? false : undefined;

  const wordmarkClass =
    isLightText === true
      ? 'text-[#F5F8FF]'
      : isLightText === false
        ? 'text-[#080D19]'
        : 'text-[#080D19] dark:text-[#F5F8FF]';

  const subtitleClass =
    isLightText === true
      ? 'text-[#00E6C7]'
      : isLightText === false
        ? 'text-[#1677FF]'
        : 'text-[#1677FF] dark:text-[#00E6C7]';

  const svgMark = (
    <svg
      width={px}
      height={px}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={`shrink-0 ${variant === 'animated' ? 'transition-transform duration-500 hover:scale-105' : ''}`}
    >
      <defs>
        <linearGradient id={gradMain} x1="8" y1="8" x2="56" y2="56" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#1677FF" />
          <stop offset="55%" stopColor="#00D5FF" />
          <stop offset="100%" stopColor="#00E6C7" />
        </linearGradient>
        <linearGradient id={gradNode} x1="16" y1="12" x2="48" y2="52" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#00D5FF" />
          <stop offset="100%" stopColor="#875BFF" />
        </linearGradient>
      </defs>

      {variant === 'square' && (
        <rect
          x="2"
          y="2"
          width="60"
          height="60"
          rx="16"
          fill="#080D19"
          stroke={`url(#${gradMain})`}
          strokeWidth="2"
        />
      )}

      {/* Outer subtle neural hex ring */}
      <path
        d="M32 6L54 18.5V45.5L32 58L10 45.5V18.5L32 6Z"
        stroke={`url(#${gradNode})`}
        strokeOpacity="0.35"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />

      {/* Neural bridge arcs connecting geometric A legs */}
      <path
        d="M17.5 41.5C23.5 34.5 40.5 34.5 46.5 41.5"
        stroke={`url(#${gradNode})`}
        strokeWidth="2.4"
        strokeLinecap="round"
      />

      {/* Geometric Neural Letter A */}
      <path
        d="M32 13L15.5 49.5M32 13L48.5 49.5M22.5 36.5H41.5"
        stroke={`url(#${gradMain})`}
        strokeWidth="4.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Connected neural nodes */}
      <circle cx="32" cy="13" r="4.2" fill="#00D5FF" stroke="#080D19" strokeWidth="1.4" />
      <circle cx="15.5" cy="49.5" r="3.6" fill="#1677FF" stroke="#080D19" strokeWidth="1.4" />
      <circle cx="48.5" cy="49.5" r="3.6" fill="#00E6C7" stroke="#080D19" strokeWidth="1.4" />
      <circle cx="32" cy="36.5" r="3.2" fill="#875BFF" stroke="#080D19" strokeWidth="1.4" />
    </svg>
  );

  if (variant === 'icon' || variant === 'square') {
    return (
      <span className={`inline-flex items-center justify-center shrink-0 ${className}`}>
        {svgMark}
      </span>
    );
  }

  const textSizes: Record<NonNullable<AFHLogoProps['size']>, string> = {
    xs: 'text-xs',
    sm: 'text-sm',
    md: 'text-base',
    lg: 'text-xl',
    xl: 'text-2xl',
  };

  return (
    <span className={`inline-flex items-center gap-2.5 shrink-0 ${className}`}>
      {svgMark}
      <span className="flex flex-col leading-none">
        <span
          dir="ltr"
          className={`font-en font-extrabold tracking-tight ${textSizes[size]} ${wordmarkClass}`}
        >
          AFH <span className="text-[#00D5FF]">AI</span>
        </span>
        {subtitle && (
          <span className={`text-[10px] font-semibold mt-1 ${subtitleClass}`}>
            {subtitle}
          </span>
        )}
      </span>
    </span>
  );
};

export const AFHModelBadgeIcon: React.FC<{
  modelId: AFHModelId | string;
  className?: string;
}> = ({ modelId, className = 'w-4 h-4' }) => {
  switch (modelId) {
    case 'afh-flash':
      return <Zap className={`${className} text-[#00D5FF]`} />;
    case 'afh-pro':
      return <Cpu className={`${className} text-[#1677FF]`} />;
    case 'afh-code':
      return <Code2 className={`${className} text-[#00E6C7]`} />;
    case 'afh-study':
      return <BookOpen className={`${className} text-[#875BFF]`} />;
    case 'afh-creative':
      return <Sparkles className={`${className} text-[#FF6F61]`} />;
    case 'afh-vision':
      return <Eye className={`${className} text-[#00D5FF]`} />;
    case 'afh-research':
      return <Globe className={`${className} text-[#00E6C7]`} />;
    default:
      return <Zap className={`${className} text-[#00D5FF]`} />;
  }
};
