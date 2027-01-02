'use client';

/**
 * 일일 입력 목록의 문의 한 줄.
 * 예약, 내원, 결제, 노쇼, 후속 연락을 줄에서 바로 누른다.
 * - 「예약」은 오기로 한 날을 묻는다. 누른 날은 reserved_on 에 따로 남는다.
 * - 「결제」는 금액을 묻는다(건너뛸 수 있다).
 * - 유입 경로를 모르는 문의에는 「경로 묻기」가 붙고 예약이나 내원을 누를 때 한 번 더 묻는다.
 */
import { useState } from 'react';
import type { createClient } from '@/lib/supabase-browser';
import {
  INFLOW_CHANNEL_COLORS,
  getInflowChannelLabel,
  type InflowChannel,
  type InflowLeadRow,
  type InflowLeadUpdate,
} from '@/types/admin';
import { LEAD_OUTCOME_LABELS, type LeadOutcome } from '@/lib/inflow/taxonomy';
import { derivePathFields, needsPathAsk, PATH_REQUIRED_MESSAGE } from '@/lib/inflow/quickEntry';
import { getSeenPlaceLabel } from '@/lib/inflow/seenPlaces';
import SeenPicker, { EMPTY_SEEN, type SeenValue } from './SeenPicker';
import { formatMD, todayStr } from './dateUtil';

// 리브 CRM 이 상담 신청의 결과를 옮겨 둔 것(050, src/lib/crm/inflowResults.ts). 예약 · 내원 · 노쇼 · 취소만 CRM 이 채우고 결제는 채우지 않는다.
const CRM_STATE_KO: Record<string, string> = { waiting: '대기', held: '가예약', confirmed: '예약 확정', visited: '내원', no_show: '노쇼', canceled: '취소' };
function crmChipText(state: string, visitAt: string | null): string {
  const when = visitAt && /^\d{4}-(\d{2})-(\d{2}) (\d{2}:\d{2})$/.exec(visitAt);
  return `CRM ${CRM_STATE_KO[state] ?? state}${when ? ` ${Number(when[1])}/${Number(when[2])} ${when[3]}` : ''}`;
}

const CHIP = 'min-h-[32px] px-3 text-xs rounded-full border transition-colors cursor-pointer';
const CHIP_OFF = 'border-[#e5e5e5] text-[#8a8a8a] hover:bg-[#f6f6f6]';
const SMALL_BTN = 'min-h-[32px] px-2.5 text-xs border border-[#e5e5e5] rounded-lg hover:bg-[#f6f6f6] transition-colors cursor-pointer';
const INPUT = 'h-8 px-2 text-sm border border-[#e5e5e5] rounded-lg outline-none focus:border-[#b4988d]';

type Panel = 'reserve' | 'pay' | 'path' | null;

interface Props {
  lead: InflowLeadRow;
  supabase: ReturnType<typeof createClient>;
  showDate: boolean;
  onChanged: () => void;
  onEdit: () => void;
  onDelete: () => void;
}

