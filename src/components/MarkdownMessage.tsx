import React, { useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  Download,
  ExternalLink,
  Film,
  PlayCircle,
  Sparkles,
} from 'lucide-react';
import {
  parseInlineSegments,
  parseMarkdownBlocks,
  type InlineSegment,
} from '../utils/chatHelpers';
import type { FactCheckAlert, GeneratedMediaCard, GroundingSource } from '../types/studio';

interface MarkdownMessageProps {
  content: string;
  factCheck?: FactCheckAlert;
  mediaCard?: GeneratedMediaCard;
  groundingUrls?: GroundingSource[];
  onOpenCanvasStage?: () => void;
  onOpenExport?: () => void;
}

function renderInlineSegments(segments: InlineSegment[]) {
  return segments.map((seg, idx) => {
    if (seg.type === 'bold') {
      return (
        <strong key={idx} className="font-bold text-[#080D19] dark:text-[#F5F8FF]">
          {seg.text}
        </strong>
      );
    }
    if (seg.type === 'code') {
      return (
        <code
          key={idx}
          dir="ltr"
          className="inline-block rounded bg-slate-100 dark:bg-[#080D19] border border-slate-300 dark:border-slate-700 px-1.5 py-0.5 text-[12px] font-mono-tabular text-[#1677FF] dark:text-[#00D5FF]"
        >
          {seg.text}
        </code>
      );
    }
    if (seg.type === 'math') {
      return (
        <span
          key={idx}
          dir="ltr"
          className="inline-block rounded bg-slate-50 dark:bg-[#080D19] border border-slate-200 dark:border-slate-700 px-1.5 py-0.5 text-[12px] font-mono-tabular text-[#1677FF] dark:text-[#00E6C7]"
        >
          {seg.text}
        </span>
      );
    }
    if (seg.type === 'link') {
      return (
        <a
          key={idx}
          href={seg.href}
          target="_blank"
          rel="noopener noreferrer"
          className="text-[#1677FF] dark:text-[#00D5FF] underline decoration-[#00E6C7] underline-offset-2 hover:brightness-110"
        >
          {seg.label}
        </a>
      );
    }
    return <React.Fragment key={idx}>{seg.text}</React.Fragment>;
  });
}

const CodeBlockView: React.FC<{ language: string; code: string }> = ({ language, code }) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard restrictions
    }
  };

  return (
    <div
      dir="ltr"
      className="my-2 rounded-xl overflow-hidden border border-slate-700/80 bg-[#080D19] text-slate-100 text-left"
    >
      <div className="flex items-center justify-between px-3 py-1.5 bg-[#101A30] border-b border-slate-800 text-[11px]">
        <span className="font-mono-tabular font-semibold uppercase tracking-wide text-[#00D5FF]">
          {language || 'code'}
        </span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-medium text-slate-100 hover:bg-white/10 transition-colors cursor-pointer"
        >
          {copied ? (
            <>
              <Check className="w-3 h-3 text-[#00E6C7]" />
              <span>تم النسخ</span>
            </>
          ) : (
            <>
              <Copy className="w-3 h-3" />
              <span>نسخ الكود</span>
            </>
          )}
        </button>
      </div>
      <pre className="p-3 overflow-x-auto text-[12px] leading-relaxed font-mono-tabular">
        <code>{code}</code>
      </pre>
    </div>
  );
};

