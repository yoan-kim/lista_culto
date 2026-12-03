import React, { useState, useEffect, useMemo } from 'react';
import {
  Copy,
  Check,
  Plus,
  Trash2,
  RotateCcw,
  Sparkles,
  Send,
  Users,
  UserPlus,
  X,
  Clock,
  FileText,
  Loader2,
  ChevronDown,
  CopyPlus,
} from 'lucide-react';

export interface CommitteeRoleItem {
  id: string;
  role: string;
  assignee: string;
}

export interface CommitteeServiceCard {
  id: string;
  title: string;
  roles: CommitteeRoleItem[];
}

const ROSTER_STORAGE_KEY = 'worship_committee_roster_v1';
const SERVICES_STORAGE_KEY = 'worship_committee_services_v1';

const DEFAULT_ROSTER = ['Joslin', 'Ernan', 'Miguel', 'Selina', 'Daniel'];

const DEFAULT_ROLE_NAMES = ['찬양', '사회', '설교', '기도', '송출 팀'];

const SERVICE_TIME_PRESETS = [
  '10:00am 예배',
  '12:00pm 예배',
  '3:00pm 예배',
  '7:30pm 예배',
];

function createId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function createDefaultServiceCard(
  title = '12:00pm 예배',
  withSampleAssignees = false
): CommitteeServiceCard {
  const sampleAssignees = ['Joslin', 'Ernan', 'Miguel', 'Selina', 'Daniel'];
  return {
    id: createId('svc'),
    title,
    roles: DEFAULT_ROLE_NAMES.map((role, idx) => ({
      id: createId('role'),
      role,
      assignee: withSampleAssignees ? sampleAssignees[idx] || '' : '',
    })),
  };
}

export function formatCommitteeMessage(
  services: CommitteeServiceCard[],
  excludeEmptyRoles: boolean
): string {
  const blocks: string[] = [];

  for (const service of services) {
    const cleanTitle = service.title.trim() || '예배';
    const roleLines = service.roles
      .filter((item) => {
        if (!item.role.trim() && !item.assignee.trim()) return false;
        if (excludeEmptyRoles && !item.assignee.trim()) return false;
        return true;
      })
      .map((item) => {
        const roleName = item.role.trim() || '담당';
        const person = item.assignee.trim();
        return person ? `▪️ ${roleName} : ${person}` : `▪️ ${roleName} : `;
      });

    if (roleLines.length > 0) {
      blocks.push([`🔷 ${cleanTitle}`, ...roleLines].join('\n'));
    } else if (!excludeEmptyRoles) {
      blocks.push(`🔷 ${cleanTitle}`);
    }
  }

  return blocks.join('\n\n');
}

interface WorshipCommitteeTabProps {
  isSendingTelegram: boolean;
  onSendTelegram: (text: string) => Promise<void>;
  onNotify: (message: string) => void;
}