export default function LeadRowCard({ lead, supabase, showDate, onChanged, onEdit, onDelete }: Props) {
  const [busy, setBusy] = useState(false);
  const [panel, setPanel] = useState<Panel>(null);
  const [error, setError] = useState<string | null>(null);
  const [visitDay, setVisitDay] = useState(todayStr());
  const [amount, setAmount] = useState('');
  const [seen, setSeen] = useState<SeenValue>(EMPTY_SEEN);

  const askPath = needsPathAsk(lead);
  const followups = lead.followup_count ?? 0;
  const touchPath = lead.touch_path ?? [];

  const update = async (patch: InflowLeadUpdate): Promise<boolean> => {
    setBusy(true);
    const { error: e } = await supabase.from('inflow_leads').update(patch).eq('id', lead.id);
    setBusy(false);
    if (e) {
      setError('저장하지 못했습니다. 다시 눌러 주세요.');
      return false;
    }
    setError(null);
    onChanged();
    return true;
  };

  /** 예약이나 내원을 누른 뒤: 경로를 모르는 문의면 이어서 묻는다 */
  const afterStage = () => setPanel(askPath ? 'path' : null);

  const onReserve = () => {
    if (lead.reserved) {
      void update({ reserved: false, reserved_date: null, reserved_on: null });
      return;
    }
    setVisitDay(todayStr());
    setPanel(panel === 'reserve' ? null : 'reserve');
  };
  const confirmReserve = async () => {
    if (!visitDay) return;
    if (await update({ reserved: true, reserved_date: visitDay, reserved_on: todayStr() })) afterStage();
  };

  const onVisit = async () => {
    if (lead.visited) {
      void update({ visited: false, visited_date: null });
      return;
    }
    const today = todayStr();
    const patch: InflowLeadUpdate = { visited: true, visited_date: lead.visited_date ?? today };
    // 워크인이 아닌데 예약 표시가 없으면 함께 표시한다 (내원만 있고 예약이 없는 어긋남을 막는다)
    if (!lead.reserved && lead.channel !== 'walk_in') {
      patch.reserved = true;
      patch.reserved_date = lead.reserved_date ?? today;
      patch.reserved_on = lead.reserved_on ?? today;
    }
    if (lead.outcome === 'no_show') patch.outcome = null;
    if (await update(patch)) afterStage();
  };

  const onPay = () => {
    if (lead.paid) {
      void update({ paid: false, paid_date: null, paid_amount_krw: null });
      return;
    }
    setAmount('');
    setPanel(panel === 'pay' ? null : 'pay');
  };
  const confirmPay = async (withAmount: boolean) => {
    const n = Number(amount);
    if (withAmount && (amount.trim() === '' || !Number.isFinite(n) || n < 0)) {
      setError('금액을 숫자로 적거나 「건너뛰기」를 눌러 주세요.');
      return;
    }
    if (await update({ paid: true, paid_date: lead.paid_date ?? todayStr(), paid_amount_krw: withAmount ? Math.round(n) : null })) {
      setPanel(null);
    }
  };

  const onNoShow = () => void update({ outcome: lead.outcome === 'no_show' ? null : 'no_show' });

  const onFollowup = (delta: 1 | -1) => {
    const next = Math.max(0, followups + delta);
    void update({
      followup_count: next,
      last_followup_date: delta === 1 ? todayStr() : next === 0 ? null : lead.last_followup_date,
    });
  };

  const savePath = async () => {
    const fields = derivePathFields({ agency: lead.agency, ...seen });
    if (!fields) {
      setError(PATH_REQUIRED_MESSAGE);
      return;
    }
    if (await update(fields)) {
      setSeen(EMPTY_SEEN);
      setPanel(null);
    }
  };

  const channelColor = INFLOW_CHANNEL_COLORS[lead.channel as InflowChannel] ?? 'bg-gray-300';
  const ident = lead.name || lead.wechat_id || lead.kakao_id || lead.phone || '(이름 없음)';
  const pathText =
    touchPath.length > 0
      ? `본 곳: ${touchPath.map(getSeenPlaceLabel).join(lead.touch_order_known === false ? ', ' : ' → ')}${lead.touch_order_known === false ? ' (순서 모름)' : ''}`
      : lead.path_status === 'unknown'
        ? '유입 경로: 손님이 모름'
        : null;

  return (
    <div className={`p-3 lg:p-4 ${busy ? 'opacity-50' : ''}`}>
      <div className="flex flex-wrap items-center gap-2 mb-2">
        <span className={`text-[11px] px-2 py-0.5 rounded-full text-white ${channelColor}`}>
          {getInflowChannelLabel(lead.channel)}
        </span>
        {lead.agency && (
          <span className="text-[11px] px-2 py-0.5 rounded-full bg-rose-100 text-rose-600">{lead.agency}</span>
        )}
        <span
          className={`text-[11px] px-2 py-0.5 rounded-full ${
            lead.is_returning ? 'bg-purple-100 text-purple-600' : 'bg-gray-100 text-gray-500'
          }`}
        >
          {lead.is_returning ? '재진' : '신규'}
        </span>
        <span className="font-medium text-sm text-[#6d4e42]">{ident}</span>
        {lead.treatment && <span className="text-xs text-[#8a8a8a]">· {lead.treatment}</span>}
        {showDate && <span className="text-xs text-[#8a8a8a]">· 연락 {formatMD(lead.contact_date)}</span>}
        {pathText && <span className="text-xs text-[#8a8a8a]">· {pathText}</span>}
        {askPath && (
          <button
            type="button"
            onClick={() => setPanel(panel === 'path' ? null : 'path')}
            className="min-h-[28px] px-2.5 text-[11px] rounded-full border border-amber-400 bg-amber-50 text-amber-800 cursor-pointer hover:bg-amber-100"
          >
            경로 묻기
          </button>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={onReserve}
          aria-pressed={lead.reserved}
          className={`${CHIP} ${lead.reserved ? 'bg-amber-500 text-white border-amber-500' : CHIP_OFF}`}
        >
          {lead.reserved ? `예약 ✓ ${lead.reserved_date ? formatMD(lead.reserved_date) : ''}` : '예약'}
        </button>
        <button
          type="button"
          onClick={onVisit}
          aria-pressed={lead.visited}
          className={`${CHIP} ${lead.visited ? 'bg-emerald-500 text-white border-emerald-500' : CHIP_OFF}`}
        >
          {lead.visited ? `내원 ✓ ${lead.visited_date ? formatMD(lead.visited_date) : ''}` : '내원'}
        </button>
        <button
          type="button"
          onClick={onPay}
          aria-pressed={!!lead.paid}
          className={`${CHIP} ${lead.paid ? 'bg-purple-500 text-white border-purple-500' : CHIP_OFF}`}
        >
          {lead.paid
            ? `결제 ✓ ${lead.paid_date ? formatMD(lead.paid_date) : ''}${lead.paid_amount_krw != null ? ` ${lead.paid_amount_krw.toLocaleString('ko-KR')}원` : ''}`
            : '결제'}
        </button>
        <button
          type="button"
          onClick={onNoShow}
          aria-pressed={lead.outcome === 'no_show'}
          className={`${CHIP} ${lead.outcome === 'no_show' ? 'bg-red-500 text-white border-red-500' : CHIP_OFF}`}
        >
          {lead.outcome === 'no_show' ? '노쇼 ✓' : '노쇼'}
        </button>
        <button
          type="button"
          onClick={() => onFollowup(1)}
          className={`${CHIP} ${followups > 0 ? 'bg-sky-600 text-white border-sky-600' : CHIP_OFF}`}
          title="후속 연락을 한 번 할 때마다 누릅니다"
        >
          {followups > 0
            ? `후속 연락 ${followups}번${lead.last_followup_date ? ` ${formatMD(lead.last_followup_date)}` : ''}`
            : '후속 연락'}
        </button>
        {followups > 0 && (
          <button type="button" onClick={() => onFollowup(-1)} className={SMALL_BTN} aria-label="후속 연락 한 번 빼기">
            한 번 빼기
          </button>
        )}
        {lead.outcome && lead.outcome !== 'no_show' && (
          <span className="text-[11px] px-2 py-0.5 rounded-full bg-red-50 text-red-600">
            {LEAD_OUTCOME_LABELS[lead.outcome as LeadOutcome] ?? lead.outcome}
          </span>
        )}
        {lead.crm_state && (
          <span
            className="text-[11px] px-2 py-0.5 rounded-full bg-sky-50 text-sky-700"
            title="리브 CRM 이 자동으로 채운 예약 · 내원 · 노쇼 · 취소입니다(결제는 채우지 않습니다)"
          >
            {crmChipText(lead.crm_state, lead.crm_visit_at)}
          </span>
        )}
        <div className="flex-1" />
        {lead.note && <span className="text-xs text-[#8a8a8a] truncate max-w-[40%]">{lead.note}</span>}
        <button type="button" onClick={onEdit} className={SMALL_BTN}>
          수정
        </button>
        <button
          type="button"
          onClick={onDelete}
          className="min-h-[32px] px-2.5 text-xs border border-red-200 text-red-500 rounded-lg hover:bg-red-50 transition-colors cursor-pointer"
        >
          삭제
        </button>
      </div>

      {panel === 'reserve' && (
        <div className="mt-3 flex flex-wrap items-center gap-2 bg-[#faf8f7] border border-[#ebe7e4] rounded-lg p-3">
          <label className="text-xs text-[#575756]" htmlFor={`visit-${lead.id}`}>
            오기로 한 날
          </label>
          <input
            id={`visit-${lead.id}`}
            type="date"
            value={visitDay}
            onChange={(e) => setVisitDay(e.target.value)}
            className={INPUT}
          />
          <button type="button" onClick={confirmReserve} className="min-h-[32px] px-3 text-xs bg-[#b4988d] text-white rounded-lg cursor-pointer hover:bg-[#a08474]">
            예약으로 표시
          </button>
          <button type="button" onClick={() => setPanel(null)} className={SMALL_BTN}>
            닫기
          </button>
        </div>
      )}

      {panel === 'pay' && (
        <div className="mt-3 flex flex-wrap items-center gap-2 bg-[#faf8f7] border border-[#ebe7e4] rounded-lg p-3">
          <label className="text-xs text-[#575756]" htmlFor={`amount-${lead.id}`}>
            결제금액(원)
          </label>
          <input
            id={`amount-${lead.id}`}
            type="number"
            min={0}
            step={10000}
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className={`${INPUT} w-36`}
          />
          <button type="button" onClick={() => confirmPay(true)} className="min-h-[32px] px-3 text-xs bg-[#b4988d] text-white rounded-lg cursor-pointer hover:bg-[#a08474]">
            저장
          </button>
          <button type="button" onClick={() => confirmPay(false)} className={SMALL_BTN}>
            건너뛰기
          </button>
          <button type="button" onClick={() => setPanel(null)} className={SMALL_BTN}>
            닫기
          </button>
        </div>
      )}

      {panel === 'path' && (
        <div className="mt-3 bg-amber-50/60 border border-amber-200 rounded-lg p-3">
          <p className="text-xs text-[#575756] mb-2">어디서 보고 오셨는지 여쭤보고, 처음 본 곳부터 눌러 주세요.</p>
          <SeenPicker value={seen} onChange={setSeen} />
          <div className="flex gap-2 mt-3">
            <button type="button" onClick={savePath} className="min-h-[32px] px-3 text-xs bg-[#b4988d] text-white rounded-lg cursor-pointer hover:bg-[#a08474]">
              저장
            </button>
            <button type="button" onClick={() => setPanel(null)} className={SMALL_BTN}>
              나중에
            </button>
          </div>
        </div>
      )}

      {error && (
        <p role="alert" className="mt-2 text-xs text-red-600">
          {error}
        </p>
      )}
    </div>
  );
}