export const MarkdownMessage: React.FC<MarkdownMessageProps> = ({
  content,
  factCheck,
  mediaCard,
  groundingUrls,
  onOpenCanvasStage,
  onOpenExport,
}) => {
  const blocks = parseMarkdownBlocks(content);

  return (
    <div className="space-y-2.5 text-sm leading-relaxed text-[#2D3748] dark:text-slate-200">
      {blocks.map((block, idx) => {
        if (block.type === 'code') {
          return <CodeBlockView key={idx} language={block.language} code={block.code} />;
        }
        if (block.type === 'math') {
          return (
            <div
              key={idx}
              dir="ltr"
              className="my-2 rounded-xl border border-[#CBD5E1] dark:border-slate-700 bg-[#F6F8FA] dark:bg-slate-800 px-4 py-2.5 text-center font-mono-tabular text-xs text-[#2A3890] dark:text-[#00BFB2] overflow-x-auto"
            >
              {block.expression}
            </div>
          );
        }
        if (block.type === 'table') {
          return (
            <div key={idx} className="my-2 overflow-x-auto rounded-xl border border-[#CBD5E1] dark:border-slate-700">
              <table className="w-full border-collapse text-xs text-start">
                <thead className="bg-[#EDF2F7] dark:bg-slate-800 text-[#2A3890] dark:text-sky-300">
                  <tr>
                    {block.headers.map((h, hi) => (
                      <th
                        key={hi}
                        className="border-b border-[#CBD5E1] dark:border-slate-700 px-3 py-2 font-bold text-start whitespace-nowrap"
                      >
                        {renderInlineSegments(parseInlineSegments(h))}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0] dark:divide-slate-700 bg-white dark:bg-slate-900">
                  {block.rows.map((row, ri) => (
                    <tr key={ri} className="hover:bg-[#F6F8FA] dark:hover:bg-slate-800/60">
                      {block.headers.map((_, ci) => (
                        <td key={ci} className="px-3 py-2 text-[#2D3748] dark:text-slate-200">
                          {renderInlineSegments(parseInlineSegments(row[ci] ?? ''))}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        }
        if (block.type === 'heading') {
          const sizeClass =
            block.level === 1
              ? 'text-base font-extrabold'
              : block.level === 2
                ? 'text-[15px] font-bold'
                : 'text-sm font-bold';
          return (
            <h4 key={idx} className={`${sizeClass} text-[#2A3890] dark:text-sky-300 pt-1`}>
              {renderInlineSegments(parseInlineSegments(block.text))}
            </h4>
          );
        }
        if (block.type === 'blockquote') {
          return (
            <blockquote
              key={idx}
              className="border border-[#CBD5E1] dark:border-slate-700 bg-[#EDF2F7] dark:bg-slate-800 rounded-xl px-3.5 py-2 text-xs text-[#2D3748] dark:text-slate-200 whitespace-pre-wrap"
            >
              {renderInlineSegments(parseInlineSegments(block.text))}
            </blockquote>
          );
        }
        if (block.type === 'list') {
          const ListTag = block.ordered ? 'ol' : 'ul';
          return (
            <ListTag
              key={idx}
              className={`${
                block.ordered ? 'list-decimal' : 'list-disc'
              } list-inside space-y-1 text-sm text-[#2D3748] dark:text-slate-200`}
            >
              {block.items.map((item, itemIdx) => (
                <li key={itemIdx}>{renderInlineSegments(parseInlineSegments(item))}</li>
              ))}
            </ListTag>
          );
        }
        return (
          <p key={idx} className="whitespace-pre-wrap break-words">
            {renderInlineSegments(parseInlineSegments(block.text))}
          </p>
        );
      })}

      {groundingUrls && groundingUrls.length > 0 && (
        <div className="rounded-xl border border-[#E2E8F0] dark:border-slate-700 bg-[#F6F8FA] dark:bg-slate-800/70 p-2.5 space-y-1.5 text-[11px]">
          <p className="font-bold text-[#2A3890] dark:text-sky-300">مصادر البحث الموثقة:</p>
          <div className="flex flex-wrap gap-1.5">
            {groundingUrls.map((src) => (
              <a
                key={src.uri}
                href={src.uri}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-lg border border-[#CBD5E1] dark:border-slate-700 bg-white dark:bg-slate-900 px-2 py-1 text-[#2A3890] dark:text-[#00BFB2] hover:border-[#13879A]"
              >
                <ExternalLink className="w-3 h-3 text-[#13879A]" />
                <span className="truncate max-w-[180px]">{src.title}</span>
              </a>
            ))}
          </div>
        </div>
      )}

      {factCheck && (
        <div
          role="note"
          className="rounded-xl border border-amber-300 dark:border-amber-700 bg-amber-50/90 dark:bg-amber-950/40 p-3 space-y-1.5 text-xs text-amber-950 dark:text-amber-200"
        >
          <div className="flex items-center gap-1.5 font-bold text-amber-900 dark:text-amber-300">
            <AlertTriangle className="w-4 h-4 text-[#FF6F61] shrink-0" />
            <span>تنبيه وتصحيح معلومة (التحقق بالذكاء الاصطناعي)</span>
          </div>
          {factCheck.originalText && (
            <p className="text-[11px] opacity-90">
              <strong>النص المذكور:</strong> {factCheck.originalText}
            </p>
          )}
          {factCheck.issue && (
            <p className="text-[11px]">
              <strong>الملاحظة:</strong> {factCheck.issue}
            </p>
          )}
          <p className="text-xs font-semibold text-emerald-900 dark:text-emerald-200 bg-emerald-50 dark:bg-emerald-950/50 border border-[#10B981]/40 rounded-lg px-2.5 py-1.5">
            التصحيح الدقيق: {factCheck.correction}
          </p>
        </div>
      )}

      {mediaCard && (
        <div className="rounded-xl border border-[#CBD5E1] dark:border-slate-700 bg-[#F6F8FA] dark:bg-slate-800/70 p-3.5 space-y-2.5">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-lg bg-[#2A3890] text-[#00BFB2] flex items-center justify-center shrink-0">
                <Film className="w-4.5 h-4.5" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#10B981]">
                  <Sparkles className="w-3.5 h-3.5 text-[#00BFB2]" />
                  <span>تم تجهيز المشاهد تلقائياً بواسطة AFH AI</span>
                </div>
                <p className="text-sm font-bold text-[#2A3890] dark:text-white truncate">{mediaCard.title}</p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#2D3748]/80 dark:text-slate-300 font-mono-tabular">
            <span>{mediaCard.sceneCount} مشاهد</span>
            <span aria-hidden="true">·</span>
            <span dir="ltr">{mediaCard.totalDurationSec.toFixed(1)}s</span>
            <span aria-hidden="true">·</span>
            <span dir="ltr">{mediaCard.aspectRatio}</span>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-0.5">
            {onOpenCanvasStage && (
              <button
                type="button"
                onClick={onOpenCanvasStage}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#2A3890] hover:bg-[#1746D1] text-white text-xs font-semibold transition-colors cursor-pointer"
              >
                <PlayCircle className="w-3.5 h-3.5" />
                <span>معاينة وتحرير المشاهد</span>
              </button>
            )}
            {onOpenExport && (
              <button
                type="button"
                onClick={onOpenExport}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#CBD5E1] dark:border-slate-600 bg-white dark:bg-slate-900 hover:border-[#13879A] text-[#2D3748] dark:text-slate-200 text-xs font-semibold transition-colors cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-[#13879A]" />
                <span>تصدير الفيديو</span>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