export default function WorshipCommitteeTab({
  isSendingTelegram,
  onSendTelegram,
  onNotify,
}: WorshipCommitteeTabProps) {
  const [roster, setRoster] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(ROSTER_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          return parsed.filter((v): v is string => typeof v === 'string' && v.trim().length > 0);
        }
      }
    } catch {
      // ignore storage errors
    }
    return DEFAULT_ROSTER;
  });

  const [services, setServices] = useState<CommitteeServiceCard[]>(() => {
    try {
      const saved = localStorage.getItem(SERVICES_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed;
        }
      }
    } catch {
      // ignore storage errors
    }
    return [createDefaultServiceCard('12:00pm 예배', false)];
  });

  const [newMemberName, setNewMemberName] = useState<string>('');
  const [excludeEmptyRoles, setExcludeEmptyRoles] = useState<boolean>(false);
  const [copiedOutput, setCopiedOutput] = useState<boolean>(false);

  useEffect(() => {
    try {
      localStorage.setItem(ROSTER_STORAGE_KEY, JSON.stringify(roster));
    } catch {
      // ignore storage errors
    }
  }, [roster]);

  useEffect(() => {
    try {
      localStorage.setItem(SERVICES_STORAGE_KEY, JSON.stringify(services));
    } catch {
      // ignore storage errors
    }
  }, [services]);

  const totalRolesCount = useMemo(
    () => services.reduce((acc, s) => acc + s.roles.length, 0),
    [services]
  );

  const filledRolesCount = useMemo(
    () =>
      services.reduce(
        (acc, s) => acc + s.roles.filter((r) => r.assignee.trim().length > 0).length,
        0
      ),
    [services]
  );

  const committeeOutputText = useMemo(
    () => formatCommitteeMessage(services, excludeEmptyRoles),
    [services, excludeEmptyRoles]
  );

  const handleAddMemberToRoster = (nameOverride?: string) => {
    const trimmed = (nameOverride ?? newMemberName).trim();
    if (!trimmed) return;
    if (roster.some((member) => member.toLowerCase() === trimmed.toLowerCase())) {
      onNotify(`"${trimmed}"님은 이미 자주 쓰는 위원 명단에 등록되어 있습니다.`);
      if (!nameOverride) setNewMemberName('');
      return;
    }
    setRoster((prev) => [...prev, trimmed]);
    if (!nameOverride) setNewMemberName('');
    onNotify(`위원 명단에 "${trimmed}"님을 추가했습니다.`);
  };

  const handleRemoveMemberFromRoster = (name: string) => {
    setRoster((prev) => prev.filter((item) => item !== name));
    onNotify(`위원 명단에서 "${name}"님을 삭제했습니다.`);
  };

  const handleAddServiceCard = () => {
    const usedTitles = new Set(services.map((s) => s.title.trim()));
    const nextTitle =
      SERVICE_TIME_PRESETS.find((preset) => !usedTitles.has(preset)) ||
      `${services.length + 1}부 예배`;
    setServices((prev) => [...prev, createDefaultServiceCard(nextTitle, false)]);
    onNotify(`"${nextTitle}" 시간대 카드를 추가했습니다.`);
  };

  const handleDuplicateServiceCard = (serviceId: string) => {
    const target = services.find((s) => s.id === serviceId);
    if (!target) return;
    const copy: CommitteeServiceCard = {
      id: createId('svc'),
      title: `${target.title} (복사)`,
      roles: target.roles.map((r) => ({
        ...r,
        id: createId('role'),
      })),
    };
    setServices((prev) => {
      const idx = prev.findIndex((s) => s.id === serviceId);
      const next = [...prev];
      next.splice(idx + 1, 0, copy);
      return next;
    });
    onNotify('예배 시간대 카드를 복제했습니다.');
  };

  const handleRemoveServiceCard = (serviceId: string) => {
    if (services.length <= 1) {
      onNotify('최소 1개의 예배 시간대 카드는 유지되어야 합니다.');
      return;
    }
    setServices((prev) => prev.filter((s) => s.id !== serviceId));
    onNotify('예배 시간대 카드를 삭제했습니다.');
  };

  const handleUpdateServiceTitle = (serviceId: string, title: string) => {
    setServices((prev) =>
      prev.map((s) => (s.id === serviceId ? { ...s, title } : s))
    );
  };

  const handleUpdateRoleField = (
    serviceId: string,
    roleId: string,
    field: 'role' | 'assignee',
    value: string
  ) => {
    setServices((prev) =>
      prev.map((s) => {
        if (s.id !== serviceId) return s;
        return {
          ...s,
          roles: s.roles.map((r) =>
            r.id === roleId ? { ...r, [field]: value } : r
          ),
        };
      })
    );
  };

  const handleAddRoleRow = (serviceId: string) => {
    setServices((prev) =>
      prev.map((s) => {
        if (s.id !== serviceId) return s;
        return {
          ...s,
          roles: [
            ...s.roles,
            { id: createId('role'), role: '', assignee: '' },
          ],
        };
      })
    );
  };

  const handleRemoveRoleRow = (serviceId: string, roleId: string) => {
    setServices((prev) =>
      prev.map((s) => {
        if (s.id !== serviceId) return s;
        if (s.roles.length <= 1) {
          onNotify('각 예배 카드에는 최소 1개의 직책 항목이 필요합니다.');
          return s;
        }
        return {
          ...s,
          roles: s.roles.filter((r) => r.id !== roleId),
        };
      })
    );
  };

  const handleLoadSampleCommittee = () => {
    setServices([createDefaultServiceCard('12:00pm 예배', true)]);
    onNotify('캡처 양식과 동일한 예시 예배위원 배정을 채웠습니다.');
  };

  const handleClearAssignees = () => {
    setServices((prev) =>
      prev.map((s) => ({
        ...s,
        roles: s.roles.map((r) => ({ ...r, assignee: '' })),
      }))
    );
    onNotify('모든 배정 담당자 칸을 비웠습니다.');
  };

  const handleCopyCommitteeText = async () => {
    if (!committeeOutputText.trim()) {
      onNotify('복사할 예배위원 배정 내용이 없습니다.');
      return;
    }
    try {
      await navigator.clipboard.writeText(committeeOutputText);
      setCopiedOutput(true);
      onNotify('예배위원 리스트가 클립보드에 복사되었습니다.');
      window.setTimeout(() => setCopiedOutput(false), 2000);
    } catch {
      onNotify('클립보드 복사에 실패했습니다. 미리보기 칸에서 직접 복사해 주세요.');
    }
  };

  const handleDirectSend = () => {
    if (!committeeOutputText.trim()) {
      onNotify('전송할 예배위원 배정 내용이 비어 있습니다.');
      return;
    }
    void onSendTelegram(committeeOutputText);
  };

  return (
    <div>
      {/* Workspace Header & Action Toolbar */}
      <section className="mb-6 flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-5 border-b border-slate-200 dark:border-slate-800">
        <div>
          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 mb-1.5 font-mono-tabular">
            <span>예배위원 배정표</span>
            <span aria-hidden="true">·</span>
            <span>예배 시간대 {services.length}개</span>
            <span aria-hidden="true">·</span>
            <span>
              배정 완료 {filledRolesCount} / {totalRolesCount}명
            </span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight">
            예배위원 배정 및 텔레그램 즉시 전송
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400 max-w-2xl">
            자주 쓰는 위원 명단을 선택하거나 직접 입력해 한국어 배정 리스트를 완성하고, 예배위원 텔레그램 소주제방(#72)으로 한 번에 전송할 수 있습니다. (스페인어는 텔레그램에서 자동 번역됩니다.)
          </p>
        </div>

        {/* Action Toolbar */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleAddServiceCard}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white dark:text-slate-900 bg-slate-900 dark:bg-slate-100 rounded-lg hover:bg-slate-800 dark:hover:bg-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>예배 시간대 추가</span>
          </button>

          <button
            type="button"
            onClick={handleLoadSampleCommittee}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
            <span>예시 명단 채우기</span>
          </button>

          <button
            type="button"
            onClick={handleClearAssignees}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400" />
            <span>담당자 비우기</span>
          </button>
        </div>
      </section>

      {/* Two-Column Split Layout: Left 8 cols Editor, Right 4 cols Sticky Telegram Preview & Send */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN: Roster Manager + Service Duty Cards */}
        <div className="xl:col-span-8 space-y-4">
          {/* Reusable Member Roster Card */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" />
                <div>
                  <h2 className="text-xs font-bold text-slate-900 dark:text-white">
                    자주 쓰는 위원 명단 ({roster.length}명)
                  </h2>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    등록한 이름은 아래 각 직책 선택 메뉴에 즉시 반영됩니다.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={newMemberName}
                  onChange={(e) => setNewMemberName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddMemberToRoster();
                    }
                  }}
                  placeholder="위원 이름 추가 (예: Joslin)"
                  className="px-3 py-1.5 text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-900/15 dark:focus:ring-slate-400/20 focus:border-slate-400 dark:focus:border-slate-500 w-44 sm:w-52"
                />
                <button
                  type="button"
                  onClick={() => handleAddMemberToRoster()}
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-100 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>명단 등록</span>
                </button>
              </div>
            </div>

            {roster.length > 0 ? (
              <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                {roster.map((member) => (
                  <span
                    key={member}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700 rounded-md"
                  >
                    <span>{member}</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveMemberFromRoster(member)}
                      aria-label={`${member} 명단에서 삭제`}
                      className="text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 transition-colors cursor-pointer"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-400 dark:text-slate-500 pt-2 border-t border-slate-100 dark:border-slate-800">
                등록된 위원이 없습니다. 위 입력칸에 자주 배정되는 이름을 등록해 두면 빠르게 선택할 수 있습니다.
              </p>
            )}
          </div>

          {/* Service Time-Slot Assignment Cards */}
          <div className="space-y-4">
            {services.map((service, serviceIdx) => (
              <div
                key={service.id}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden"
              >
                {/* Card Header: Service Title & Quick Time Presets */}
                <div className="px-4 py-3 bg-slate-50/80 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-2 flex-1 min-w-0">
                    <span
                      aria-hidden="true"
                      className="text-sm select-none shrink-0"
                    >
                      🔷
                    </span>
                    <input
                      type="text"
                      aria-label={`예배 시간대 ${serviceIdx + 1} 제목`}
                      value={service.title}
                      onChange={(e) =>
                        handleUpdateServiceTitle(service.id, e.target.value)
                      }
                      placeholder="예: 12:00pm 예배"
                      className="flex-1 min-w-[160px] max-w-xs px-2.5 py-1 text-sm font-bold bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-slate-900/15 dark:focus:ring-slate-400/20 focus:border-slate-400 dark:focus:border-slate-500"
                    />
                    <div className="hidden md:flex items-center gap-1">
                      {SERVICE_TIME_PRESETS.map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() =>
                            handleUpdateServiceTitle(service.id, preset)
                          }
                          className={`px-2 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                            service.title === preset
                              ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900'
                              : 'text-slate-500 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-700 hover:text-slate-900 dark:hover:text-white'
                          }`}
                        >
                          {preset.replace(' 예배', '')}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-auto">
                    <button
                      type="button"
                      onClick={() => handleDuplicateServiceCard(service.id)}
                      title="이 예배 시간대 카드 복제"
                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-md transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <CopyPlus className="w-3.5 h-3.5" />
                      <span>복제</span>
                    </button>

                    {services.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleRemoveServiceCard(service.id)}
                        title="이 예배 시간대 카드 삭제"
                        aria-label="예배 시간대 카드 삭제"
                        className="p-1.5 text-slate-400 dark:text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 rounded-md transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Role Assignment Rows */}
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {service.roles.map((roleItem) => {
                    const trimmedAssignee = roleItem.assignee.trim();
                    const isRosterMatch = roster.includes(trimmedAssignee);
                    const canSaveToRoster =
                      trimmedAssignee.length > 0 &&
                      !roster.some(
                        (m) => m.toLowerCase() === trimmedAssignee.toLowerCase()
                      );

                    return (
                      <div
                        key={roleItem.id}
                        className="px-4 py-3 grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center hover:bg-slate-50/60 dark:hover:bg-slate-800/30 transition-colors"
                      >
                        {/* Role Name Input (4 cols) */}
                        <div className="sm:col-span-4 flex items-center gap-2">
                          <span
                            aria-hidden="true"
                            className="text-xs select-none shrink-0"
                          >
                            ▪️
                          </span>
                          <input
                            type="text"
                            aria-label="직책 이름"
                            value={roleItem.role}
                            onChange={(e) =>
                              handleUpdateRoleField(
                                service.id,
                                roleItem.id,
                                'role',
                                e.target.value
                              )
                            }
                            placeholder="직책명 (예: 찬양)"
                            className="w-full px-2.5 py-1.5 text-xs font-semibold bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-900/15 dark:focus:ring-slate-400/20 focus:border-slate-400 dark:focus:border-slate-500"
                          />
                        </div>

                        {/* Quick-Pick From Roster Select (3 cols) */}
                        <div className="sm:col-span-3 relative">
                          <select
                            aria-label={`${roleItem.role || '직책'} 명단에서 선택`}
                            value={isRosterMatch ? trimmedAssignee : ''}
                            onChange={(e) => {
                              if (e.target.value) {
                                handleUpdateRoleField(
                                  service.id,
                                  roleItem.id,
                                  'assignee',
                                  e.target.value
                                );
                              }
                            }}
                            className="w-full appearance-none pl-2.5 pr-7 py-1.5 text-xs font-medium bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-slate-900/15 dark:focus:ring-slate-400/20 focus:border-slate-400 dark:focus:border-slate-500 cursor-pointer"
                          >
                            <option
                              value=""
                              className="bg-white dark:bg-slate-900 text-slate-500 dark:text-slate-400"
                            >
                              명단에서 선택...
                            </option>
                            {roster.map((member) => (
                              <option
                                key={member}
                                value={member}
                                className="bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                              >
                                {member}
                              </option>
                            ))}
                          </select>
                          <ChevronDown className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 absolute right-2 top-1/2 -translate-y-1/2 pointer-events-none" />
                        </div>

                        {/* Direct Assignee Input + Quick Save to Roster + Delete Row (5 cols) */}
                        <div className="sm:col-span-5 flex items-center gap-1.5">
                          <input
                            type="text"
                            aria-label={`${roleItem.role || '직책'} 담당자 직접 입력`}
                            value={roleItem.assignee}
                            onChange={(e) =>
                              handleUpdateRoleField(
                                service.id,
                                roleItem.id,
                                'assignee',
                                e.target.value
                              )
                            }
                            placeholder="담당자 이름 입력"
                            className={`flex-1 min-w-0 px-3 py-1.5 text-xs border rounded-lg text-slate-900 dark:text-slate-100 transition-colors focus:outline-none focus:ring-2 ${
                              trimmedAssignee
                                ? 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:ring-slate-900/15 dark:focus:ring-slate-400/20 focus:border-slate-400 dark:focus:border-slate-500'
                                : 'bg-rose-50 dark:bg-rose-950/40 border-rose-300 dark:border-rose-500/50 placeholder:text-rose-400 dark:placeholder:text-rose-300/70 focus:bg-white dark:focus:bg-slate-800 focus:ring-rose-500/20 focus:border-rose-400'
                            }`}
                          />

                          {canSaveToRoster && (
                            <button
                              type="button"
                              onClick={() =>
                                handleAddMemberToRoster(trimmedAssignee)
                              }
                              title={`"${trimmedAssignee}"님을 자주 쓰는 위원 명단에 추가`}
                              className="inline-flex items-center gap-1 px-2 py-1.5 text-[11px] font-medium text-sky-700 dark:text-sky-300 bg-sky-50 dark:bg-sky-950/50 border border-sky-200 dark:border-sky-800 hover:bg-sky-100 dark:hover:bg-sky-900/60 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                            >
                              <UserPlus className="w-3 h-3" />
                              <span>저장</span>
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() =>
                              handleRemoveRoleRow(service.id, roleItem.id)
                            }
                            title="이 직책 항목 삭제"
                            aria-label="직책 항목 삭제"
                            className="p-1.5 text-slate-400 dark:text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/50 rounded-lg transition-colors shrink-0 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Card Footer: Add Role Button */}
                <div className="px-4 py-2.5 bg-slate-50/70 dark:bg-slate-800/30 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => handleAddRoleRow(service.id)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-md transition-colors cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>직책 항목 추가</span>
                  </button>

                  <span className="text-[11px] text-slate-400 dark:text-slate-500 font-mono-tabular">
                    배정 {service.roles.filter((r) => r.assignee.trim()).length} /{' '}
                    {service.roles.length}
                  </span>
                </div>
              </div>
            ))}
          </div>

          {/* Bottom Add Service Card Trigger */}
          <button
            type="button"
            onClick={handleAddServiceCard}
            className="w-full py-3 px-4 flex items-center justify-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-900 border border-dashed border-slate-300 dark:border-slate-700 hover:border-slate-400 dark:hover:border-slate-500 hover:text-slate-900 dark:hover:text-white rounded-xl transition-colors cursor-pointer"
          >
            <Clock className="w-4 h-4" />
            <span>+ 다른 예배 시간대 카드 추가하기 (예: 오전 / 오후 예배)</span>
          </button>
        </div>

        {/* RIGHT COLUMN: Sticky Telegram Output & Direct Send Panel */}
        <aside className="xl:col-span-4 xl:sticky xl:top-20 space-y-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
            <div className="flex items-center justify-between gap-2 pb-3.5 border-b border-slate-200 dark:border-slate-800">
              <div>
                <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
                  예배위원 텔레그램 미리보기
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  한국어 원문으로 전송되며 텔레그램에서 스페인어로 자동 번역됩니다.
                </p>
              </div>
              <span className="font-mono-tabular text-xs font-semibold text-slate-600 dark:text-slate-300 shrink-0">
                {services.length}개 예배
              </span>
            </div>

            {/* Output Options */}
            <div className="py-3 border-b border-slate-100 dark:border-slate-800">
              <label className="flex items-center justify-between gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer select-none">
                <span>담당자가 비어 있는 직책 제외하기</span>
                <input
                  type="checkbox"
                  checked={excludeEmptyRoles}
                  onChange={(e) => setExcludeEmptyRoles(e.target.checked)}
                  className="rounded border-slate-300 dark:border-slate-600 text-slate-900 dark:accent-slate-200 focus:ring-slate-900 cursor-pointer"
                />
              </label>
            </div>

            {/* Live Preview Textarea */}
            <div className="mt-3.5">
              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mb-1.5">
                <span>전송 대상: 예배위원 소주제방 (#72)</span>
              </div>
              <textarea
                readOnly
                aria-label="예배위원 배정 텔레그램 미리보기 텍스트"
                value={
                  committeeOutputText ||
                  '예배 시간대와 담당자를 입력하면 텔레그램 공지 텍스트가 여기에 표시됩니다.'
                }
                rows={10}
                onClick={(e) => e.currentTarget.select()}
                className="w-full p-3.5 text-xs leading-relaxed font-mono-tabular bg-slate-900 dark:bg-slate-950 text-slate-100 rounded-lg border border-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-700 dark:focus:ring-slate-600 resize-y"
              />
            </div>

            {/* Direct Send & Copy Action Buttons */}
            <div className="mt-4 space-y-2">
              <button
                type="button"
                disabled={isSendingTelegram || !committeeOutputText.trim()}
                onClick={handleDirectSend}
                className="w-full flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-semibold text-white bg-sky-600 hover:bg-sky-700 dark:bg-sky-500 dark:hover:bg-sky-400 disabled:opacity-50 disabled:cursor-not-allowed rounded-lg transition-colors cursor-pointer"
              >
                {isSendingTelegram ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>예배위원 방으로 전송 중...</span>
                  </>
                ) : (
                  <>
                    <Send className="w-4 h-4" />
                    <span>텔레그램 예배위원 방으로 바로 보내기</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleCopyCommitteeText}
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
                    <span>예배위원 텍스트 전체 복사하기</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Format Guide Card */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-900 dark:text-white">
              <FileText className="w-4 h-4 text-slate-500 dark:text-slate-400" />
              <span>예배위원 전송 안내</span>
            </div>

            <div className="p-3 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg font-mono-tabular text-xs text-slate-800 dark:text-slate-200 whitespace-pre-line">
              {`🔷 12:00pm 예배\n▪️ 찬양 : Joslin\n▪️ 사회 : Ernan\n▪️ 설교 : Miguel\n▪️ 기도 : Selina\n▪️ 송출 팀 : Daniel`}
            </div>

            <ul className="space-y-1.5 text-xs text-slate-600 dark:text-slate-400">
              <li>• Esdras 봇을 통해 예배위원 소주제방(#72)으로 바로 전송됩니다.</li>
              <li>• 여러 예배 시간대 카드를 추가하면 빈 줄로 구분해 한 번에 전송합니다.</li>
              <li>• 작성한 위원 명단과 배정표는 현재 브라우저에 자동 저장됩니다.</li>
            </ul>
          </div>
        </aside>
      </div>
    </div>
  );
}
