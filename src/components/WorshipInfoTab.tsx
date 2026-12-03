import React, { useState, useEffect, useMemo } from 'react';
import {
  Copy,
  Check,
  RotateCcw,
  Sparkles,
  Send,
  FileText,
  Loader2,
  Calendar,
  Download,
  ChevronDown,
} from 'lucide-react';
import type { WorshipEntry, WorshipType } from '../App';

export interface WorshipInfoForm {
  churchHeader: string;
  worshipType: WorshipType;
  dateText: string;
  location: string;
  moderator: string;
  scripture: string;
  gloryHymn: string;
  prayer: string;
  worshipPraise: string;
  preacher: string;
  topicAndPassage: string;
  thanksgivingHymn: string;
  preAnnouncementEvent: string;
  announcements: string;
}

const SERVICE_INFO_STORAGE_KEY = 'worship_service_info_v1';

const PREACHER_QUICK_PRESETS = [
  '유재욱 베드로 지파장',
  '이만희 총회장',
  '김요안 전도사',
];

function createDefaultForm(): WorshipInfoForm {
  const now = new Date();
  return {
    churchHeader: '콜롬비아교회(에콰도르 키토지역)',
    worshipType: '삼일',
    dateText: `${now.getFullYear()}.${now.getMonth() + 1}.${now.getDate()}`,
    location: '에콰도르키토센터, 온라인 병행',
    moderator: '김요안 전도사',
    scripture: '',
    gloryHymn: '',
    prayer: '',
    worshipPraise: '없음',
    preacher: '',
    topicAndPassage: '',
    thanksgivingHymn: '',
    preAnnouncementEvent: '없음',
    announcements: '',
  };
}

function createSampleForm(): WorshipInfoForm {
  return {
    churchHeader: '콜롬비아교회(에콰도르 키토지역)',
    worshipType: '삼일',
    dateText: '2026.12.2',
    location: '에콰도르키토센터, 온라인 병행',
    moderator: '김요안 전도사',
    scripture: '요일4:1',
    gloryHymn: '주 예수 이름 높이어',
    prayer: '에르난비니씨오참바낄리스말 센터강',
    worshipPraise: '없음',
    preacher: '유재욱 베드로 지파장',
    topicAndPassage: '참된 계시와 신앙의 기준',
    thanksgivingHymn: '영광스러운 아침',
    preAnnouncementEvent: '없음',
    announcements: '(지역 교육부) 인맞음시험',
  };
}

export function formatWorshipInfoMessage(form: WorshipInfoForm): string {
  const headerPrefix = form.churchHeader.trim() || '콜롬비아교회(에콰도르 키토지역)';
  const headerLine = `🔹 ${headerPrefix} ${form.worshipType}예배정보`;

  const lines = [
    `-예배날짜: ${form.dateText.trim()}`,
    `-예배장소: ${form.location.trim()}`,
    `-사회자: ${form.moderator.trim()}`,
    `-묵도성구: ${form.scripture.trim()}`,
    `-영광찬송: ${form.gloryHymn.trim()}`,
    `-대표기도: ${form.prayer.trim()}`,
    `-경배찬양: ${form.worshipPraise.trim() || '없음'}`,
    `-설교자: ${form.preacher.trim()}`,
    `-제목 및 본문: ${form.topicAndPassage.trim()}`,
    `-감사찬송: ${form.thanksgivingHymn.trim()}`,
    `-광고전 기타행사: ${form.preAnnouncementEvent.trim() || '없음'}`,
  ];

  const cleanAnnouncements = form.announcements.trim();
  if (cleanAnnouncements) {
    lines.push(`-광고내용:\n${cleanAnnouncements}`);
  } else {
    lines.push('-광고내용: 없음');
  }

  return `${headerLine}\n\n${lines.join('\n')}`;
}

