/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  Copy,
  Check,
  Plus,
  Trash2,
  RotateCcw,
  Calendar,
  Sparkles,
  FileText,
  Search,
  ChevronDown,
  ChevronUp,
  ChevronLeft,
  ChevronRight,
  ArrowUpDown,
  Minimize2,
  Maximize2,
  ClipboardPaste,
  Sun,
  Moon,
  Send,
  Loader2,
  AlertCircle,
} from 'lucide-react';
import WorshipCommitteeTab from './components/WorshipCommitteeTab';
import WorshipInfoTab from './components/WorshipInfoTab';

export type WorshipType = '주일' | '삼일';

export type LocationPreset = '키토본부' | '빌록시' | '푸힐리' | '오따발로' | '기타';

export type PreacherPreset =
  | '김요안'
  | '지파장님영상'
  | '총회장님영상'
  | '특별영상'
  | '기타';

export interface WorshipEntry {
  id: string;
  year: number;
  month: number;
  day: number;
  worshipType: WorshipType;
  locationPreset: LocationPreset;
  locationCustom: string;
  topic: string;
  preacherPreset: PreacherPreset;
  preacherCustom: string;
  scripture: string;
  note: string;
  collapsed?: boolean;
}

const LOCATION_OPTIONS: LocationPreset[] = [
  '키토본부',
  '빌록시',
  '푸힐리',
  '오따발로',
  '기타',
];

const PREACHER_OPTIONS: PreacherPreset[] = [
  '김요안',
  '지파장님영상',
  '총회장님영상',
  '특별영상',
  '기타',
];

const WORSHIP_TYPE_OPTIONS: WorshipType[] = ['주일', '삼일'];

const STORAGE_KEY = 'worship_telegram_records_v2';
const THEME_STORAGE_KEY = 'worship_theme_v1';

/**
 * Given any date (year, month, day), returns the next upcoming Sunday (주일) or Wednesday (삼일),
 * automatically rolling over across month and year boundaries.
 */
function getNextWorshipDate(
  year: number,
  month: number,
  day: number
): { year: number; month: number; day: number; worshipType: WorshipType } {
  for (let offset = 1; offset <= 7; offset++) {
    const candidate = new Date(year, month - 1, day + offset);
    const dow = candidate.getDay(); // 0 = Sunday, 3 = Wednesday
    if (dow === 0 || dow === 3) {
      return {
        year: candidate.getFullYear(),
        month: candidate.getMonth() + 1,
        day: candidate.getDate(),
        worshipType: dow === 0 ? '주일' : '삼일',
      };
    }
  }
  const fallback = new Date(year, month - 1, day + 3);
  return {
    year: fallback.getFullYear(),
    month: fallback.getMonth() + 1,
    day: fallback.getDate(),
    worshipType: '삼일',
  };
}

/**
 * Generates all Sundays (주일) and Wednesdays (삼일) for a given year and month.
 * Default locationPreset is always '키토본부' and locationCustom is always ''.
 */
function generateMonthlySchedule(
  year: number,
  month: number,
  withSampleData = false
): WorshipEntry[] {
  const daysInMonth = new Date(year, month, 0).getDate();
  const entries: WorshipEntry[] = [];

  for (let d = 1; d <= daysInMonth; d++) {
    const dateObj = new Date(year, month - 1, d);
    const dayOfWeek = dateObj.getDay(); // 0 = Sunday, 3 = Wednesday

    if (dayOfWeek === 0 || dayOfWeek === 3) {
      const worshipType: WorshipType = dayOfWeek === 0 ? '주일' : '삼일';
      entries.push({
        id: `${year}-${String(month).padStart(2, '0')}-${String(d).padStart(2, '0')}-${Math.random().toString(36).slice(2, 7)}`,
        year,
        month,
        day: d,
        worshipType,
        locationPreset: '키토본부',
        locationCustom: '',
        topic: '',
        preacherPreset: '김요안',
        preacherCustom: '',
        scripture: '',
        note: '',
        collapsed: false,
      });
    }
  }

  if (withSampleData && month === 11) {
    const sampleMap: Record<
      number,
      {
        worshipType: WorshipType;
        locationPreset: LocationPreset;
        locationCustom: string;
        topic: string;
        preacherPreset: PreacherPreset;
        preacherCustom: string;
        scripture: string;
        note: string;
      }
    > = {
      1: {
        worshipType: '주일',
        locationPreset: '키토본부',
        locationCustom: '',
        topic: '연합예배',
        preacherPreset: '김요안',
        preacherCustom: '',
        scripture: '마13:24-27',
        note: '',
      },
      4: {
        worshipType: '삼일',
        locationPreset: '키토본부',
        locationCustom: '',
        topic: '중등 제2과 아브라함과의 언약과 출애굽',
        preacherPreset: '총회장님영상',
        preacherCustom: '',
        scripture: '요13:24',
        note: '',
      },
      8: {
        worshipType: '주일',
        locationPreset: '키토본부',
        locationCustom: '',
        topic: '하나님의 뜻과 새 일 창조의 시작과 완성',
        preacherPreset: '지파장님영상',
        preacherCustom: '',
        scripture: '눅4:12-15',
        note: '',
      },
      11: {
        worshipType: '삼일',
        locationPreset: '키토본부',
        locationCustom: '',
        topic: '성지순례 1편',
        preacherPreset: '특별영상',
        preacherCustom: '',
        scripture: '계13:16',
        note: '',
      },
    };

    return entries.map((entry) => {
      const sample = sampleMap[entry.day];
      if (sample) {
        return { ...entry, ...sample };
      }
      return entry;
    });
  }

  return entries;
}

/**
 * Formats a single WorshipEntry into the exact Telegram line requested:
 * [장소] MM월DD일(삼일 또는 주일) 설교주제 {설교자}/묵도:성경구절 [특이사항 : ㅇㅇㅇ]
 * If note (특이사항) is empty, nothing extra is appended.
 */
function formatTelegramLine(entry: WorshipEntry): string {
  const locationText =
    entry.locationPreset === '기타'
      ? entry.locationCustom.trim() || '기타'
      : entry.locationPreset;

  const preacherText =
    entry.preacherPreset === '기타'
      ? entry.preacherCustom.trim() || '기타'
      : entry.preacherPreset;

  const mm = String(entry.month).padStart(2, '0');
  const dd = String(entry.day).padStart(2, '0');
  const topicText = entry.topic.trim();
  const scriptureText = entry.scripture.trim();
  const noteText = (entry.note || '').trim();

  const topicPart = topicText.length > 0 ? `${topicText} ` : '';
  const baseLine = `[${locationText}] ${mm}월${dd}일(${entry.worshipType}) ${topicPart}{${preacherText}}/묵도:${scriptureText}`;

  if (noteText.length > 0) {
    return `${baseLine} [특이사항 : ${noteText}]`;
  }

  return baseLine;
}

function isEntryFilled(entry: WorshipEntry): boolean {
  return Boolean(
    entry.topic.trim() ||
      entry.scripture.trim() ||
      (entry.note && entry.note.trim())
  );
}

const STANDARD_LOCATION_PRESETS: LocationPreset[] = [
  '키토본부',
  '빌록시',
  '푸힐리',
  '오따발로',
];

const STANDARD_PREACHER_PRESETS: PreacherPreset[] = [
  '김요안',
  '지파장님영상',
  '총회장님영상',
  '특별영상',
];

function getResolvedLocation(entry: WorshipEntry): string {
  return entry.locationPreset === '기타'
    ? entry.locationCustom.trim() || '기타'
    : entry.locationPreset;
}

/**
 * Parses a pasted Telegram worship schedule text back into structured WorshipEntry records.
 * Supports header lines (e.g. ✅예배 일정), optional numbering (1. 2. ...),
 * spaced or unspaced brackets, optional /묵도: scripture, and optional [특이사항 : ...] suffix.
 */
function parseTelegramScheduleText(
  rawText: string,
  baseYear: number
): { parsed: WorshipEntry[]; skippedCount: number } {
  const lines = rawText.split(/\r?\n/);
  const parsed: WorshipEntry[] = [];
  let skippedCount = 0;
  let currentYear = baseYear;
  let prevMonth: number | null = null;

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;

    // Ignore standard header lines like "✅예배 일정"
    if (/^[✅✔☑*]?\s*예배\s*일정\s*$/.test(trimmed)) {
      continue;
    }

    // Strip optional leading numbering (e.g., "1. ", "2) ")
    let working = trimmed.replace(/^\d+\s*[.)]\s*/, '').trim();

    // Extract optional trailing [특이사항 : ...]
    let note = '';
    const noteMatch = working.match(/\[\s*특이사항\s*[:：]\s*([^\]]*)\]\s*$/);
    if (noteMatch && noteMatch.index !== undefined) {
      note = noteMatch[1].trim();
      working = working.slice(0, noteMatch.index).trim();
    }

    // Extract [장소], MM월DD일, (주일|삼일), and remainder
    const headMatch = working.match(
      /^\[([^\]]+)\]\s*(\d{1,2})\s*월\s*(\d{1,2})\s*일\s*\(\s*(주일|삼일)\s*\)\s*(.*)$/
    );
    if (!headMatch) {
      skippedCount++;
      continue;
    }

    const rawLocation = headMatch[1].trim();
    const month = Number(headMatch[2]);
    const day = Number(headMatch[3]);
    const worshipType = headMatch[4] as WorshipType;
    const rest = headMatch[5].trim();

    if (month < 1 || month > 12 || day < 1 || day > 31) {
      skippedCount++;
      continue;
    }

    // Handle year rollover when a list crosses from late year (Oct-Dec) to early year (Jan-Mar)
    if (prevMonth !== null && prevMonth >= 10 && month <= 3) {
      currentYear += 1;
    }
    prevMonth = month;

    // Split optional /묵도:성구
    let beforeScripture = rest;
    let scripture = '';
    const scriptureMatch = rest.match(/\/\s*묵도\s*[:：]\s*(.*)$/);
    if (scriptureMatch && scriptureMatch.index !== undefined) {
      beforeScripture = rest.slice(0, scriptureMatch.index).trim();
      scripture = scriptureMatch[1].trim();
    }

    // Extract trailing {설교자}
    let topic = beforeScripture;
    let rawPreacher = '김요안';
    const preacherMatch = beforeScripture.match(/\{([^}]*)\}\s*$/);
    if (preacherMatch && preacherMatch.index !== undefined) {
      rawPreacher = preacherMatch[1].trim();
      topic = beforeScripture.slice(0, preacherMatch.index).trim();
    }

    const locationPreset: LocationPreset = STANDARD_LOCATION_PRESETS.includes(
      rawLocation as LocationPreset
    )
      ? (rawLocation as LocationPreset)
      : '기타';
    const locationCustom =
      locationPreset === '기타'
        ? rawLocation === '기타'
          ? ''
          : rawLocation
        : '';

    const preacherPreset: PreacherPreset = STANDARD_PREACHER_PRESETS.includes(
      rawPreacher as PreacherPreset
    )
      ? (rawPreacher as PreacherPreset)
      : '기타';
    const preacherCustom =
      preacherPreset === '기타'
        ? rawPreacher === '기타'
          ? ''
          : rawPreacher
        : '';

    parsed.push({
      id: `${currentYear}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}-${Math.random().toString(36).slice(2, 7)}`,
      year: currentYear,
      month,
      day,
      worshipType,
      locationPreset,
      locationCustom,
      topic,
      preacherPreset,
      preacherCustom,
      scripture,
      note,
      collapsed: false,
    });
  }

  return { parsed, skippedCount };
}

