'use client';

/**
 * 새 문의 빠른 입력.
 * 처음 연락이 왔을 때 아는 것만 한 번에 적는다. 나머지(예약, 내원, 결제, 노쇼, 후속 연락)는
 * 저장한 뒤 그 줄의 단추로 이어 적는다. 규칙은 src/lib/inflow/quickEntry.ts 에 있다.
 */
import { useMemo, useState } from 'react';
import Link from 'next/link';
import type { createClient } from '@/lib/supabase-browser';
import { AGENCY_PRESETS, INFLOW_CHANNELS, INFLOW_CHANNEL_LABELS, type InflowChannel } from '@/types/admin';
import {
  PATIENT_ORIGINS,
  TREATMENT_TAGS,
  TREATMENT_TAG_LABELS,
  type PatientOrigin,
} from '@/lib/inflow/taxonomy';
import { buildQuickLead, deriveOrigin } from '@/lib/inflow/quickEntry';
import type { StaffListStatus } from '@/hooks/useStaffList';
import SeenPicker, { EMPTY_SEEN, type SeenValue } from './SeenPicker';

const CHIP = 'min-h-[36px] px-3 text-xs rounded-full border transition-colors cursor-pointer';
const CHIP_OFF = 'border-[#e5e5e5] text-[#575756] hover:bg-[#f6f6f6]';
const CHIP_ON = 'bg-[#6d4e42] text-white border-[#6d4e42]';
const INPUT = 'h-9 px-3 text-sm border border-[#e5e5e5] rounded-lg outline-none focus:border-[#b4988d]';

const LAST_STAFF_KEY = 'inflow_last_manager';
/** 빠른 입력에서는 손님을 내국인과 외국인으로 부른다 (통계 화면의 국내, 해외와 같은 값) */
const GUEST_LABELS: Record<PatientOrigin, string> = { domestic: '내국인', foreign: '외국인' };
/** 「다른 곳」을 골라 이름을 직접 적는 상태 */
const OTHER_AGENCY = '__other__';

function readLast(): string {
  if (typeof window === 'undefined') return '';
  try {
    return localStorage.getItem(LAST_STAFF_KEY) ?? '';
  } catch {
    return '';
  }
}

interface Props {
  supabase: ReturnType<typeof createClient>;
  /** 연락일 (보고 있는 날짜) */
  date: string;
  /** 담당자 단추로 보일 직원 이름 (설정 > 직원 관리의 명단) */
  staffNames: string[];
  staffStatus: StaffListStatus;
  /** 직원 명단에 이름을 더한다. 잘되면 null, 아니면 화면에 보일 말 */
  onAddStaff: (name: string) => Promise<string | null>;
  /** 전에 적힌 에이전시 이름 (많이 쓴 순서) */
  agencyOptions: string[];
  onSaved: () => void;
}