function toIsoDateValue(dateText: string): string {
  const match = dateText.trim().match(/^(\d{4})[.\-/](\d{1,2})[.\-/](\d{1,2})$/);
  if (!match) return '';
  const yyyy = match[1];
  const mm = match[2].padStart(2, '0');
  const dd = match[3].padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function fromIsoDateValue(iso: string): string {
  const match = iso.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return iso;
  return `${Number(match[1])}.${Number(match[2])}.${Number(match[3])}`;
}

function mapSchedulePreacherToFormalName(entry: WorshipEntry): string {
  if (entry.preacherPreset === '지파장님영상') return '유재욱 베드로 지파장';
  if (entry.preacherPreset === '총회장님영상') return '이만희 총회장';
  if (entry.preacherPreset === '김요안') return '김요안 전도사';
  if (entry.preacherPreset === '기타') return entry.preacherCustom.trim();
  return entry.preacherPreset;
}

interface WorshipInfoTabProps {
  scheduleEntries: WorshipEntry[];
  isSendingTelegram: boolean;
  onSendTelegram: (text: string) => Promise<void>;
  onNotify: (message: string) => void;
}

export default function WorshipInfoTab({
  scheduleEntries,
  isSendingTelegram,
  onSendTelegram,
  onNotify,
}: WorshipInfoTabProps) {
  const [form, setForm] = useState<WorshipInfoForm>(() => {
    try {
      const saved = localStorage.getItem(SERVICE_INFO_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as Partial<WorshipInfoForm>;
        return { ...createDefaultForm(), ...parsed };
      }
    } catch {
      // ignore storage errors
    }
    return createDefaultForm();
  });

  const [selectedScheduleId, setSelectedScheduleId] = useState<string>('');
  const [copiedOutput, setCopiedOutput] = useState<boolean>(false);

  useEffect(() => {
    try {
      localStorage.setItem(SERVICE_INFO_STORAGE_KEY, JSON.stringify(form));
    } catch {
      // ignore storage errors
    }
  }, [form]);

  const updateField = <K extends keyof WorshipInfoForm>(
    field: K,
    value: WorshipInfoForm[K]
  ) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const outputText = useMemo(() => formatWorshipInfoMessage(form), [form]);

  const requiredFieldsFilled = useMemo(() => {
    const checks = [
      form.dateText,
      form.location,
      form.moderator,
      form.scripture,
      form.gloryHymn,
      form.prayer,
      form.preacher,
      form.topicAndPassage,
      form.thanksgivingHymn,
    ];
    return checks.filter((v) => v.trim().length > 0).length;
  }, [form]);

  const handleImportFromSchedule = (entryId: string) => {
    setSelectedScheduleId(entryId);
    const entry = scheduleEntries.find((e) => e.id === entryId);
    if (!entry) return;

    setForm((prev) => ({
      ...prev,
      worshipType: entry.worshipType,
      dateText: `${entry.year}.${entry.month}.${entry.day}`,
      scripture: entry.scripture.trim() || prev.scripture,
      preacher: mapSchedulePreacherToFormalName(entry) || prev.preacher,
      topicAndPassage: entry.topic.trim() || prev.topicAndPassage,
    }));

    onNotify(
      `${entry.month}월 ${entry.day}일(${entry.worshipType}) 예배 기록표 내용을 불러왔습니다.`
    );
  };

  const handleLoadSample = () => {
    setForm(createSampleForm());
    setSelectedScheduleId('');
    onNotify('예시 예배정보 양식을 채웠습니다.');
  };

  const handleResetDynamicFields = () => {
    setForm((prev) => ({
      ...prev,
      scripture: '',
      gloryHymn: '',
      prayer: '',
      worshipPraise: '없음',
      preacher: '',
      topicAndPassage: '',
      thanksgivingHymn: '',
      preAnnouncementEvent: '없음',
      announcements: '',
    }));
    setSelectedScheduleId('');
    onNotify('고정 항목(교회명·장소·사회자)을 제외하고 입력 내용을 초기화했습니다.');
  };

  const handleCopyText = async () => {
    try {
      await navigator.clipboard.writeText(outputText);
      setCopiedOutput(true);
      onNotify('예배정보 텍스트가 클립보드에 복사되었습니다.');
      window.setTimeout(() => setCopiedOutput(false), 2000);
    } catch {
      onNotify('클립보드 복사에 실패했습니다. 미리보기 칸에서 직접 복사해 주세요.');
    }
  };

  const handleDirectSend = () => {
    void onSendTelegram(outputText);
  };

  const isoDateValue = toIsoDateValue(form.dateText);

  const inputClass = (value: string, highlightEmpty = false) =>
    `w-full px-3 py-2 text-xs border rounded-lg text-slate-900 dark:text-slate-100 transition-colors focus:outline-none focus:ring-2 ${
      !highlightEmpty || value.trim()
        ? 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:ring-slate-900/15 dark:focus:ring-slate-400/20 focus:border-slate-400 dark:focus:border-slate-500'
        : 'bg-rose-50 dark:bg-rose-950/40 border-rose-300 dark:border-rose-500/50 placeholder:text-rose-400 dark:placeholder:text-rose-300/70 focus:bg-white dark:focus:bg-slate-800 focus:ring-rose-500/20 focus:border-rose-400'
    }`;

  return (
    <div>
      {/* Workspace Header & Action Toolbar */}
      <section className="mb-6 flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
        <div>
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mb-1.5 font-mono-tabular">
            <span>예배정보 보고서</span>
            <span aria-hidden="true">·</span>
            <span>{form.worshipType}예배정보</span>
            <span aria-hidden="true">·</span>
            <span>핵심 항목 {requiredFieldsFilled} / 9 작성됨</span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight">
            예배정보 보고 작성 및 텔레그램 전송
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400 max-w-2xl">
            예배날짜, 사회자, 묵도성구, 찬송, 대표기도, 설교, 광고내용을 순서대로 채워 텔레그램 예배정보 방(#4)으로 바로 전송할 수 있습니다.
          </p>
        </div>

        {/* Action Toolbar */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleLoadSample}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
            <span>예시 데이터 채우기</span>
          </button>

          <button
            type="button"
            onClick={handleResetDynamicFields}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
            <span>입력 내용 비우기</span>
          </button>
        </div>
      </section>

      {/* Two-Column Split Layout: Left 8 cols Editor, Right 4 cols Sticky Preview & Send */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN: Structured Form */}
        <div className="xl:col-span-8 space-y-4">
          {/* Optional Quick-Import From Schedule Records Bar */}
          {scheduleEntries.length > 0 && (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Download className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" />
                <div>
                  <h2 className="text-xs font-bold text-slate-900 dark:text-white">
                    예배 기록표에서 자동 불러오기
                  </h2>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    이미 작성한 날짜·구분·묵도성구·설교자·제목을 한 번에 가져옵니다.
                  </p>
                </div>
              </div>

              <div className="relative sm:w-72">
                <select
                  aria-label="예배 기록표에서 불러올 일정 선택"
                  value={selectedScheduleId}
                  onChange={(e) => handleImportFromSchedule(e.target.value)}
                  className="w-full appearance-none pl-3 pr-8 py-2 text-xs font-medium bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-slate-900/15 dark:focus:ring-slate-400/20 focus:border-slate-400 dark:focus:border-slate-500 cursor-pointer"
                >
                  <option
                    value=""
                    className="bg-white dark:bg-slate-900 text-slate-500 dark:text-slate-400"
                  >
                    예배 기록표 일정 선택...
                  </option>
                  {scheduleEntries.map((entry) => (
                    <option
                      key={entry.id}
                      value={entry.id}
                      className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                    >
                      {entry.year}.{entry.month}.{entry.day} ({entry.worshipType}){' '}
                      {entry.topic.trim() ? `- ${entry.topic.trim().slice(0, 22)}` : '(미작성)'}
                    </option>
                  ))}
                </select>
                <ChevronDown className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
            </div>
          )}

          {/* Main Report Form Card */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            {/* Title Header Bar */}
            <div className="px-4 py-3.5 bg-slate-50/80 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="flex items-center gap-2 flex-1 min-w-0">
                <span aria-hidden="true" className="text-sm select-none shrink-0">
                  🔹
                </span>
                <input
                  type="text"
                  aria-label="교회 및 지역 제목"
                  value={form.churchHeader}
                  onChange={(e) => updateField('churchHeader', e.target.value)}
                  placeholder="콜롬비아교회(에콰도르 키토지역)"
                  className="flex-1 min-w-[200px] px-2.5 py-1.5 text-xs sm:text-sm font-bold bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-slate-900/15 dark:focus:ring-slate-400/20 focus:border-slate-400 dark:focus:border-slate-500"
                />
              </div>

              {/* Worship Type Segmented Switch: 삼일예배정보 / 주일예배정보 */}
              <div
                role="group"
                aria-label="예배 구분 선택"
                className="inline-flex items-center gap-1 p-1 bg-slate-200/70 dark:bg-slate-800 rounded-lg shrink-0 self-start md:self-auto"
              >
                {(['삼일', '주일'] as const).map((type) => (
                  <button
                    key={type}
                    type="button"
                    onClick={() => updateField('worshipType', type)}
                    className={`px-3 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                      form.worshipType === type
                        ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 shadow-xs'
                        : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {type}예배정보
                  </button>
                ))}
              </div>
            </div>

            {/* Form Fields Grid */}
            <div className="p-5 space-y-4">
              {/* Row 1: 예배날짜 + 예배장소 */}
              <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                <div className="md:col-span-5">
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                    -예배날짜
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={form.dateText}
                      onChange={(e) => updateField('dateText', e.target.value)}
                      placeholder="예: 2026.12.2"
                      className={`${inputClass(form.dateText, true)} font-mono-tabular`}
                    />
                    <label
                      title="달력에서 날짜 선택"
                      className="relative inline-flex items-center justify-center px-2.5 py-2 bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg text-slate-600 dark:text-slate-300 cursor-pointer shrink-0 transition-colors"
                    >
                      <Calendar className="w-4 h-4" />
                      <input
                        type="date"
                        aria-label="달력에서 예배날짜 선택"
                        value={isoDateValue}
                        onChange={(e) => {
                          if (!e.target.value) return;
                          const formatted = fromIsoDateValue(e.target.value);
                          const [y, m, d] = e.target.value.split('-').map(Number);
                          const dow = new Date(y, m - 1, d).getDay();
                          setForm((prev) => ({
                            ...prev,
                            dateText: formatted,
                            worshipType:
                              dow === 0
                                ? '주일'
                                : dow === 3
                                  ? '삼일'
                                  : prev.worshipType,
                          }));
                        }}
                        className="absolute inset-0 opacity-0 cursor-pointer"
                      />
                    </label>
                  </div>
                </div>

                <div className="md:col-span-7">
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                    -예배장소
                  </label>
                  <input
                    type="text"
                    value={form.location}
                    onChange={(e) => updateField('location', e.target.value)}
                    placeholder="예: 에콰도르키토센터, 온라인 병행"
                    className={inputClass(form.location, true)}
                  />
                </div>
              </div>

              {/* Row 2: 사회자 + 묵도성구 */}
              <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                <div className="md:col-span-6">
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                    -사회자
                  </label>
                  <input
                    type="text"
                    value={form.moderator}
                    onChange={(e) => updateField('moderator', e.target.value)}
                    placeholder="예: 김요안 전도사"
                    className={inputClass(form.moderator, true)}
                  />
                </div>

                <div className="md:col-span-6">
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                    -묵도성구
                  </label>
                  <input
                    type="text"
                    value={form.scripture}
                    onChange={(e) => updateField('scripture', e.target.value)}
                    placeholder="예: 요일4:1"
                    className={inputClass(form.scripture, true)}
                  />
                </div>
              </div>

              {/* Row 3: 영광찬송 + 대표기도 */}
              <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                <div className="md:col-span-6">
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                    -영광찬송
                  </label>
                  <input
                    type="text"
                    value={form.gloryHymn}
                    onChange={(e) => updateField('gloryHymn', e.target.value)}
                    placeholder="예: 주 예수 이름 높이어"
                    className={inputClass(form.gloryHymn, true)}
                  />
                </div>

                <div className="md:col-span-6">
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                    -대표기도
                  </label>
                  <input
                    type="text"
                    value={form.prayer}
                    onChange={(e) => updateField('prayer', e.target.value)}
                    placeholder="예: 에르난비니씨오참바낄리스말 센터강"
                    className={inputClass(form.prayer, true)}
                  />
                </div>
              </div>

              {/* Row 4: 경배찬양 + 설교자 */}
              <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                <div className="md:col-span-5">
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                      -경배찬양
                    </label>
                    <button
                      type="button"
                      onClick={() => updateField('worshipPraise', '없음')}
                      className="text-[11px] font-medium text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                    >
                      없음 입력
                    </button>
                  </div>
                  <input
                    type="text"
                    value={form.worshipPraise}
                    onChange={(e) => updateField('worshipPraise', e.target.value)}
                    placeholder="없음"
                    className={inputClass(form.worshipPraise, false)}
                  />
                </div>

                <div className="md:col-span-7">
                  <div className="flex flex-wrap items-center justify-between gap-1 mb-1.5">
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                      -설교자
                    </label>
                    <div className="flex items-center gap-1">
                      {PREACHER_QUICK_PRESETS.map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => updateField('preacher', preset)}
                          className="px-1.5 py-0.5 text-[10px] font-medium text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded transition-colors cursor-pointer"
                        >
                          {preset.split(' ')[0]}
                        </button>
                      ))}
                    </div>
                  </div>
                  <input
                    type="text"
                    value={form.preacher}
                    onChange={(e) => updateField('preacher', e.target.value)}
                    placeholder="예: 유재욱 베드로 지파장"
                    className={inputClass(form.preacher, true)}
                  />
                </div>
              </div>

              {/* Row 5: 제목 및 본문 */}
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                  -제목 및 본문
                </label>
                <input
                  type="text"
                  value={form.topicAndPassage}
                  onChange={(e) => updateField('topicAndPassage', e.target.value)}
                  placeholder="예: 참된 계시와 신앙의 기준"
                  className={inputClass(form.topicAndPassage, true)}
                />
              </div>

              {/* Row 6: 감사찬송 + 광고전 기타행사 */}
              <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                <div className="md:col-span-6">
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                    -감사찬송
                  </label>
                  <input
                    type="text"
                    value={form.thanksgivingHymn}
                    onChange={(e) =>
                      updateField('thanksgivingHymn', e.target.value)
                    }
                    placeholder="예: 영광스러운 아침"
                    className={inputClass(form.thanksgivingHymn, true)}
                  />
                </div>

                <div className="md:col-span-6">
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                      -광고전 기타행사
                    </label>
                    <button
                      type="button"
                      onClick={() => updateField('preAnnouncementEvent', '없음')}
                      className="text-[11px] font-medium text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                    >
                      없음 입력
                    </button>
                  </div>
                  <input
                    type="text"
                    value={form.preAnnouncementEvent}
                    onChange={(e) =>
                      updateField('preAnnouncementEvent', e.target.value)
                    }
                    placeholder="없음"
                    className={inputClass(form.preAnnouncementEvent, false)}
                  />
                </div>
              </div>

              {/* Row 7: 광고내용 (Multi-line Textarea) */}
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5">
                  -광고내용{' '}
                  <span className="font-normal text-slate-400 dark:text-slate-500">
                    (여러 줄 입력 가능 · 미입력 시 &lsquo;없음&rsquo; 표시)
                  </span>
                </label>
                <textarea
                  rows={4}
                  value={form.announcements}
                  onChange={(e) => updateField('announcements', e.target.value)}
                  placeholder="예: (지역 교육부) 인맞음시험"
                  className="w-full px-3 py-2 text-xs leading-relaxed bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-500/40 rounded-lg text-slate-900 dark:text-amber-50 placeholder:text-amber-700/50 dark:placeholder:text-amber-300/60 focus:bg-amber-50/70 dark:focus:bg-amber-950/50 focus:outline-none focus:ring-2 focus:ring-amber-500/20 focus:border-amber-400 transition-colors resize-y"
                />
              </div>
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: Sticky Telegram Output & Direct Send Panel */}
        <aside className="xl:col-span-4 xl:sticky xl:top-20 space-y-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
            <div className="flex items-center justify-between gap-2 pb-3.5 border-b border-slate-200 dark:border-slate-800">
              <div>
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  예배정보 텔레그램 미리보기
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  입력한 내용이 텔레그램 보고 양식으로 실시간 정리됩니다.
                </p>
              </div>
            </div>

            <div className="mt-3.5">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mb-1.5">
                <span>전송 대상: 예배정보 소주제방 (#4)</span>
              </div>
              <textarea
                readOnly
                aria-label="예배정보 텔레그램 미리보기 텍스트"
                value={outputText}
                rows={16}
                onClick={(e) => e.currentTarget.select()}
                className="w-full p-3.5 text-xs leading-relaxed font-mono-tabular bg-slate-900 dark:bg-slate-950 text-slate-100 rounded-lg border border-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-700 dark:focus:ring-slate-600 resize-y"
              />
            </div>

            {/* Direct Send & Copy Action Buttons */}
            <div className="mt-4 space-y-2">
              <button
                type="button"
                disabled={isSendingTelegram || !outputText.trim()}
                onClick={handleDirectSend}
                className="w-full flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-semibold text-white bg-sky-600 hover:bg-sky-700 dark:bg-sky-500 dark:hover:bg-sky-400 disabled:opacity-50 disabled:cursor-not-allowed rounded-lg transition-colors cursor-pointer"
              >
                {isSendingTelegram ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>예배정보 방으로 전송 중...</span>
                  </>
                ) : (
                  <>
                    <Send className="w-4 h-4" />
                    <span>텔레그램 예배정보 방으로 바로 보내기</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleCopyText}
                className="w-full flex items-center justify-center gap-2 py-2.5 px-4 text-xs font-semibold text-slate-800 dark:text-slate-100 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 rounded-lg transition-colors cursor-pointer"
              >
                {copiedOutput ? (
                  <>
                    <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    <span>클립보드에 복사되었습니다!</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" />
                    <span>예배정보 텍스트 전체 복사하기</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Guide Card */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-2.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-900 dark:text-white">
              <FileText className="w-4 h-4 text-slate-500 dark:text-slate-400" />
              <span>예배정보 전송 안내</span>
            </div>
            <ul className="space-y-1.5 text-xs text-slate-600 dark:text-slate-400">
              <li>• Esdras 봇을 통해 지정된 텔레그램 예배정보 소주제방(#4)으로 즉시 전송됩니다.</li>
              <li>• 상단 불러오기 메뉴로 예배 기록표의 날짜·성구·설교자·주제를 바로 채울 수 있습니다.</li>
              <li>• 작성 중인 내용은 현재 브라우저에 자동 저장됩니다.</li>
            </ul>
          </div>
        </aside>
      </div>
    </div>
  );
}