const WEEKDAYS_KO = ['일', '월', '화', '수', '목', '금', '토'];

interface DateCalendarPopoverProps {
  year: number;
  month: number;
  day: number;
  onSelectDate: (year: number, month: number, day: number) => void;
  onClose: () => void;
  align?: 'left' | 'right';
  vertical?: 'bottom' | 'top';
}

function DateCalendarPopover({
  year,
  month,
  day,
  onSelectDate,
  onClose,
  align = 'left',
  vertical = 'bottom',
}: DateCalendarPopoverProps) {
  const [viewYear, setViewYear] = useState<number>(year);
  const [viewMonth, setViewMonth] = useState<number>(month);
  const popoverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleMouseDown = (event: MouseEvent) => {
      if (
        popoverRef.current &&
        !popoverRef.current.contains(event.target as Node)
      ) {
        onClose();
      }
    };
    document.addEventListener('mousedown', handleMouseDown);
    return () => document.removeEventListener('mousedown', handleMouseDown);
  }, [onClose]);

  const firstDayOfWeek = new Date(viewYear, viewMonth - 1, 1).getDay();
  const daysInMonth = new Date(viewYear, viewMonth, 0).getDate();

  const handlePrevMonth = () => {
    if (viewMonth === 1) {
      setViewYear((y) => y - 1);
      setViewMonth(12);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 12) {
      setViewYear((y) => y + 1);
      setViewMonth(1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  return (
    <div
      ref={popoverRef}
      role="dialog"
      aria-label="날짜 선택 달력"
      className={`absolute ${
        align === 'right' ? 'right-0' : 'left-0'
      } ${
        vertical === 'top' ? 'bottom-full mb-1.5' : 'top-full mt-1.5'
      } z-50 w-72 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-xl dark:shadow-2xl p-3.5 select-none`}
    >
      {/* Year & Month Header */}
      <div className="flex items-center justify-between mb-2.5 pb-2 border-b border-slate-100 dark:border-slate-800">
        <button
          type="button"
          onClick={handlePrevMonth}
          aria-label="이전 달"
          className="p-1 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md transition-colors cursor-pointer"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>

        <div className="flex items-center gap-1 font-display text-xs font-bold text-slate-900 dark:text-slate-100">
          <span>{viewYear}년</span>
          <span>{viewMonth}월</span>
        </div>

        <button
          type="button"
          onClick={handleNextMonth}
          aria-label="다음 달"
          className="p-1 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md transition-colors cursor-pointer"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>

      {/* Quick 1~12 Month Selector Grid for This Year */}
      <div className="grid grid-cols-6 gap-1 mb-3">
        {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => setViewMonth(m)}
            className={`py-1 text-[11px] font-medium rounded-md transition-colors cursor-pointer ${
              viewMonth === m
                ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 font-semibold'
                : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            {m}월
          </button>
        ))}
      </div>

      {/* Weekday Headers */}
      <div className="grid grid-cols-7 gap-1 text-center mb-1">
        {WEEKDAYS_KO.map((w, idx) => (
          <div
            key={w}
            className={`text-[11px] font-semibold py-0.5 ${
              idx === 0
                ? 'text-rose-600 dark:text-rose-400'
                : idx === 3
                  ? 'text-blue-600 dark:text-blue-400'
                  : 'text-slate-400 dark:text-slate-500'
            }`}
          >
            {w}
          </div>
        ))}
      </div>

      {/* Calendar Days Grid */}
      <div className="grid grid-cols-7 gap-1 font-mono-tabular">
        {Array.from({ length: firstDayOfWeek }).map((_, idx) => (
          <div key={`empty-${idx}`} className="h-8" />
        ))}

        {Array.from({ length: daysInMonth }, (_, i) => i + 1).map((d) => {
          const dow = new Date(viewYear, viewMonth - 1, d).getDay();
          const isSelected =
            viewYear === year && viewMonth === month && d === day;
          const isSunday = dow === 0;
          const isWednesday = dow === 3;

          return (
            <button
              key={d}
              type="button"
              onClick={() => {
                onSelectDate(viewYear, viewMonth, d);
                onClose();
              }}
              className={`h-8 rounded-lg text-xs flex flex-col items-center justify-center transition-colors cursor-pointer ${
                isSelected
                  ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 font-bold shadow-xs'
                  : isSunday
                    ? 'bg-rose-50/70 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 font-semibold hover:bg-rose-100 dark:hover:bg-rose-900/60'
                    : isWednesday
                      ? 'bg-blue-50/70 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 font-semibold hover:bg-blue-100 dark:hover:bg-blue-900/60'
                      : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              <span>{d}</span>
            </button>
          );
        })}
      </div>

      {/* Legend & Close Footer */}
      <div className="mt-2.5 pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
        <div className="flex items-center gap-2">
          <span className="text-rose-600 dark:text-rose-400 font-medium">일(주일)</span>
          <span>·</span>
          <span className="text-blue-600 dark:text-blue-400 font-medium">수(삼일)</span>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 font-medium cursor-pointer"
        >
          닫기
        </button>
      </div>
    </div>
  );
}