export default function QuickEntry({
  supabase,
  date,
  staffNames,
  staffStatus,
  onAddStaff,
  agencyOptions,
  onSaved,
}: Props) {
  const [channel, setChannel] = useState<InflowChannel>('wechat');
  const [ident, setIdent] = useState('');
  const [agencyChoice, setAgencyChoice] = useState('');
  const [agencyText, setAgencyText] = useState('');
  const [seen, setSeen] = useState<SeenValue>(EMPTY_SEEN);
  const [originOverride, setOriginOverride] = useState<PatientOrigin | null>(null);
  const [tags, setTags] = useState<string[]>([]);
  // 이 기기에서 마지막으로 고른 담당자 (직원이 같은 계정을 함께 써서 로그인으로는 알 수 없다).
  // 이 부품은 자료를 불러온 뒤 브라우저에서만 그려지므로 처음 값으로 바로 읽는다.
  const [pickedManager, setManager] = useState(() => readLast());
  const [newStaff, setNewStaff] = useState('');
  const [addingStaff, setAddingStaff] = useState(false);
  const [staffError, setStaffError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ kind: 'error' | 'done'; text: string } | null>(null);

  const agency = agencyChoice === OTHER_AGENCY ? agencyText.trim() : agencyChoice;
  const agencies = useMemo(
    () => Array.from(new Set<string>([...AGENCY_PRESETS, ...agencyOptions])).slice(0, 5),
    [agencyOptions]
  );
  // 명단에서 지운 직원이 이 기기에 마지막 담당자로 남아 있으면 쓰지 않는다
  const manager = staffNames.includes(pickedManager) ? pickedManager : '';
  const auto = deriveOrigin(channel, agency || null);
  const origin = originOverride ?? auto.origin;

  const pickOrigin = (o: PatientOrigin) => {
    setOriginOverride(o);
    if (o === 'domestic') {
      // 에이전시로 오는 손님은 외국인뿐이라 내국인이면 에이전시를 비우고 묻지 않는다
      setAgencyChoice('');
      setAgencyText('');
    }
  };

  const addStaff = async () => {
    const name = newStaff.trim().replace(/\s+/g, ' ');
    if (!name || addingStaff) return;
    setAddingStaff(true);
    const failed = await onAddStaff(name);
    setAddingStaff(false);
    setStaffError(failed);
    if (failed) return;
    setManager(name);
    setNewStaff('');
  };

  const save = async () => {
    const built = buildQuickLead({
      contactDate: date,
      channel,
      ident,
      agency: agency || null,
      seen: seen.seen,
      status: seen.status,
      originOverride,
      tags,
      manager: manager || null,
    });
    if (!built.ok) {
      setMessage({ kind: 'error', text: built.message });
      return;
    }
    setSaving(true);
    const { error } = await supabase.from('inflow_leads').insert(built.payload);
    setSaving(false);
    if (error) {
      setMessage({ kind: 'error', text: '저장하지 못했습니다. 잠시 뒤에 다시 눌러 주세요.' });
      return;
    }
    if (manager) localStorage.setItem(LAST_STAFF_KEY, manager);
    // 문의 수단과 담당자는 그대로 두고 나머지만 비운다 (같은 수단의 문의를 이어 적는 일이 많다)
    setIdent('');
    setAgencyChoice('');
    setAgencyText('');
    setSeen(EMPTY_SEEN);
    setOriginOverride(null);
    setTags([]);
    setMessage({ kind: 'done', text: '저장했습니다. 아래 목록에서 예약과 내원을 이어 적을 수 있습니다.' });
    onSaved();
  };

  return (
    <section className="bg-white rounded-xl border border-[#e5e5e5] p-4 mb-4" aria-label="새 문의 빠른 입력">
      <h3 className="font-bold text-sm text-[#6d4e42] mb-3">새 문의 빠른 입력</h3>

      <div className="space-y-3">
        <Row label="문의 수단">
          {INFLOW_CHANNELS.map((c) => (
            <button
              key={c}
              type="button"
              aria-pressed={channel === c}
              onClick={() => setChannel(c)}
              className={`${CHIP} ${channel === c ? CHIP_ON : CHIP_OFF}`}
            >
              {INFLOW_CHANNEL_LABELS[c]}
            </button>
          ))}
        </Row>

        <Row label="이름이나 ID">
          <input
            type="text"
            value={ident}
            onChange={(e) => setIdent(e.target.value)}
            placeholder="이름, 메신저 ID, 전화 가운데 아는 것"
            aria-label="이름이나 ID"
            className={`${INPUT} w-full max-w-xs`}
          />
        </Row>

        <Row label="손님 구분">
          {PATIENT_ORIGINS.map((o) => (
            <button
              key={o}
              type="button"
              aria-pressed={origin === o}
              onClick={() => pickOrigin(o)}
              className={`${CHIP} ${origin === o ? CHIP_ON : CHIP_OFF}`}
            >
              {GUEST_LABELS[o]}
            </button>
          ))}
          {!originOverride && auto.origin && (
            <span className="text-xs text-[#8a8a8a] self-center">
              {auto.certain ? '자동으로 골랐습니다' : '자동으로 골랐습니다. 다르면 눌러서 바꿉니다'}
            </span>
          )}
        </Row>

        {origin === 'foreign' && (
          <Row label="에이전시">
            <button
              type="button"
              aria-pressed={agencyChoice === ''}
              onClick={() => setAgencyChoice('')}
              className={`${CHIP} ${agencyChoice === '' ? CHIP_ON : CHIP_OFF}`}
            >
              없음
            </button>
            {agencies.map((a) => (
              <button
                key={a}
                type="button"
                aria-pressed={agencyChoice === a}
                onClick={() => setAgencyChoice(a)}
                className={`${CHIP} ${agencyChoice === a ? CHIP_ON : CHIP_OFF}`}
              >
                {a}
              </button>
            ))}
            <button
              type="button"
              aria-pressed={agencyChoice === OTHER_AGENCY}
              onClick={() => setAgencyChoice(OTHER_AGENCY)}
              className={`${CHIP} border-dashed ${agencyChoice === OTHER_AGENCY ? CHIP_ON : CHIP_OFF}`}
            >
              다른 곳
            </button>
            {agencyChoice === OTHER_AGENCY && (
              <input
                type="text"
                value={agencyText}
                onChange={(e) => setAgencyText(e.target.value)}
                placeholder="에이전시 이름"
                aria-label="에이전시 이름"
                className={`${INPUT} w-40`}
              />
            )}
          </Row>
        )}

        <Row label="어디서 보셨나요" hint={agency ? undefined : '처음 본 곳부터, 여러 곳'}>
          {agency ? (
            <p className="text-xs text-[#8a8a8a] py-2">
              에이전시가 있어 묻지 않습니다. 유입 경로는 해외 대행사({agency})로 들어갑니다.
            </p>
          ) : (
            <SeenPicker value={seen} onChange={setSeen} />
          )}
        </Row>

        <Row label="관심 시술" hint="여러 개">
          {TREATMENT_TAGS.map((t) => {
            const on = tags.includes(t);
            return (
              <button
                key={t}
                type="button"
                aria-pressed={on}
                onClick={() => setTags(on ? tags.filter((x) => x !== t) : [...tags, t])}
                className={`${CHIP} ${on ? 'bg-[#b4988d] text-white border-[#b4988d]' : CHIP_OFF}`}
              >
                {TREATMENT_TAG_LABELS[t]}
              </button>
            );
          })}
        </Row>

        <Row label="담당자">
          {staffStatus === 'error' && (
            <span className="text-xs text-red-600">
              직원 명단을 불러오지 못했습니다. 담당자 없이도 저장할 수 있습니다.
            </span>
          )}
          {staffNames.map((n) => (
            <button
              key={n}
              type="button"
              aria-pressed={manager === n}
              onClick={() => setManager(manager === n ? '' : n)}
              className={`${CHIP} ${manager === n ? CHIP_ON : CHIP_OFF}`}
            >
              {n}
            </button>
          ))}
          <input
            type="text"
            value={newStaff}
            onChange={(e) => setNewStaff(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                addStaff();
              }
            }}
            placeholder="이름 추가"
            aria-label="담당자 이름 추가"
            className={`${INPUT} w-28`}
          />
          <button type="button" onClick={addStaff} disabled={addingStaff} className={`${CHIP} ${CHIP_OFF}`}>
            추가
          </button>
          <Link href="/admin/settings?tab=staff" className="text-xs text-[#8a8a8a] underline underline-offset-2 px-1 py-2">
            직원 명단 고치기
          </Link>
          {staffError && (
            <span role="alert" className="text-xs text-red-600">
              {staffError}
            </span>
          )}
        </Row>
      </div>

      <div className="flex flex-wrap items-center gap-3 mt-4">
        <button
          type="button"
          onClick={save}
          disabled={saving}
          className="min-h-[40px] px-5 text-sm bg-[#b4988d] text-white rounded-lg hover:bg-[#a08474] transition-colors cursor-pointer disabled:opacity-60"
        >
          {saving ? '저장 중...' : '저장'}
        </button>
        {message && (
          <p role="status" className={`text-xs ${message.kind === 'error' ? 'text-red-600' : 'text-emerald-700'}`}>
            {message.text}
          </p>
        )}
      </div>
    </section>
  );
}

function Row({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-[7.5rem_1fr] gap-1.5 sm:gap-3">
      <div className="text-xs text-[#8a8a8a] sm:pt-2.5">
        {label}
        {hint && <span className="block text-[11px]">{hint}</span>}
      </div>
      <div className="flex flex-wrap items-center gap-1.5">{children}</div>
    </div>
  );
}