export default function App() {
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY);
      if (saved === 'dark' || saved === 'light') {
        return saved;
      }
    } catch {
      // ignore storage errors
    }
    return 'light';
  });

  const [selectedYear, setSelectedYear] = useState<number>(2026);
  const [selectedMonth, setSelectedMonth] = useState<number>(11);
  const [openCalendarRowId, setOpenCalendarRowId] = useState<string | null>(
    null
  );

  const [entries, setEntries] = useState<WorshipEntry[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed.map((item: WorshipEntry) => ({
            ...item,
            note: item.note ?? '',
            collapsed: item.collapsed ?? false,
          }));
        }
      }
    } catch {
      // ignore storage errors
    }
    return generateMonthlySchedule(2026, 11, false);
  });

  // Output formatting & date range extraction options
  const [extractStartDate, setExtractStartDate] = useState<{
    year: number;
    month: number;
    day: number;
  }>(() => {
    if (entries.length > 0) {
      const first = entries[0];
      return { year: first.year, month: first.month, day: first.day };
    }
    return { year: 2026, month: 11, day: 1 };
  });

  const [extractEndDate, setExtractEndDate] = useState<{
    year: number;
    month: number;
    day: number;
  }>(() => {
    if (entries.length > 0) {
      const last = entries[entries.length - 1];
      const lastDayOfMonth = new Date(last.year, last.month, 0).getDate();
      return {
        year: last.year,
        month: last.month,
        day: Math.max(last.day, lastDayOfMonth),
      };
    }
    return { year: 2026, month: 11, day: 30 };
  });

  // Bottom sequential worship date adder target state
  const [nextBottomDate, setNextBottomDate] = useState<{
    year: number;
    month: number;
    day: number;
    worshipType: WorshipType;
  }>(() => {
    if (entries.length > 0) {
      const last = entries[entries.length - 1];
      return getNextWorshipDate(last.year, last.month, last.day);
    }
    return { year: 2026, month: 11, day: 1, worshipType: '주일' };
  });

  // Collapsible main section toggle
  const [isMainListSectionCollapsed, setIsMainListSectionCollapsed] =
    useState<boolean>(false);

  const [onlyFilledRows, setOnlyFilledRows] = useState<boolean>(false);
  const [doubleLineBreak, setDoubleLineBreak] = useState<boolean>(true);
  const [worshipFilter, setWorshipFilter] = useState<'전체' | WorshipType>('전체');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Batch default location helper
  const [batchLocationPreset, setBatchLocationPreset] =
    useState<LocationPreset>('키토본부');
  const [batchLocationCustom, setBatchLocationCustom] = useState<string>('');

  // Reverse Telegram import panel state (collapsed by default)
  const [isReverseImportOpen, setIsReverseImportOpen] = useState<boolean>(false);
  const [reverseImportMode, setReverseImportMode] = useState<'merge' | 'replace'>(
    'merge'
  );
  const [reverseImportText, setReverseImportText] = useState<string>('');
  const [reverseImportError, setReverseImportError] = useState<string | null>(
    null
  );

  // Active top workspace tab & direct Telegram sending states
  const [activeTab, setActiveTab] = useState<'schedule' | 'committee' | 'serviceInfo'>(
    'schedule'
  );
  const [sendingTarget, setSendingTarget] = useState<
    'schedule' | 'committee' | 'serviceInfo' | null
  >(null);

  // Copy feedback & toast states
  const [copiedAll, setCopiedAll] = useState<boolean>(false);
  const [copiedRowId, setCopiedRowId] = useState<string | null>(null);
  const [toast, setToast] = useState<{
    text: string;
    type: 'success' | 'error';
  } | null>(null);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // ignore storage errors
    }
  }, [theme]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
    } catch {
      // ignore storage errors
    }
  }, [entries]);

  // Close calendar popover on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenCalendarRowId(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const showToast = (msg: string, type: 'success' | 'error' = 'success') => {
    setToast({ text: msg, type });
    window.setTimeout(() => {
      setToast((prev) => (prev?.text === msg ? null : prev));
    }, type === 'error' ? 4500 : 2600);
  };

  // Switch back to schedule tab and optionally scroll to an anchor section
  const navigateToScheduleSection = (sectionId?: string) => {
    const switchingFromOtherTab = activeTab !== 'schedule';
    setActiveTab('schedule');
    if (sectionId) {
      window.setTimeout(
        () => {
          document
            .getElementById(sectionId)
            ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        },
        switchingFromOtherTab ? 50 : 0
      );
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  // Instant direct send to Telegram via secure server-side proxy
  const handleSendToTelegram = async (
    target: 'schedule' | 'committee' | 'serviceInfo',
    text: string
  ) => {
    if (sendingTarget) return;
    const trimmed = text.trim();
    if (!trimmed) {
      showToast('전송할 텍스트 내용이 비어 있습니다.', 'error');
      return;
    }

    setSendingTarget(target);
    try {
      const response = await fetch('/api/telegram/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ target, text: trimmed }),
      });

      const contentType = response.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        showToast(
          '현재 정적 호스팅 환경에서는 서버 직접 전송을 사용할 수 없습니다. 복사 버튼을 이용해 주세요.',
          'error'
        );
        return;
      }

      const data = (await response.json()) as {
        ok?: boolean;
        destination?: string;
        error?: string;
      };

      if (!response.ok || !data.ok) {
        showToast(data.error || '텔레그램 전송에 실패했습니다.', 'error');
        return;
      }

      const fallbackDest =
        target === 'schedule'
          ? 'General 예배일정 방'
          : target === 'committee'
            ? '예배위원 소주제방 (#72)'
            : '예배정보 소주제방 (#4)';
      const destLabel = data.destination || fallbackDest;
      showToast(`${destLabel}으로 텔레그램 전송을 완료했습니다!`, 'success');
    } catch {
      showToast(
        '전송 서버에 연결하지 못했습니다. 잠시 후 다시 시도하거나 복사 기능을 이용해 주세요.',
        'error'
      );
    } finally {
      setSendingTarget(null);
    }
  };

  // Update a single entry field
  const updateEntry = <K extends keyof WorshipEntry>(
    id: string,
    field: K,
    value: WorshipEntry[K]
  ) => {
    setEntries((prev) =>
      prev.map((item) => (item.id === id ? { ...item, [field]: value } : item))
    );
  };

  // Toggle collapse state of a single row
  const toggleRowCollapse = (id: string) => {
    setEntries((prev) =>
      prev.map((item) =>
        item.id === id ? { ...item, collapsed: !item.collapsed } : item
      )
    );
  };

  // Bulk collapse rows before the extraction start date (or toggle all)
  const collapseRowsBeforeStartDate = () => {
    const startNum =
      extractStartDate.year * 10000 +
      extractStartDate.month * 100 +
      extractStartDate.day;
    let collapsedCount = 0;

    setEntries((prev) =>
      prev.map((item) => {
        const entryNum = item.year * 10000 + item.month * 100 + item.day;
        if (entryNum < startNum) {
          collapsedCount++;
          return { ...item, collapsed: true };
        }
        return item;
      })
    );

    if (collapsedCount > 0) {
      showToast(
        `추출 시작날짜(${extractStartDate.month}월 ${extractStartDate.day}일) 이전 ${collapsedCount}개 주차를 접었습니다.`
      );
    } else {
      showToast(
        '추출 시작날짜 이전에 해당하는 주차가 없습니다. 개별 행의 [접기] 버튼을 눌러 접을 수 있습니다.'
      );
    }
  };

  const setAllRowsCollapsed = (collapsed: boolean) => {
    setEntries((prev) => prev.map((item) => ({ ...item, collapsed })));
    showToast(
      collapsed
        ? '모든 예배 주차 행을 한 줄로 접었습니다.'
        : '접혀 있던 모든 예배 주차 행을 펼쳤습니다.'
    );
  };

  // Select date from the calendar popover in a single click
  const handleSelectDateFromCalendar = (
    id: string,
    newYear: number,
    newMonth: number,
    newDay: number
  ) => {
    const dow = new Date(newYear, newMonth - 1, newDay).getDay();
    setEntries((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;
        const autoWorshipType: WorshipType =
          dow === 0 ? '주일' : dow === 3 ? '삼일' : item.worshipType;
        return {
          ...item,
          year: newYear,
          month: newMonth,
          day: newDay,
          worshipType: autoWorshipType,
        };
      })
    );
  };

  // Add another location entry on the same date right below the target entry
  const duplicateDateRow = (index: number) => {
    const source = entries[index];
    if (!source) return;
    const newEntry: WorshipEntry = {
      id: `${source.year}-${String(source.month).padStart(2, '0')}-${String(source.day).padStart(2, '0')}-${Math.random().toString(36).slice(2, 7)}`,
      year: source.year,
      month: source.month,
      day: source.day,
      worshipType: source.worshipType,
      locationPreset: '키토본부',
      locationCustom: '',
      topic: '',
      preacherPreset: '김요안',
      preacherCustom: '',
      scripture: '',
      note: '',
      collapsed: false,
    };
    const updated = [...entries];
    updated.splice(index + 1, 0, newEntry);
    setEntries(updated);
    showToast(
      `${String(source.month).padStart(2, '0')}월 ${String(source.day).padStart(2, '0')}일(${source.worshipType})에 새 장소 기록 행을 추가했습니다.`
    );
  };

  // Add a new custom row at the bottom using nextBottomDate and automatically advance nextBottomDate to the next worship day
  const addCustomRowAtBottom = () => {
    const target = nextBottomDate;

    const newEntry: WorshipEntry = {
      id: `${target.year}-${String(target.month).padStart(2, '0')}-${String(target.day).padStart(2, '0')}-${Math.random().toString(36).slice(2, 7)}`,
      year: target.year,
      month: target.month,
      day: target.day,
      worshipType: target.worshipType,
      locationPreset: '키토본부',
      locationCustom: '',
      topic: '',
      preacherPreset: '김요안',
      preacherCustom: '',
      scripture: '',
      note: '',
      collapsed: false,
    };

    setEntries((prev) => [...prev, newEntry]);

    // If the added date is beyond current extractEndDate, expand extractEndDate automatically so it appears in Telegram preview
    const addedNum = target.year * 10000 + target.month * 100 + target.day;
    const endNum =
      extractEndDate.year * 10000 +
      extractEndDate.month * 100 +
      extractEndDate.day;
    if (addedNum > endNum) {
      setExtractEndDate({
        year: target.year,
        month: target.month,
        day: target.day,
      });
    }

    // Automatically advance nextBottomDate to the next upcoming Wednesday (삼일) or Sunday (주일)
    const upcoming = getNextWorshipDate(target.year, target.month, target.day);
    setNextBottomDate(upcoming);

    showToast(
      `${String(target.month).padStart(2, '0')}월 ${String(target.day).padStart(2, '0')}일(${target.worshipType}) 행 추가 완료 (다음 추가일: ${String(upcoming.month).padStart(2, '0')}월 ${String(upcoming.day).padStart(2, '0')}일 ${upcoming.worshipType})`
    );
  };

  // Delete a row
  const removeRow = (id: string) => {
    if (entries.length <= 1) {
      setEntries((prev) =>
        prev.map((item) =>
          item.id === id
            ? {
                ...item,
                locationPreset: '키토본부',
                locationCustom: '',
                topic: '',
                scripture: '',
                note: '',
              }
            : item
        )
      );
      showToast('행의 입력 내용을 비웠습니다.');
      return;
    }
    setEntries((prev) => prev.filter((item) => item.id !== id));
    showToast('선택한 행을 삭제했습니다.');
  };

  // Sort entries chronologically by year, month, and day
  const sortEntriesByDate = () => {
    setEntries((prev) =>
      [...prev].sort((a, b) => {
        if (a.year !== b.year) return a.year - b.year;
        if (a.month !== b.month) return a.month - b.month;
        return a.day - b.day;
      })
    );
    showToast('날짜순(오름차순)으로 행을 정렬했습니다.');
  };

  // Change year or month and generate that month's Sundays & Wednesdays
  const handleMonthChange = (newYear: number, newMonth: number) => {
    setSelectedYear(newYear);
    setSelectedMonth(newMonth);
    const lastDay = new Date(newYear, newMonth, 0).getDate();
    setExtractStartDate({ year: newYear, month: newMonth, day: 1 });
    setExtractEndDate({ year: newYear, month: newMonth, day: lastDay });
    const freshSchedule = generateMonthlySchedule(newYear, newMonth, false);
    setEntries(freshSchedule);
    if (freshSchedule.length > 0) {
      const last = freshSchedule[freshSchedule.length - 1];
      setNextBottomDate(getNextWorshipDate(last.year, last.month, last.day));
    }
    showToast(
      `${newYear}년 ${newMonth}월 주일·삼일예배 일정을 자동 생성했습니다.`
    );
  };

  // Reset to clean empty schedule with '키토본부' default
  const handleClearAllInputs = () => {
    const lastDay = new Date(selectedYear, selectedMonth, 0).getDate();
    setExtractStartDate({ year: selectedYear, month: selectedMonth, day: 1 });
    setExtractEndDate({
      year: selectedYear,
      month: selectedMonth,
      day: lastDay,
    });
    const cleanSchedule = generateMonthlySchedule(
      selectedYear,
      selectedMonth,
      false
    );
    setEntries(cleanSchedule);
    if (cleanSchedule.length > 0) {
      const last = cleanSchedule[cleanSchedule.length - 1];
      setNextBottomDate(getNextWorshipDate(last.year, last.month, last.day));
    }
    showToast('모든 입력 칸을 빈 양식(기본 장소: 키토본부)으로 초기화했습니다.');
  };

  // Load the 4 sample records
  const handleLoadSampleData = () => {
    setSelectedYear(2026);
    setSelectedMonth(11);
    setExtractStartDate({ year: 2026, month: 11, day: 1 });
    setExtractEndDate({ year: 2026, month: 11, day: 30 });
    const sampleSchedule = generateMonthlySchedule(2026, 11, true);
    setEntries(sampleSchedule);
    if (sampleSchedule.length > 0) {
      const last = sampleSchedule[sampleSchedule.length - 1];
      setNextBottomDate(getNextWorshipDate(last.year, last.month, last.day));
    }
    showToast('11월 예시 데이터를 불러왔습니다.');
  };

  // Apply location to all existing rows at once
  const applyBatchLocationToAll = () => {
    setEntries((prev) =>
      prev.map((item) => ({
        ...item,
        locationPreset: batchLocationPreset,
        locationCustom:
          batchLocationPreset === '기타' ? batchLocationCustom : '',
      }))
    );
    const label =
      batchLocationPreset === '기타'
        ? batchLocationCustom.trim() || '기타'
        : batchLocationPreset;
    showToast(`모든 행의 설교장소를 [${label}](으)로 일괄 변경했습니다.`);
  };

  // Filtered entries for editor display
  const displayedEntries = useMemo(() => {
    return entries.filter((entry) => {
      if (worshipFilter !== '전체' && entry.worshipType !== worshipFilter) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        const loc =
          entry.locationPreset === '기타'
            ? entry.locationCustom
            : entry.locationPreset;
        const preacher =
          entry.preacherPreset === '기타'
            ? entry.preacherCustom
            : entry.preacherPreset;
        const dateStr = `${String(entry.month).padStart(2, '0')}월${String(entry.day).padStart(2, '0')}일`;
        return (
          entry.topic.toLowerCase().includes(q) ||
          entry.scripture.toLowerCase().includes(q) ||
          (entry.note || '').toLowerCase().includes(q) ||
          loc.toLowerCase().includes(q) ||
          preacher.toLowerCase().includes(q) ||
          dateStr.includes(q)
        );
      }
      return true;
    });
  }, [entries, worshipFilter, searchQuery]);

  // Extracted Telegram lines filtered by [extractStartDate, extractEndDate] in chronological / entry order
  const extractedEntries = useMemo(() => {
    const startNum =
      extractStartDate.year * 10000 +
      extractStartDate.month * 100 +
      extractStartDate.day;
    const endNum =
      extractEndDate.year * 10000 +
      extractEndDate.month * 100 +
      extractEndDate.day;

    return entries.filter((e) => {
      const entryNum = e.year * 10000 + e.month * 100 + e.day;
      if (entryNum < startNum || entryNum > endNum) {
        return false;
      }
      if (onlyFilledRows && !isEntryFilled(e)) {
        return false;
      }
      return true;
    });
  }, [entries, extractStartDate, extractEndDate, onlyFilledRows]);

  const telegramOutputText = useMemo(() => {
    if (extractedEntries.length === 0) return '';
    const numberedLines = extractedEntries.map(
      (entry, idx) => `${idx + 1}. ${formatTelegramLine(entry)}`
    );
    const sep = doubleLineBreak ? '\n\n' : '\n';
    return ['✅예배 일정', ...numberedLines].join(sep);
  }, [extractedEntries, doubleLineBreak]);

  const filledCount = useMemo(
    () => entries.filter((e) => isEntryFilled(e)).length,
    [entries]
  );

  const collapsedCount = useMemo(
    () => entries.filter((e) => e.collapsed).length,
    [entries]
  );

  // Copy full Telegram output
  const handleCopyAll = async () => {
    if (!telegramOutputText.trim()) {
      showToast('선택한 추출 기간 내에 복사할 예배 기록이 없습니다.');
      return;
    }
    try {
      await navigator.clipboard.writeText(telegramOutputText);
      setCopiedAll(true);
      showToast('텔레그램 양식 텍스트가 클립보드에 복사되었습니다.');
      window.setTimeout(() => setCopiedAll(false), 2000);
    } catch {
      showToast('클립보드 복사에 실패했습니다. 텍스트 영역을 직접 선택해 복사해 주세요.');
    }
  };

  // Copy a single row's formatted string
  const handleCopySingleRow = async (entry: WorshipEntry, rowIndex: number) => {
    const line = `${rowIndex + 1}. ${formatTelegramLine(entry)}`;
    try {
      await navigator.clipboard.writeText(line);
      setCopiedRowId(entry.id);
      showToast(`복사 완료: ${line}`);
      window.setTimeout(() => {
        setCopiedRowId((prev) => (prev === entry.id ? null : prev));
      }, 1800);
    } catch {
      showToast('복사에 실패했습니다.');
    }
  };

  // Reverse-import completed Telegram schedule text directly into the central editor
  const applyReverseTelegramImport = (rawText: string) => {
    const { parsed, skippedCount } = parseTelegramScheduleText(
      rawText,
      selectedYear
    );

    if (parsed.length === 0) {
      setReverseImportText(rawText);
      setReverseImportError(
        '인식할 수 있는 예배 일정 줄이 없습니다. 예: [키토본부] 11월01일(주일) 주제 {김요안}/묵도:성구'
      );
      return;
    }

    let nextEntries: WorshipEntry[] = [];
    let updatedCount = 0;
    let addedCount = 0;

    if (reverseImportMode === 'replace') {
      nextEntries = [...parsed].sort((a, b) => {
        if (a.year !== b.year) return a.year - b.year;
        if (a.month !== b.month) return a.month - b.month;
        return a.day - b.day;
      });
    } else {
      nextEntries = [...entries];
      const matchedIndices = new Set<number>();

      for (const imported of parsed) {
        const importedLoc = getResolvedLocation(imported);

        // 1) Exact match on date + worshipType + location
        let matchIdx = nextEntries.findIndex(
          (e, idx) =>
            !matchedIndices.has(idx) &&
            e.year === imported.year &&
            e.month === imported.month &&
            e.day === imported.day &&
            e.worshipType === imported.worshipType &&
            getResolvedLocation(e) === importedLoc
        );

        // 2) Fallback: empty row on same date + worshipType
        if (matchIdx === -1) {
          matchIdx = nextEntries.findIndex(
            (e, idx) =>
              !matchedIndices.has(idx) &&
              e.year === imported.year &&
              e.month === imported.month &&
              e.day === imported.day &&
              e.worshipType === imported.worshipType &&
              !isEntryFilled(e)
          );
        }

        // 3) Fallback: empty row on same date
        if (matchIdx === -1) {
          matchIdx = nextEntries.findIndex(
            (e, idx) =>
              !matchedIndices.has(idx) &&
              e.year === imported.year &&
              e.month === imported.month &&
              e.day === imported.day &&
              !isEntryFilled(e)
          );
        }

        if (matchIdx !== -1) {
          matchedIndices.add(matchIdx);
          nextEntries[matchIdx] = {
            ...imported,
            id: nextEntries[matchIdx].id,
            collapsed: false,
          };
          updatedCount++;
        } else {
          nextEntries.push({ ...imported, collapsed: false });
          addedCount++;
        }
      }

      nextEntries.sort((a, b) => {
        if (a.year !== b.year) return a.year - b.year;
        if (a.month !== b.month) return a.month - b.month;
        return a.day - b.day;
      });
    }

    setEntries(nextEntries);
    setIsMainListSectionCollapsed(false);

    // Auto-adjust extraction date range to match the imported schedule's date span
    const sortedParsed = [...parsed].sort(
      (a, b) =>
        a.year * 10000 +
        a.month * 100 +
        a.day -
        (b.year * 10000 + b.month * 100 + b.day)
    );
    const firstImported = sortedParsed[0];
    const lastImported = sortedParsed[sortedParsed.length - 1];
    setExtractStartDate({
      year: firstImported.year,
      month: firstImported.month,
      day: firstImported.day,
    });
    setExtractEndDate({
      year: lastImported.year,
      month: lastImported.month,
      day: lastImported.day,
    });

    // Update bottom sequential adder target to the next worship day after the latest entry
    if (nextEntries.length > 0) {
      const latest = nextEntries[nextEntries.length - 1];
      setNextBottomDate(
        getNextWorshipDate(latest.year, latest.month, latest.day)
      );
    }

    // Clear input and auto-collapse the panel
    setReverseImportText('');
    setReverseImportError(null);
    setIsReverseImportOpen(false);

    const skippedSuffix =
      skippedCount > 0 ? ` (미인식 ${skippedCount}줄 제외)` : '';
    if (reverseImportMode === 'replace') {
      showToast(
        `텔레그램 일정 ${parsed.length}건으로 전체 교체했습니다.${skippedSuffix}`
      );
    } else {
      showToast(
        `텔레그램 일정 ${parsed.length}건을 자동 반영했습니다 (덮어쓰기 ${updatedCount}건 · 신규 ${addedCount}건).${skippedSuffix}`
      );
    }
  };

  const handleReverseImportPaste = (
    e: React.ClipboardEvent<HTMLTextAreaElement>
  ) => {
    const pasted = e.clipboardData.getData('text');
    if (!pasted.trim()) return;
    e.preventDefault();
    applyReverseTelegramImport(pasted);
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 transition-colors">
      {/* Top Bar Contract: 3 zones separated by gap-6 */}
      <header className="sticky top-0 z-30 flex items-center justify-between gap-4 sm:gap-8 px-4 sm:px-6 py-3.5 bg-white dark:bg-slate-900/95 dark:backdrop-blur-sm border-b border-slate-200 dark:border-slate-800 transition-colors">
        {/* Zone 1: Single text element wordmark */}
        <button
          type="button"
          onClick={() => navigateToScheduleSection()}
          className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0 cursor-pointer"
        >
          예배계획
        </button>

        {/* Zone 2: Concise single-line navigation links + 예배위원 배정 tab */}
        <nav
          aria-label="주요 메뉴"
          className="hidden lg:flex items-center gap-5 text-sm font-medium text-slate-600 dark:text-slate-300"
        >
          <button
            type="button"
            onClick={() => navigateToScheduleSection('schedule-editor')}
            className={`transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'schedule'
                ? 'text-slate-900 dark:text-white font-semibold hover:underline underline-offset-4'
                : 'hover:text-slate-900 dark:hover:text-white hover:underline underline-offset-4'
            }`}
          >
            예배 기록표
          </button>
          <button
            type="button"
            onClick={() => navigateToScheduleSection('batch-tools')}
            className="hover:text-slate-900 dark:hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            장소 일괄 설정
          </button>
          <button
            type="button"
            onClick={() => navigateToScheduleSection('telegram-preview')}
            className="hover:text-slate-900 dark:hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            텔레그램 텍스트 추출
          </button>
          <button
            type="button"
            onClick={() => navigateToScheduleSection('format-guide')}
            className="hover:text-slate-900 dark:hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            양식 안내
          </button>
          <span
            aria-hidden="true"
            className="h-4 w-px bg-slate-200 dark:bg-slate-700"
          />
          <button
            type="button"
            onClick={() => {
              setActiveTab('committee');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            aria-current={activeTab === 'committee' ? 'page' : undefined}
            className={`px-3 py-1.5 rounded-lg text-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'committee'
                ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 font-semibold shadow-xs'
                : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 font-medium'
            }`}
          >
            예배위원 배정
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab('serviceInfo');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            aria-current={activeTab === 'serviceInfo' ? 'page' : undefined}
            className={`px-3 py-1.5 rounded-lg text-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === 'serviceInfo'
                ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 font-semibold shadow-xs'
                : 'text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 font-medium'
            }`}
          >
            예배정보
          </button>
        </nav>

        {/* Zone 3: Theme Switch Tab + Primary Action */}
        <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
          {/* Segmented Light / Dark Theme Switch Tab */}
          <div
            role="tablist"
            aria-label="테마 전환"
            className="inline-flex items-center gap-0.5 p-1 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg shrink-0"
          >
            <button
              type="button"
              role="tab"
              aria-selected={theme === 'light'}
              onClick={() => setTheme('light')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                theme === 'light'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              <Sun className="w-3.5 h-3.5 shrink-0" />
              <span>라이트</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={theme === 'dark'}
              onClick={() => setTheme('dark')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                theme === 'dark'
                  ? 'bg-slate-700 text-white shadow-xs'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              <Moon className="w-3.5 h-3.5 shrink-0" />
              <span>다크</span>
            </button>
          </div>

          {activeTab === 'schedule' ? (
            <button
              type="button"
              onClick={handleCopyAll}
              className="inline-flex items-center gap-2 px-3.5 sm:px-4 py-2 text-xs font-semibold text-white dark:text-slate-900 bg-slate-900 dark:bg-slate-100 rounded-lg hover:bg-slate-800 dark:hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 dark:focus-visible:outline-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {copiedAll ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-400 dark:text-emerald-600" />
                  <span className="hidden sm:inline">전체 복사 완료</span>
                  <span className="sm:hidden">복사됨</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">텔레그램 텍스트 복사</span>
                  <span className="sm:hidden">복사</span>
                </>
              )}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => navigateToScheduleSection()}
              className="inline-flex items-center gap-1.5 px-3.5 sm:px-4 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Calendar className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">예배 일정으로</span>
              <span className="sm:hidden">일정</span>
            </button>
          )}
        </div>
      </header>

      {/* Main Content Container (1440px max-width desktop workspace) */}
      <main
        id="top"
        className="flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 py-6"
      >
        {/* Mobile & Tablet Workspace Tab Switcher */}
        <div
          role="tablist"
          aria-label="작업 화면 전환"
          className="lg:hidden mb-5 inline-flex items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-800 rounded-xl w-full sm:w-auto"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'schedule'}
            onClick={() => setActiveTab('schedule')}
            className={`flex-1 sm:flex-none px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'schedule'
                ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            예배 일정 기록
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'committee'}
            onClick={() => setActiveTab('committee')}
            className={`flex-1 sm:flex-none px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'committee'
                ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            예배위원 배정
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'serviceInfo'}
            onClick={() => setActiveTab('serviceInfo')}
            className={`flex-1 sm:flex-none px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'serviceInfo'
                ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            예배정보
          </button>
        </div>

        {activeTab === 'committee' ? (
          <WorshipCommitteeTab
            isSendingTelegram={sendingTarget === 'committee'}
            onSendTelegram={(text) => handleSendToTelegram('committee', text)}
            onNotify={(msg) => showToast(msg, 'success')}
          />
        ) : activeTab === 'serviceInfo' ? (
          <WorshipInfoTab
            scheduleEntries={entries}
            isSendingTelegram={sendingTarget === 'serviceInfo'}
            onSendTelegram={(text) => handleSendToTelegram('serviceInfo', text)}
            onNotify={(msg) => showToast(msg, 'success')}
          />
        ) : (
          <>
        {/* Workspace Header & Summary Bar */}
        <section className="mb-6 flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
          <div>
            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mb-1.5 font-mono-tabular">
              <span>
                {selectedYear}년 {selectedMonth}월 예배 일정
              </span>
              <span aria-hidden="true">·</span>
              <span>전체 {entries.length}개 행</span>
              <span aria-hidden="true">·</span>
              <span>작성 완료 {filledCount}건</span>
              {collapsedCount > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>접힌 주차 {collapsedCount}개</span>
                </>
              )}
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight">
              주일·삼일예배 설교 기록 및 텔레그램 추출
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400 max-w-2xl">
              지나간 주차는 삭제하지 않고 한 줄로 접어둘 수 있으며, 우측 추출 기간(시작날짜~끝날짜)을 선택해 원하는 날짜 구간만 텔레그램 텍스트로 복사할 수 있습니다.
            </p>
          </div>

          {/* Action Toolbar */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Month / Year Selector */}
            <div className="inline-flex items-center gap-1.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200">
              <Calendar className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" />
              <select
                aria-label="연도 선택"
                value={selectedYear}
                onChange={(e) =>
                  handleMonthChange(Number(e.target.value), selectedMonth)
                }
                className="bg-transparent font-mono-tabular font-semibold text-slate-900 dark:text-slate-100 focus:outline-none cursor-pointer"
              >
                <option value={2025} className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100">2025년</option>
                <option value={2026} className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100">2026년</option>
                <option value={2027} className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100">2027년</option>
              </select>
              <span className="text-slate-300 dark:text-slate-600">/</span>
              <select
                aria-label="월 선택"
                value={selectedMonth}
                onChange={(e) =>
                  handleMonthChange(selectedYear, Number(e.target.value))
                }
                className="bg-transparent font-mono-tabular font-semibold text-slate-900 dark:text-slate-100 focus:outline-none cursor-pointer"
              >
                {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                  <option
                    key={m}
                    value={m}
                    className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                  >
                    {m}월
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={handleLoadSampleData}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
              <span>예시 데이터 채우기</span>
            </button>

            <button
              type="button"
              onClick={handleClearAllInputs}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
              <span>빈 양식으로 초기화</span>
            </button>
          </div>
        </section>

        {/* Two-Column Split Layout: Left 65% Schedule Editor, Right 35% Sticky Telegram Output */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* LEFT COLUMN: Schedule Table Editor (8 cols on xl) */}
          <div id="schedule-editor" className="xl:col-span-8 space-y-4">
            {/* Filter & Batch Location Bar */}
            <div
              id="batch-tools"
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-4"
            >
              {/* Left: Segmented Worship Type Filter + Search */}
              <div className="flex flex-wrap items-center gap-2.5">
                <div
                  role="group"
                  aria-label="예배 구분 필터"
                  className="inline-flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-lg"
                >
                  {(['전체', '주일', '삼일'] as const).map((tab) => (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => setWorshipFilter(tab)}
                      className={`px-3 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        worshipFilter === tab
                          ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                      }`}
                    >
                      {tab === '전체' ? '전체 예배' : `${tab}예배`}
                    </button>
                  ))}
                </div>

                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="주제, 장소, 성구, 특이사항 검색..."
                    className="pl-8 pr-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-900/15 dark:focus:ring-slate-400/20 focus:border-slate-400 dark:focus:border-slate-500 w-48 sm:w-56"
                  />
                </div>
              </div>

              {/* Right: Quick Batch Location Setter */}
              <div className="flex flex-wrap items-center gap-2 pt-3 md:pt-0 border-t md:border-t-0 border-slate-100 dark:border-slate-800">
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap">
                  전체 장소 일괄 적용:
                </span>
                <select
                  aria-label="일괄 적용할 설교장소 선택"
                  value={batchLocationPreset}
                  onChange={(e) => {
                    const nextPreset = e.target.value as LocationPreset;
                    setBatchLocationPreset(nextPreset);
                    if (nextPreset === '기타') {
                      setBatchLocationCustom('');
                    }
                  }}
                  className="px-2.5 py-1.5 text-xs font-medium bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:border-slate-400 dark:focus:border-slate-500 cursor-pointer"
                >
                  {LOCATION_OPTIONS.map((loc) => (
                    <option
                      key={loc}
                      value={loc}
                      className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                    >
                      [{loc}]
                    </option>
                  ))}
                </select>

                {batchLocationPreset === '기타' && (
                  <input
                    type="text"
                    value={batchLocationCustom}
                    onChange={(e) => setBatchLocationCustom(e.target.value)}
                    placeholder="입력해주세요 (예: 빠스따사)"
                    className="px-2.5 py-1.5 text-xs bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-slate-900/15 dark:focus:ring-slate-400/20 w-44"
                  />
                )}

                <button
                  type="button"
                  onClick={applyBatchLocationToAll}
                  className="px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  일괄 변경
                </button>
              </div>
            </div>

            {/* Schedule Entry List Card */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl">
              <div
                className={`px-4 py-3 bg-slate-50/80 dark:bg-slate-800/50 flex flex-wrap items-center justify-between gap-3 ${
                  isMainListSectionCollapsed
                    ? 'rounded-xl'
                    : 'border-b border-slate-200 dark:border-slate-800 rounded-t-xl'
                }`}
              >
                <div className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-200">
                  <button
                    type="button"
                    onClick={() =>
                      setIsMainListSectionCollapsed((prev) => !prev)
                    }
                    className="inline-flex items-center gap-1.5 font-semibold text-slate-900 dark:text-white hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                  >
                    {isMainListSectionCollapsed ? (
                      <ChevronDown className="w-4 h-4 text-slate-500 dark:text-slate-400" />
                    ) : (
                      <ChevronUp className="w-4 h-4 text-slate-500 dark:text-slate-400" />
                    )}
                    <span>예배 일정별 상세 기록</span>
                  </button>
                  <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
                    ·
                  </span>
                  <span className="text-slate-500 dark:text-slate-400 hidden sm:inline">
                    지나간 주차는 [접기]를 눌러 한 줄로 접어둘 수 있습니다
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={collapseRowsBeforeStartDate}
                    title="우측 추출 시작날짜보다 이전 주차들을 모두 한 줄로 접습니다"
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Minimize2 className="w-3 h-3" />
                    <span>시작일 이전 주차 접기</span>
                  </button>

                  {collapsedCount < entries.length ? (
                    <button
                      type="button"
                      onClick={() => setAllRowsCollapsed(true)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <ChevronUp className="w-3 h-3" />
                      <span>전체 주차 접기</span>
                    </button>
                  ) : null}

                  {collapsedCount > 0 ? (
                    <button
                      type="button"
                      onClick={() => setAllRowsCollapsed(false)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-100 hover:text-slate-900 dark:hover:text-white bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 rounded-md hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Maximize2 className="w-3 h-3" />
                      <span>전체 펼치기 ({collapsedCount})</span>
                    </button>
                  ) : null}

                  <button
                    type="button"
                    onClick={sortEntriesByDate}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <ArrowUpDown className="w-3 h-3" />
                    <span>날짜순 정렬</span>
                  </button>
                </div>
              </div>

              {!isMainListSectionCollapsed && (
                <>
                  {displayedEntries.length === 0 ? (
                    <div className="p-12 text-center">
                      <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
                        표시할 예배 기록 행이 없습니다.
                      </p>
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                        검색어나 필터를 초기화하거나 새 예배 일정을 추가해 주세요.
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setWorshipFilter('전체');
                          setSearchQuery('');
                        }}
                        className="mt-4 px-4 py-2 text-xs font-medium text-white dark:text-slate-900 bg-slate-900 dark:bg-slate-100 rounded-lg hover:bg-slate-800 dark:hover:bg-white transition-colors cursor-pointer"
                      >
                        필터 초기화
                      </button>
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-200 dark:divide-slate-800">
                      {displayedEntries.map((entry) => {
                        const originalIndex = entries.findIndex(
                          (e) => e.id === entry.id
                        );
                        const formattedLine = formatTelegramLine(entry);
                        const filled = isEntryFilled(entry);
                        const isCalendarOpen = openCalendarRowId === entry.id;

                        const entryNum =
                          entry.year * 10000 + entry.month * 100 + entry.day;
                        const startNum =
                          extractStartDate.year * 10000 +
                          extractStartDate.month * 100 +
                          extractStartDate.day;
                        const endNum =
                          extractEndDate.year * 10000 +
                          extractEndDate.month * 100 +
                          extractEndDate.day;
                        const inExtractRange =
                          entryNum >= startNum && entryNum <= endNum;

                        // COLLAPSED VIEW (Compact 1-Line Summary Bar for Past Weeks)
                        if (entry.collapsed) {
                          return (
                            <div
                              key={entry.id}
                              className="px-4 py-2.5 bg-slate-100/70 dark:bg-slate-800/40 hover:bg-slate-100 dark:hover:bg-slate-800/70 transition-colors flex items-center justify-between gap-3"
                            >
                              <div
                                onClick={() => toggleRowCollapse(entry.id)}
                                className="flex items-center gap-2.5 min-w-0 flex-1 cursor-pointer"
                              >
                                <span className="font-mono-tabular text-xs font-bold text-slate-500 dark:text-slate-400 shrink-0">
                                  {originalIndex + 1}.
                                </span>
                                <span
                                  className={`px-2 py-0.5 text-[11px] font-semibold rounded-md shrink-0 font-mono-tabular ${
                                    entry.worshipType === '주일'
                                      ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900'
                                      : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200'
                                  }`}
                                >
                                  {String(entry.month).padStart(2, '0')}월{' '}
                                  {String(entry.day).padStart(2, '0')}일 (
                                  {entry.worshipType})
                                </span>
                                <span
                                  className="text-xs text-slate-600 dark:text-slate-300 font-mono-tabular truncate"
                                  title={formattedLine}
                                >
                                  {formattedLine}
                                </span>
                              </div>

                              <div className="flex items-center gap-2 shrink-0">
                                <span className="text-[11px] text-slate-400 dark:text-slate-500">
                                  {inExtractRange ? '추출포함' : '기간외'} ·{' '}
                                  {filled ? '작성됨' : '미작성'}
                                </span>
                                <button
                                  type="button"
                                  onClick={() => toggleRowCollapse(entry.id)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 rounded-md transition-colors cursor-pointer whitespace-nowrap"
                                >
                                  <ChevronDown className="w-3.5 h-3.5" />
                                  <span>펼치기</span>
                                </button>
                              </div>
                            </div>
                          );
                        }

                        // EXPANDED VIEW
                        return (
                          <div
                            key={entry.id}
                            className={`p-4 transition-colors ${
                              filled
                                ? 'bg-white dark:bg-slate-900 hover:bg-slate-50/60 dark:hover:bg-slate-800/40'
                                : 'bg-slate-50/30 dark:bg-slate-900/60 hover:bg-slate-50/80 dark:hover:bg-slate-800/40'
                            }`}
                          >
                            {/* Top Mini Header of Row: Row Number, Extraction Range Status, and Collapse Button */}
                            <div className="mb-2.5 flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2 text-xs font-mono-tabular">
                                <span className="font-bold text-slate-800 dark:text-slate-100">
                                  #{originalIndex + 1}주차 기록
                                </span>
                                <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">
                                  ·
                                </span>
                                <span
                                  className={
                                    inExtractRange
                                      ? 'text-slate-600 dark:text-slate-300 font-medium'
                                      : 'text-slate-400 dark:text-slate-500'
                                  }
                                >
                                  {inExtractRange
                                    ? '현재 추출 기간에 포함됨'
                                    : '추출 기간 외'}
                                </span>
                              </div>

                              <button
                                type="button"
                                onClick={() => toggleRowCollapse(entry.id)}
                                title="이 주차를 삭제하지 않고 한 줄로 접어둡니다"
                                className="inline-flex items-center gap-1 px-2 py-1 text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md transition-colors cursor-pointer"
                              >
                                <ChevronUp className="w-3.5 h-3.5" />
                                <span>이 주차 접기</span>
                              </button>
                            </div>

                            {/* Row 1: 날짜 및 예배 구분 (3 cols) -> 1. 설교장소 (3 cols) -> 2. 설교주제 (6 cols) */}
                            <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-start">
                              {/* 날짜 및 예배 구분 */}
                              <div className="md:col-span-3 relative">
                                <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
                                  날짜 및 예배 구분
                                </label>
                                <div className="flex items-center gap-1.5">
                                  {/* One-Click Calendar Trigger Button */}
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setOpenCalendarRowId((prev) =>
                                        prev === entry.id ? null : entry.id
                                      )
                                    }
                                    aria-expanded={isCalendarOpen}
                                    aria-label="달력에서 날짜 선택"
                                    className={`inline-flex items-center gap-1.5 bg-white dark:bg-slate-800 border rounded-lg px-2.5 py-1.5 font-mono-tabular text-xs font-semibold text-slate-900 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                                      isCalendarOpen
                                        ? 'border-slate-900 dark:border-slate-300 ring-2 ring-slate-900/15 dark:ring-slate-300/20'
                                        : 'border-slate-200 dark:border-slate-700'
                                    }`}
                                  >
                                    <Calendar className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" />
                                    <span>
                                      {String(entry.month).padStart(2, '0')}월{' '}
                                      {String(entry.day).padStart(2, '0')}일
                                    </span>
                                  </button>

                                  {/* Calendar Popover for One-Click Date Selection */}
                                  {isCalendarOpen && (
                                    <DateCalendarPopover
                                      year={entry.year}
                                      month={entry.month}
                                      day={entry.day}
                                      onSelectDate={(y, m, d) =>
                                        handleSelectDateFromCalendar(
                                          entry.id,
                                          y,
                                          m,
                                          d
                                        )
                                      }
                                      onClose={() => setOpenCalendarRowId(null)}
                                    />
                                  )}

                                  {/* Worship Type Dropdown: (주일) or (삼일) */}
                                  <div className="relative flex-1 min-w-[78px]">
                                    <select
                                      aria-label="예배 종류 선택 (주일 또는 삼일)"
                                      value={entry.worshipType}
                                      onChange={(e) =>
                                        updateEntry(
                                          entry.id,
                                          'worshipType',
                                          e.target.value as WorshipType
                                        )
                                      }
                                      className={`w-full appearance-none pl-2.5 pr-7 py-1.5 text-xs font-semibold border rounded-lg focus:outline-none focus:ring-2 focus:ring-slate-900/15 dark:focus:ring-slate-400/20 cursor-pointer ${
                                        entry.worshipType === '주일'
                                          ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 border-slate-900 dark:border-slate-100'
                                          : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-600'
                                      }`}
                                    >
                                      {WORSHIP_TYPE_OPTIONS.map((type) => (
                                        <option
                                          key={type}
                                          value={type}
                                          className={
                                            type === '삼일'
                                              ? 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200'
                                              : 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100'
                                          }
                                        >
                                          ({type})
                                        </option>
                                      ))}
                                    </select>
                                    <ChevronDown
                                      className={`w-3.5 h-3.5 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none ${
                                        entry.worshipType === '주일'
                                          ? 'text-slate-300 dark:text-slate-600'
                                          : 'text-slate-600 dark:text-slate-300'
                                      }`}
                                    />
                                  </div>
                                </div>
                              </div>

                              {/* 1. 설교장소 Dropdown + Custom Input */}
                              <div className="md:col-span-3">
                                <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
                                  1. 설교장소{' '}
                                  <span className="text-slate-400 dark:text-slate-500">[장소]</span>
                                </label>
                                <div className="space-y-1.5">
                                  <div className="relative">
                                    <select
                                      aria-label="설교장소 선택"
                                      value={entry.locationPreset}
                                      onChange={(e) => {
                                        const nextLoc = e.target
                                          .value as LocationPreset;
                                        updateEntry(
                                          entry.id,
                                          'locationPreset',
                                          nextLoc
                                        );
                                        if (nextLoc === '기타') {
                                          updateEntry(
                                            entry.id,
                                            'locationCustom',
                                            ''
                                          );
                                        }
                                      }}
                                      className="w-full appearance-none pl-3 pr-8 py-1.5 text-xs font-medium bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-slate-900/15 dark:focus:ring-slate-400/20 focus:border-slate-400 dark:focus:border-slate-500 cursor-pointer"
                                    >
                                      {LOCATION_OPTIONS.map((loc) => (
                                        <option
                                          key={loc}
                                          value={loc}
                                          className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                                        >
                                          [{loc}]
                                        </option>
                                      ))}
                                    </select>
                                    <ChevronDown className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                                  </div>

                                  {entry.locationPreset === '기타' && (
                                    <input
                                      type="text"
                                      value={entry.locationCustom}
                                      onChange={(e) =>
                                        updateEntry(
                                          entry.id,
                                          'locationCustom',
                                          e.target.value
                                        )
                                      }
                                      placeholder="입력해주세요 (예: 빠스따사)"
                                      className={`w-full px-2.5 py-1.5 text-xs border rounded-lg text-slate-900 dark:text-slate-100 transition-colors focus:outline-none focus:ring-2 ${
                                        entry.locationCustom.trim()
                                          ? 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:ring-slate-900/15 dark:focus:ring-slate-400/20 focus:border-slate-400 dark:focus:border-slate-500'
                                          : 'bg-rose-50 dark:bg-rose-950/40 border-rose-300 dark:border-rose-500/50 placeholder:text-rose-400 dark:placeholder:text-rose-300/70 focus:bg-white dark:focus:bg-slate-800 focus:ring-rose-500/20 focus:border-rose-400'
                                      }`}
                                    />
                                  )}
                                </div>
                              </div>

                              {/* 2. 설교주제 Input */}
                              <div className="md:col-span-6">
                                <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
                                  2. 설교주제
                                </label>
                                <input
                                  type="text"
                                  value={entry.topic}
                                  onChange={(e) =>
                                    updateEntry(
                                      entry.id,
                                      'topic',
                                      e.target.value
                                    )
                                  }
                                  placeholder="입력해주세요 (예: 중등 25과 신천지 예수교 증거장막성전)"
                                  className={`w-full px-3 py-1.5 text-xs border rounded-lg text-slate-900 dark:text-slate-100 transition-colors focus:outline-none focus:ring-2 ${
                                    entry.topic.trim()
                                      ? 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:ring-slate-900/15 dark:focus:ring-slate-400/20 focus:border-slate-400 dark:focus:border-slate-500'
                                      : 'bg-rose-50 dark:bg-rose-950/40 border-rose-300 dark:border-rose-500/50 placeholder:text-rose-400 dark:placeholder:text-rose-300/70 focus:bg-white dark:focus:bg-slate-800 focus:ring-rose-500/20 focus:border-rose-400'
                                  }`}
                                />
                              </div>
                            </div>

                            {/* Row 2: 3. 설교자 (3 cols) -> 4. 묵도성구 (3 cols) -> 5. 특이사항 (4 cols) -> 행 액션 (2 cols) */}
                            <div className="mt-3 grid grid-cols-1 md:grid-cols-12 gap-3 items-start">
                              {/* 3. 설교자 Dropdown + Custom Input */}
                              <div className="md:col-span-3">
                                <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
                                  3. 설교자{' '}
                                  <span className="text-slate-400 dark:text-slate-500">
                                    &#123;설교자&#125;
                                  </span>
                                </label>
                                <div className="space-y-1.5">
                                  <div className="relative">
                                    <select
                                      aria-label="설교자 선택"
                                      value={entry.preacherPreset}
                                      onChange={(e) => {
                                        const nextPreacher = e.target
                                          .value as PreacherPreset;
                                        updateEntry(
                                          entry.id,
                                          'preacherPreset',
                                          nextPreacher
                                        );
                                        if (nextPreacher === '기타') {
                                          updateEntry(
                                            entry.id,
                                            'preacherCustom',
                                            ''
                                          );
                                        }
                                      }}
                                      className="w-full appearance-none pl-3 pr-8 py-1.5 text-xs font-medium bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-slate-900/15 dark:focus:ring-slate-400/20 focus:border-slate-400 dark:focus:border-slate-500 cursor-pointer"
                                    >
                                      {PREACHER_OPTIONS.map((preacher) => (
                                        <option
                                          key={preacher}
                                          value={preacher}
                                          className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                                        >
                                          &#123;{preacher}&#125;
                                        </option>
                                      ))}
                                    </select>
                                    <ChevronDown className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                                  </div>

                                  {entry.preacherPreset === '기타' && (
                                    <input
                                      type="text"
                                      value={entry.preacherCustom}
                                      onChange={(e) =>
                                        updateEntry(
                                          entry.id,
                                          'preacherCustom',
                                          e.target.value
                                        )
                                      }
                                      placeholder="입력해주세요"
                                      className={`w-full px-2.5 py-1.5 text-xs border rounded-lg text-slate-900 dark:text-slate-100 transition-colors focus:outline-none focus:ring-2 ${
                                        entry.preacherCustom.trim()
                                          ? 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:ring-slate-900/15 dark:focus:ring-slate-400/20 focus:border-slate-400 dark:focus:border-slate-500'
                                          : 'bg-rose-50 dark:bg-rose-950/40 border-rose-300 dark:border-rose-500/50 placeholder:text-rose-400 dark:placeholder:text-rose-300/70 focus:bg-white dark:focus:bg-slate-800 focus:ring-rose-500/20 focus:border-rose-400'
                                      }`}
                                    />
                                  )}
                                </div>
                              </div>

                              {/* 4. 묵도성구 Input */}
                              <div className="md:col-span-3">
                                <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
                                  4. 묵도성구{' '}
                                  <span className="text-slate-400 dark:text-slate-500">
                                    /묵도:성구
                                  </span>
                                </label>
                                <input
                                  type="text"
                                  value={entry.scripture}
                                  onChange={(e) =>
                                    updateEntry(
                                      entry.id,
                                      'scripture',
                                      e.target.value
                                    )
                                  }
                                  placeholder="입력해주세요 (예: 마13:24-27)"
                                  className={`w-full px-3 py-1.5 text-xs border rounded-lg text-slate-900 dark:text-slate-100 transition-colors focus:outline-none focus:ring-2 ${
                                    entry.scripture.trim()
                                      ? 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:ring-slate-900/15 dark:focus:ring-slate-400/20 focus:border-slate-400 dark:focus:border-slate-500'
                                      : 'bg-rose-50 dark:bg-rose-950/40 border-rose-300 dark:border-rose-500/50 placeholder:text-rose-400 dark:placeholder:text-rose-300/70 focus:bg-white dark:focus:bg-slate-800 focus:ring-rose-500/20 focus:border-rose-400'
                                  }`}
                                />
                              </div>

                              {/* 5. 특이사항 Input (Optional - Soft Yellow Tint) */}
                              <div className="md:col-span-4">
                                <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1">
                                  5. 특이사항{' '}
                                  <span className="text-slate-400 dark:text-slate-500">
                                    [특이사항 : 내용] (미입력 시 생략)
                                  </span>
                                </label>
                                <input
                                  type="text"
                                  value={entry.note || ''}
                                  onChange={(e) =>
                                    updateEntry(
                                      entry.id,
                                      'note',
                                      e.target.value
                                    )
                                  }
                                  placeholder="입력해주세요 (선택사항)"
                                  className="w-full px-3 py-1.5 text-xs bg-amber-50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-500/40 rounded-lg text-slate-900 dark:text-amber-50 placeholder:text-amber-700/50 dark:placeholder:text-amber-300/60 focus:bg-amber-50/70 dark:focus:bg-amber-950/55 focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-400 transition-colors"
                                />
                              </div>

                              {/* Row Action Buttons */}
                              <div className="md:col-span-2 flex items-center justify-end gap-1.5 md:pt-5">
                                <button
                                  type="button"
                                  onClick={() =>
                                    duplicateDateRow(originalIndex)
                                  }
                                  title="같은 날짜에 다른 장소 예배 추가"
                                  className="inline-flex items-center gap-1 px-2 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                                >
                                  <Plus className="w-3.5 h-3.5" />
                                  <span>추가</span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() =>
                                    handleCopySingleRow(entry, originalIndex)
                                  }
                                  title="이 줄만 복사"
                                  className="inline-flex items-center gap-1 px-2 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                                >
                                  {copiedRowId === entry.id ? (
                                    <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                                  ) : (
                                    <Copy className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
                                  )}
                                  <span>복사</span>
                                </button>

                                <button
                                  type="button"
                                  onClick={() => removeRow(entry.id)}
                                  title="이 행 삭제"
                                  aria-label="행 삭제"
                                  className="p-1.5 text-slate-400 dark:text-slate-500 hover:text-red-600 dark:hover:text-rose-400 hover:bg-red-50 dark:hover:bg-rose-950/50 rounded-lg transition-colors shrink-0 cursor-pointer"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </div>

                            {/* Live Inline Formatted Preview Line */}
                            <div className="mt-2.5 pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400 font-mono-tabular">
                              <span
                                className="truncate"
                                title={`${originalIndex + 1}. ${formattedLine}`}
                              >
                                {originalIndex + 1}. {formattedLine}
                              </span>
                              <span className="shrink-0 text-[11px] text-slate-400 dark:text-slate-500">
                                {filled ? '작성됨' : '미작성'}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Bottom Add Row Footer with Starting Date Calendar Picker & Auto-Next Worship Day */}
                  <div className="p-3.5 bg-slate-50 dark:bg-slate-800/50 border-t border-slate-200 dark:border-slate-800 rounded-b-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      <span>
                        달력에서 시작 날짜를 한 번 선택하면, 이후{' '}
                        <strong className="font-semibold text-slate-700 dark:text-slate-200">
                          + 하단에 예배 행 추가
                        </strong>
                        를 누를 때마다 다음 예배일(삼일·주일)로 자동 넘어갑니다.
                      </span>
                    </div>

                    <div className="flex items-center gap-2 shrink-0 self-end sm:self-auto">
                      {/* Bottom Date Picker Trigger */}
                      <div className="relative">
                        <button
                          type="button"
                          onClick={() =>
                            setOpenCalendarRowId((prev) =>
                              prev === 'bottom-next-date'
                                ? null
                                : 'bottom-next-date'
                            )
                          }
                          aria-expanded={
                            openCalendarRowId === 'bottom-next-date'
                          }
                          title="추가할 시작 날짜(삼일 또는 주일)를 달력에서 선택하세요"
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold font-mono-tabular bg-white dark:bg-slate-900 border rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap ${
                            openCalendarRowId === 'bottom-next-date'
                              ? 'border-slate-900 dark:border-slate-300 ring-2 ring-slate-900/15 dark:ring-slate-300/20 text-slate-900 dark:text-white'
                              : 'border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200'
                          }`}
                        >
                          <Calendar className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" />
                          <span>
                            추가할 날짜:{' '}
                            {String(nextBottomDate.month).padStart(2, '0')}월{' '}
                            {String(nextBottomDate.day).padStart(2, '0')}일 (
                            {nextBottomDate.worshipType})
                          </span>
                          <ChevronDown className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 shrink-0" />
                        </button>

                        {openCalendarRowId === 'bottom-next-date' && (
                          <DateCalendarPopover
                            year={nextBottomDate.year}
                            month={nextBottomDate.month}
                            day={nextBottomDate.day}
                            align="right"
                            vertical="top"
                            onSelectDate={(y, m, d) => {
                              const dow = new Date(y, m - 1, d).getDay();
                              const wType: WorshipType =
                                dow === 0
                                  ? '주일'
                                  : dow === 3
                                    ? '삼일'
                                    : nextBottomDate.worshipType;
                              setNextBottomDate({
                                year: y,
                                month: m,
                                day: d,
                                worshipType: wType,
                              });
                              showToast(
                                `하단 추가 시작 날짜가 ${String(m).padStart(2, '0')}월 ${String(d).padStart(2, '0')}일(${wType})로 설정되었습니다.`
                              );
                            }}
                            onClose={() => setOpenCalendarRowId(null)}
                          />
                        )}
                      </div>

                      {/* Add Row Button */}
                      <button
                        type="button"
                        onClick={addCustomRowAtBottom}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white dark:text-slate-900 bg-slate-900 dark:bg-slate-100 border border-slate-900 dark:border-slate-100 rounded-lg hover:bg-slate-800 dark:hover:bg-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>하단에 예배 행 추가</span>
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>

          {/* RIGHT COLUMN: Sticky Telegram Extraction Panel (4 cols on xl) */}
          <aside
            id="telegram-preview"
            className="xl:col-span-4 xl:sticky xl:top-20 space-y-4"
          >
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
              <div className="flex items-center justify-between gap-2 pb-3.5 border-b border-slate-200 dark:border-slate-800">
                <div>
                  <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                    텔레그램 추출 텍스트
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    선택한 시작날짜~끝날짜 사이의 예배만 추출됩니다.
                  </p>
                </div>
                <span className="font-mono-tabular text-xs font-semibold text-slate-600 dark:text-slate-300">
                  {extractedEntries.length}줄 추출됨
                </span>
              </div>

              {/* Date Range Selector for Telegram Extraction */}
              <div className="py-3.5 border-b border-slate-100 dark:border-slate-800 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                    추출 기간 선택 (시작날짜 ~ 끝날짜)
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      if (entries.length > 0) {
                        const sorted = [...entries].sort((a, b) => {
                          if (a.year !== b.year) return a.year - b.year;
                          if (a.month !== b.month) return a.month - b.month;
                          return a.day - b.day;
                        });
                        const first = sorted[0];
                        const last = sorted[sorted.length - 1];
                        setExtractStartDate({
                          year: first.year,
                          month: first.month,
                          day: first.day,
                        });
                        setExtractEndDate({
                          year: last.year,
                          month: last.month,
                          day: last.day,
                        });
                        showToast('전체 예배 일정 기간으로 설정했습니다.');
                      } else {
                        const lastDay = new Date(
                          selectedYear,
                          selectedMonth,
                          0
                        ).getDate();
                        setExtractStartDate({
                          year: selectedYear,
                          month: selectedMonth,
                          day: 1,
                        });
                        setExtractEndDate({
                          year: selectedYear,
                          month: selectedMonth,
                          day: lastDay,
                        });
                        showToast(
                          `${selectedMonth}월 전체 기간(01일~${lastDay}일)으로 설정했습니다.`
                        );
                      }
                    }}
                    className="text-[11px] font-medium text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white underline underline-offset-2 cursor-pointer"
                  >
                    전체 일정 선택
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2 items-center">
                  {/* Start Date Picker Dropdown */}
                  <div className="relative">
                    <span className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                      시작날짜
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setOpenCalendarRowId((prev) =>
                          prev === 'extract-start' ? null : 'extract-start'
                        )
                      }
                      aria-expanded={openCalendarRowId === 'extract-start'}
                      className={`w-full flex items-center justify-between gap-1.5 bg-slate-50 dark:bg-slate-800 border rounded-lg px-2.5 py-1.5 font-mono-tabular text-xs font-semibold text-slate-900 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer ${
                        openCalendarRowId === 'extract-start'
                          ? 'border-slate-900 dark:border-slate-300 ring-2 ring-slate-900/15 dark:ring-slate-300/20 bg-white dark:bg-slate-800'
                          : 'border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      <span className="inline-flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" />
                        <span>
                          {String(extractStartDate.month).padStart(2, '0')}월{' '}
                          {String(extractStartDate.day).padStart(2, '0')}일
                        </span>
                      </span>
                      <ChevronDown className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 shrink-0" />
                    </button>

                    {openCalendarRowId === 'extract-start' && (
                      <DateCalendarPopover
                        year={extractStartDate.year}
                        month={extractStartDate.month}
                        day={extractStartDate.day}
                        align="left"
                        onSelectDate={(y, m, d) => {
                          setExtractStartDate({ year: y, month: m, day: d });
                          const newStartNum = y * 10000 + m * 100 + d;
                          const currEndNum =
                            extractEndDate.year * 10000 +
                            extractEndDate.month * 100 +
                            extractEndDate.day;
                          if (newStartNum > currEndNum) {
                            setExtractEndDate({ year: y, month: m, day: d });
                          }
                          showToast(
                            `추출 시작날짜가 ${String(m).padStart(2, '0')}월 ${String(d).padStart(2, '0')}일로 변경되었습니다.`
                          );
                        }}
                        onClose={() => setOpenCalendarRowId(null)}
                      />
                    )}
                  </div>

                  {/* End Date Picker Dropdown */}
                  <div className="relative">
                    <span className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                      끝날짜
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setOpenCalendarRowId((prev) =>
                          prev === 'extract-end' ? null : 'extract-end'
                        )
                      }
                      aria-expanded={openCalendarRowId === 'extract-end'}
                      className={`w-full flex items-center justify-between gap-1.5 bg-slate-50 dark:bg-slate-800 border rounded-lg px-2.5 py-1.5 font-mono-tabular text-xs font-semibold text-slate-900 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer ${
                        openCalendarRowId === 'extract-end'
                          ? 'border-slate-900 dark:border-slate-300 ring-2 ring-slate-900/15 dark:ring-slate-300/20 bg-white dark:bg-slate-800'
                          : 'border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      <span className="inline-flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" />
                        <span>
                          {String(extractEndDate.month).padStart(2, '0')}월{' '}
                          {String(extractEndDate.day).padStart(2, '0')}일
                        </span>
                      </span>
                      <ChevronDown className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 shrink-0" />
                    </button>

                    {openCalendarRowId === 'extract-end' && (
                      <DateCalendarPopover
                        year={extractEndDate.year}
                        month={extractEndDate.month}
                        day={extractEndDate.day}
                        align="right"
                        onSelectDate={(y, m, d) => {
                          setExtractEndDate({ year: y, month: m, day: d });
                          const newEndNum = y * 10000 + m * 100 + d;
                          const currStartNum =
                            extractStartDate.year * 10000 +
                            extractStartDate.month * 100 +
                            extractStartDate.day;
                          if (newEndNum < currStartNum) {
                            setExtractStartDate({ year: y, month: m, day: d });
                          }
                          showToast(
                            `추출 끝날짜가 ${String(m).padStart(2, '0')}월 ${String(d).padStart(2, '0')}일로 변경되었습니다.`
                          );
                        }}
                        onClose={() => setOpenCalendarRowId(null)}
                      />
                    )}
                  </div>
                </div>
              </div>

              {/* Extraction Controls */}
              <div className="py-3 border-b border-slate-100 dark:border-slate-800 space-y-2.5">
                <label className="flex items-center justify-between gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer select-none">
                  <span>작성된 예배 행만 추출 (빈 행 제외)</span>
                  <input
                    type="checkbox"
                    checked={onlyFilledRows}
                    onChange={(e) => setOnlyFilledRows(e.target.checked)}
                    className="rounded border-slate-300 dark:border-slate-600 text-slate-900 dark:accent-slate-200 focus:ring-slate-900 cursor-pointer"
                  />
                </label>

                <label className="flex items-center justify-between gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer select-none">
                  <span>항목 사이 한 줄 띄우기 (예시 양식)</span>
                  <input
                    type="checkbox"
                    checked={doubleLineBreak}
                    onChange={(e) => setDoubleLineBreak(e.target.checked)}
                    className="rounded border-slate-300 dark:border-slate-600 text-slate-900 dark:accent-slate-200 focus:ring-slate-900 cursor-pointer"
                  />
                </label>
              </div>

              {/* Extracted Textarea Box */}
              <div className="mt-3.5">
                <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400 mb-1.5">
                  <span>
                    {String(extractStartDate.month).padStart(2, '0')}월{' '}
                    {String(extractStartDate.day).padStart(2, '0')}일 ~{' '}
                    {String(extractEndDate.month).padStart(2, '0')}월{' '}
                    {String(extractEndDate.day).padStart(2, '0')}일 추출 결과
                  </span>
                  <span className="text-[11px] text-slate-400 dark:text-slate-500">
                    전송 대상: General 방
                  </span>
                </div>
                <textarea
                  readOnly
                  aria-label="텔레그램 추출 결과 텍스트"
                  value={
                    telegramOutputText ||
                    '선택하신 기간(시작날짜 ~ 끝날짜) 내에 해당하는 예배 기록이 없습니다.\n추출 기간을 조정하거나 좌측에서 예배 기록을 입력해 주세요.'
                  }
                  rows={12}
                  onClick={(e) => e.currentTarget.select()}
                  className="w-full p-3.5 text-xs leading-relaxed font-mono-tabular bg-slate-900 dark:bg-slate-950 text-slate-100 rounded-lg border border-slate-800 dark:border-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-700 dark:focus:ring-slate-600 resize-y"
                />
              </div>

              {/* Direct Send & Copy Action Buttons */}
              <div className="mt-4 space-y-2">
                <button
                  type="button"
                  disabled={sendingTarget === 'schedule' || !telegramOutputText.trim()}
                  onClick={() =>
                    void handleSendToTelegram('schedule', telegramOutputText)
                  }
                  className="w-full flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-semibold text-white bg-sky-600 hover:bg-sky-700 dark:bg-sky-500 dark:hover:bg-sky-400 disabled:opacity-50 disabled:cursor-not-allowed rounded-lg transition-colors cursor-pointer"
                >
                  {sendingTarget === 'schedule' ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>General 방으로 전송 중...</span>
                    </>
                  ) : (
                    <>
                      <Send className="w-4 h-4" />
                      <span>텔레그램 General 방으로 바로 보내기</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleCopyAll}
                  className="w-full flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-semibold text-white dark:text-slate-900 bg-slate-900 dark:bg-slate-100 hover:bg-slate-800 dark:hover:bg-white rounded-lg transition-colors cursor-pointer"
                >
                  {copiedAll ? (
                    <>
                      <Check className="w-4 h-4 text-emerald-400 dark:text-emerald-600" />
                      <span>클립보드에 복사되었습니다! (텔레그램에 붙여넣기)</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4" />
                      <span>텔레그램 텍스트 전체 복사하기</span>
                    </>
                  )}
                </button>
              </div>

              {/* Collapsible Reverse Import Section (Collapsed by Default) */}
              <div className="mt-4 pt-4 border-t border-slate-200 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => {
                    setIsReverseImportOpen((prev) => !prev);
                    setReverseImportError(null);
                  }}
                  aria-expanded={isReverseImportOpen}
                  className="w-full flex items-center justify-between gap-2 text-left text-xs font-semibold text-slate-700 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
                >
                  <span className="inline-flex items-center gap-1.5">
                    <ClipboardPaste className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" />
                    <span>텔레그램 일정 역불러오기 (복붙 시 자동 기록)</span>
                  </span>
                  {isReverseImportOpen ? (
                    <ChevronUp className="w-4 h-4 text-slate-400 dark:text-slate-500 shrink-0" />
                  ) : (
                    <ChevronDown className="w-4 h-4 text-slate-400 dark:text-slate-500 shrink-0" />
                  )}
                </button>

                {isReverseImportOpen && (
                  <div className="mt-3 space-y-2.5">
                    {/* Mode Selector: Merge vs Replace */}
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap">
                        반영 방식
                      </span>
                      <div
                        role="group"
                        aria-label="역불러오기 반영 방식 선택"
                        className="inline-flex items-center gap-1 p-0.5 bg-slate-100 dark:bg-slate-800 rounded-lg"
                      >
                        <button
                          type="button"
                          onClick={() => setReverseImportMode('merge')}
                          className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                            reverseImportMode === 'merge'
                              ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                          }`}
                        >
                          기존에 추가·덮어쓰기
                        </button>
                        <button
                          type="button"
                          onClick={() => setReverseImportMode('replace')}
                          className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                            reverseImportMode === 'replace'
                              ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-xs'
                              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                          }`}
                        >
                          전체 교체
                        </button>
                      </div>
                    </div>

                    <textarea
                      aria-label="텔레그램 완성 일정 붙여넣기 칸"
                      value={reverseImportText}
                      onChange={(e) => {
                        setReverseImportText(e.target.value);
                        if (reverseImportError) setReverseImportError(null);
                      }}
                      onPaste={handleReverseImportPaste}
                      rows={5}
                      placeholder={
                        '완성된 텔레그램 예배 일정을 여기에 붙여넣기(Ctrl+V) 하세요.\n붙여넣는 즉시 중앙 기록표에 자동으로 채워지고 닫힙니다.'
                      }
                      className="w-full p-3 text-xs leading-relaxed font-mono-tabular bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:bg-white dark:focus:bg-slate-950 focus:outline-none focus:ring-2 focus:ring-slate-900/15 dark:focus:ring-slate-400/20 focus:border-slate-500 resize-y"
                    />

                    {reverseImportError && (
                      <p className="text-[11px] text-rose-600 dark:text-rose-400 font-medium">
                        {reverseImportError}
                      </p>
                    )}

                    <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                      <span>붙여넣기 시 자동 적용 · 추출 기간도 자동 맞춤</span>
                      {reverseImportText.trim().length > 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            applyReverseTelegramImport(reverseImportText)
                          }
                          className="px-2.5 py-1 text-[11px] font-semibold text-white dark:text-slate-900 bg-slate-900 dark:bg-slate-100 hover:bg-slate-800 dark:hover:bg-white rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          직접 입력 내용 반영
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Format Specification Reference Card */}
            <div
              id="format-guide"
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3"
            >
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-900 dark:text-white">
                <FileText className="w-4 h-4 text-slate-500 dark:text-slate-400" />
                <span>텔레그램 추출 양식 규칙</span>
              </div>

              <div className="p-3 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg font-mono-tabular text-xs text-slate-800 dark:text-slate-200 break-all">
                ✅예배 일정
                <br />
                1. [장소] 날짜(삼일/주일) 설교주제 &#123;설교자&#125;/묵도:성구 [특이사항 : 내용]
              </div>

              <dl className="space-y-2 text-xs text-slate-600 dark:text-slate-400">
                <div className="flex justify-between gap-2">
                  <dt className="font-medium text-slate-700 dark:text-slate-200 shrink-0">1. 설교장소</dt>
                  <dd className="text-right">
                    키토본부(기본) · 빌록시 · 푸힐리 · 오따발로 · 기타(직접입력)
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="font-medium text-slate-700 dark:text-slate-200 shrink-0">2. 설교주제</dt>
                  <dd className="text-right">직접 입력 (미입력 시 분홍색 표시)</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="font-medium text-slate-700 dark:text-slate-200 shrink-0">3. 설교자</dt>
                  <dd className="text-right">
                    김요안 · 지파장님영상 · 총회장님영상 · 특별영상 · 기타(직접입력)
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="font-medium text-slate-700 dark:text-slate-200 shrink-0">4. 묵도성구</dt>
                  <dd className="text-right">기록한 성경구절 그대로 반영</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="font-medium text-slate-700 dark:text-slate-200 shrink-0">5. 특이사항</dt>
                  <dd className="text-right">
                    연한 노란색 칸 · 입력 시에만 [특이사항 : 내용] 추가
                  </dd>
                </div>
              </dl>
            </div>
          </aside>
        </div>
          </>
        )}
      </main>

      {/* Quiet Footer */}
      <footer className="mt-12 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 py-4 px-6">
        <div className="max-w-[1440px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
          <span>예배계획 매니저</span>
          <span>작성 내용은 현재 브라우저에 자동 저장됩니다</span>
        </div>
      </footer>

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-5 right-5 z-50 flex items-center gap-2 px-4 py-2.5 text-xs font-medium rounded-lg shadow-lg max-w-md ${
            toast.type === 'error'
              ? 'text-white bg-rose-600 dark:bg-rose-700 border border-rose-500/40'
              : 'text-white dark:text-slate-900 bg-slate-900 dark:bg-slate-100 dark:border dark:border-slate-300'
          }`}
        >
          {toast.type === 'error' ? (
            <AlertCircle className="w-4 h-4 text-rose-100 shrink-0" />
          ) : (
            <Check className="w-3.5 h-3.5 text-emerald-400 dark:text-emerald-600 shrink-0" />
          )}
          <span>{toast.text}</span>
        </div>
      )}
    </div>
  );
}
