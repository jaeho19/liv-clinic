'use client';

import { useState } from 'react';
import { audienceNote, type PosterPriceInput } from '@/lib/events/posterPrices';
import type { PosterReadSummary } from '@/lib/events/posterClient';
import {
  defaultBenefitStack,
  deriveIncludes,
  INCLUDE_OPTIONS,
  parseKoreanAmount,
  parsePriceLines,
  PRICE_ROW_MAX,
  type BenefitStackInput,
  type PriceUnitInput,
} from '@/lib/events/priceRows';

// 관리자 이벤트 화면의 「AI 상담 안내용 가격」 (스펙 2026-12-18 chat-ai-staff-feedback §5.3).
// 포스터에 적은 구성과 금액을 한 줄씩 넣어 두면 채팅 AI 가 그 이벤트를 안내할 때 쓴다. 저장은 EventForm 이 이벤트와 함께 한다.

export interface PriceRowDraft {
  /** 화면에서만 쓰는 줄 번호 */
  key: string;
  labelKo: string;
  /** 입력 칸의 글자 — `1000000` · `100만원` 둘 다 받는다 */
  amountText: string;
  unit: PriceUnitInput;
  benefitStack: BenefitStackInput;
  includes: string[];
  noteKo: string;
}

let draftSeq = 0;
const nextKey = (): string => `row-${Date.now().toString(36)}-${draftSeq++}`;

export function newPriceRowDraft(patch: Partial<Omit<PriceRowDraft, 'key'>> = {}): PriceRowDraft {
  return { key: nextKey(), labelKo: '', amountText: '', unit: 'fixed', benefitStack: 'yes', includes: [], noteKo: '', ...patch };
}

/** 포스터에서 읽은 줄 → 화면의 줄 */
export function draftsFromInputs(rows: PosterPriceInput[]): PriceRowDraft[] {
  return rows.map((r) =>
    newPriceRowDraft({ labelKo: r.labelKo, amountText: String(r.amount), unit: r.unit, benefitStack: r.benefitStack, includes: r.includes, noteKo: r.noteKo ?? '' })
  );
}

/** 포스터를 읽은 결과의 알림 — saved 는 이미 저장까지 끝났는가 */
export interface PosterNotice {
  summary: PosterReadSummary;
  saved: boolean;
}

/** 알림의 첫 줄 */
export function posterNoticeHeadline(n: PosterNotice): string {
  const { rows, vatIncluded, readImages, failedImages, audience } = n.summary;
  if (rows.length === 0) {
    return failedImages >= readImages && readImages > 0
      ? '포스터를 읽지 못했습니다. 잠시 뒤 「포스터에서 가격 읽어 오기」를 다시 눌러 주세요.'
      : '포스터에서 가격을 찾지 못했습니다. 가격이 적힌 그림이 없으면 그대로 두셔도 됩니다.';
  }
  if (vatIncluded) {
    return `포스터에서 가격 ${rows.length}줄을 읽었지만, 부가세 포함 금액으로 적혀 있어 저장하지 않았습니다. 아래 금액을 부가세 별도 금액으로 고친 뒤 저장해 주세요.`;
  }
  if (audience) {
    return `포스터에서 가격 ${rows.length}줄을 불러왔습니다. 「${audience}」만 받는 이벤트로 보여 저장하지 않았습니다. 줄마다 조건 칸에 "${audienceNote(audience)}"을 넣어 두었으니, 맞는지 확인한 뒤 아래 [수정하기]를 눌러야 저장됩니다.`;
  }
  return n.saved
    ? `포스터에서 가격 ${rows.length}줄을 읽어 AI 상담 안내에 넣었습니다. 아래 표가 포스터와 같은지 한 번 봐 주세요. 틀린 곳은 고쳐서 다시 저장하면 됩니다.`
    : `포스터에서 가격 ${rows.length}줄을 불러왔습니다. 확인한 뒤 아래 [수정하기]를 눌러야 저장됩니다.`;
}

/** 입력 칸의 글자 → 원. 읽지 못하면 null */
export function draftAmount(text: string): number | null {
  const t = text.trim();
  if (/^\d{1,11}$/.test(t)) return Number(t) > 0 ? Number(t) : null;
  return parseKoreanAmount(t);
}

/** 저장 요청에 싣는 꼴 */
export function draftsToPayload(rows: PriceRowDraft[]) {
  return rows.map((r) => ({
    labelKo: r.labelKo,
    amount: draftAmount(r.amountText),
    unit: r.unit,
    benefitStack: r.benefitStack,
    includes: r.includes,
    noteKo: r.noteKo,
  }));
}

/** 저장 전에 고쳐야 할 줄 — 없으면 빈 목록 */
export function draftProblems(rows: PriceRowDraft[]): string[] {
  const problems: string[] = [];
  rows.forEach((r, i) => {
    if (!r.labelKo.trim()) problems.push(`AI 안내용 가격 ${i + 1}번째 줄: 구성 이름을 넣어 주세요.`);
    else if (draftAmount(r.amountText) === null) problems.push(`AI 안내용 가격 ${i + 1}번째 줄: 금액을 넣어 주세요.`);
  });
  return problems;
}

const STACK_LABEL: Record<BenefitStackInput, string> = {
  yes: '함께 적용',
  no: '적용 안 함',
  ask: '직원이 확인',
};

const inputClass = 'w-full px-2.5 py-1.5 border border-[#e5e5e5] rounded-md text-sm focus:outline-none focus:border-[#b4988d]';

interface Props {
  rows: PriceRowDraft[];
  onChange: (rows: PriceRowDraft[]) => void;
  /** 저장해 둔 줄을 읽는 중 */
  loading?: boolean;
  /** 「포스터에서 가격 읽어 오기」 — 저장된 이벤트에 그림이 있을 때만 넘긴다 */
  onReadPosters?: () => void;
  /** 포스터를 읽는 중 */
  reading?: boolean;
  /** 포스터를 읽은 결과 */
  notice?: PosterNotice | null;
}

export default function EventPriceRows({ rows, onChange, loading = false, onReadPosters, reading = false, notice = null }: Props) {
  const [pasted, setPasted] = useState('');
  const [skipped, setSkipped] = useState<string[]>([]);
  const [openIncludes, setOpenIncludes] = useState<string | null>(null);

  const update = (key: string, patch: Partial<PriceRowDraft>) => onChange(rows.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  const remove = (key: string) => onChange(rows.filter((r) => r.key !== key));
  const move = (index: number, by: -1 | 1) => {
    const to = index + by;
    if (to < 0 || to >= rows.length) return;
    const next = [...rows];
    [next[index], next[to]] = [next[to], next[index]];
    onChange(next);
  };

  const addPasted = () => {
    const parsed = parsePriceLines(pasted);
    const added = parsed.rows.map((r) =>
      newPriceRowDraft({
        labelKo: r.labelKo,
        amountText: String(r.amount),
        benefitStack: defaultBenefitStack(r.labelKo),
        includes: deriveIncludes(r.labelKo),
      })
    );
    onChange([...rows, ...added].slice(0, PRICE_ROW_MAX));
    setSkipped(parsed.skipped);
    if (added.length > 0) setPasted('');
  };

  const toggleInclude = (row: PriceRowDraft, prefix: string) =>
    update(row.key, { includes: row.includes.includes(prefix) ? row.includes.filter((p) => p !== prefix) : [...row.includes, prefix] });

  return (
    <div className="rounded-lg border border-[#e5e5e5] p-4 space-y-4">
      <div>
        <h3 className="text-sm font-medium text-[#575756]">AI 상담 안내용 가격 (선택)</h3>
        <p className="text-xs text-[#8a8a8a] mt-1 leading-relaxed">
          채팅 상담에서 AI가 이 이벤트를 안내할 때 쓰는 구성과 금액입니다. 포스터 그림을 올리고 저장하면 그림에서 자동으로 읽어 채웁니다(이 칸이 비어 있을 때).
          금액은 부가세 별도입니다. 이벤트가 발행되어 있고 기간 안일 때만 안내하며, 저장하고 5분쯤 뒤부터 반영됩니다.
        </p>
        {onReadPosters && (
          <button
            type="button"
            onClick={onReadPosters}
            disabled={reading}
            className="mt-2 px-3 py-1.5 text-xs border border-[#b4988d] text-[#6d4e42] rounded-md hover:bg-[#f6f6f6] disabled:opacity-50 cursor-pointer"
          >
            {reading ? '포스터를 읽는 중입니다…' : '포스터에서 가격 읽어 오기'}
          </button>
        )}
      </div>

      {notice && (
        <div
          className={`rounded-md px-3 py-2 text-xs leading-relaxed ${
            notice.summary.rows.length > 0 && !notice.summary.vatIncluded && !notice.summary.audience ? 'bg-emerald-50 text-emerald-800' : 'bg-amber-50 text-amber-800'
          }`}
        >
          <p>{posterNoticeHeadline(notice)}</p>
          {notice.summary.skipped.length > 0 && (
            <div className="mt-1.5 text-amber-800">
              <p>아래 {notice.summary.skipped.length}줄은 두 번 읽은 결과가 달라 넣지 않았습니다. 포스터를 보고 직접 넣어 주세요.</p>
              <ul className="list-disc pl-4 mt-0.5">
                {notice.summary.skipped.map((s, i) => (
                  <li key={`${s.label}-${i}`}>
                    {s.label} — {s.detail}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {notice.summary.rows.length > 0 && notice.summary.failedImages > 0 && <p className="mt-1 text-amber-800">그림 {notice.summary.failedImages}장은 읽지 못했습니다.</p>}
          {notice.summary.ignoredImages > 0 && <p className="mt-1 text-amber-800">그림이 많아 앞의 {notice.summary.readImages}장만 읽었습니다.</p>}
        </div>
      )}

      <div>
        <label className="block text-xs text-[#8a8a8a] mb-1">한 줄에 하나씩 붙여 넣기 (구성 이름 뒤에 금액)</label>
        <textarea
          value={pasted}
          onChange={(e) => setPasted(e.target.value)}
          rows={4}
          placeholder={'울쎄라피 프라임 300샷 + 온다리프팅 20kj 100만원\n리쥬란힐러 2cc + LDM 6분 + 수분팩 19만 9천원'}
          className={`${inputClass} font-mono text-xs`}
        />
        <div className="flex items-center gap-3 mt-1.5">
          <button
            type="button"
            onClick={addPasted}
            disabled={!pasted.trim()}
            className="px-3 py-1.5 text-xs border border-[#b4988d] text-[#6d4e42] rounded-md hover:bg-[#f6f6f6] disabled:opacity-40 cursor-pointer"
          >
            표로 옮기기
          </button>
          <button
            type="button"
            onClick={() => onChange([...rows, newPriceRowDraft()].slice(0, PRICE_ROW_MAX))}
            className="px-3 py-1.5 text-xs border border-[#e5e5e5] rounded-md hover:bg-[#f6f6f6] cursor-pointer"
          >
            빈 줄 추가
          </button>
        </div>
        {skipped.length > 0 && (
          <p className="text-xs text-amber-700 bg-amber-50 rounded-md px-3 py-2 mt-2 leading-relaxed">
            금액을 읽지 못한 줄 {skipped.length}개는 옮기지 않았습니다: {skipped.join(' / ')}
          </p>
        )}
      </div>

      {loading && <p className="text-xs text-[#8a8a8a]">저장해 둔 가격을 읽는 중입니다…</p>}

      {rows.length > 0 && (
        <div className="space-y-3">
          {rows.map((row, index) => {
            const amount = draftAmount(row.amountText);
            const includeNames = INCLUDE_OPTIONS.filter((o) => row.includes.includes(o.prefix)).map((o) => o.labelKo);
            return (
              <div key={row.key} className="rounded-md bg-[#fafafa] border border-[#eeeeee] p-3 space-y-2">
                <div className="flex gap-2 items-start">
                  <span className="text-xs text-[#b4b4b4] pt-2 w-5 shrink-0">{index + 1}</span>
                  <div className="flex-1 min-w-0">
                    <input
                      type="text"
                      value={row.labelKo}
                      onChange={(e) => update(row.key, { labelKo: e.target.value })}
                      placeholder="구성 이름 (예: 울쎄라피 프라임 300샷 + 온다리프팅 20kj)"
                      className={inputClass}
                    />
                  </div>
                  <div className="w-36 shrink-0">
                    <input
                      type="text"
                      inputMode="numeric"
                      value={row.amountText}
                      onChange={(e) => update(row.key, { amountText: e.target.value })}
                      placeholder="금액 (원)"
                      className={`${inputClass} text-right`}
                    />
                    <p className={`text-[11px] mt-0.5 text-right ${amount === null ? 'text-red-500' : 'text-[#8a8a8a]'}`}>
                      {amount === null ? '금액을 넣어 주세요' : `${amount.toLocaleString('ko-KR')}원 (부가세 별도)`}
                    </p>
                  </div>
                  <div className="flex flex-col gap-0.5 shrink-0">
                    <button type="button" onClick={() => move(index, -1)} disabled={index === 0} aria-label="위로" className="text-xs px-1.5 text-[#8a8a8a] disabled:opacity-30 cursor-pointer">
                      ▲
                    </button>
                    <button
                      type="button"
                      onClick={() => move(index, 1)}
                      disabled={index === rows.length - 1}
                      aria-label="아래로"
                      className="text-xs px-1.5 text-[#8a8a8a] disabled:opacity-30 cursor-pointer"
                    >
                      ▼
                    </button>
                  </div>
                  <button type="button" onClick={() => remove(row.key)} className="text-xs text-red-500 hover:underline pt-2 shrink-0 cursor-pointer">
                    삭제
                  </button>
                </div>

                <div className="flex flex-wrap gap-x-4 gap-y-2 pl-7 items-center text-xs text-[#575756]">
                  <label className="flex items-center gap-1.5">
                    채팅 예약 5% 할인
                    <select
                      value={row.benefitStack}
                      onChange={(e) => update(row.key, { benefitStack: e.target.value as BenefitStackInput })}
                      className="px-2 py-1 border border-[#e5e5e5] rounded-md text-xs bg-white"
                    >
                      {(Object.keys(STACK_LABEL) as BenefitStackInput[]).map((k) => (
                        <option key={k} value={k}>
                          {STACK_LABEL[k]}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="flex items-center gap-1.5">
                    <input
                      type="checkbox"
                      checked={row.unit === 'starting'}
                      onChange={(e) => update(row.key, { unit: e.target.checked ? 'starting' : 'fixed' })}
                      className="rounded border-[#e5e5e5]"
                    />
                    ‘~부터’ 금액
                  </label>
                  <label className="flex items-center gap-1.5 flex-1 min-w-[200px]">
                    조건
                    <input
                      type="text"
                      value={row.noteKo}
                      onChange={(e) => update(row.key, { noteKo: e.target.value })}
                      placeholder="예: 첫 방문 한정 (없으면 비워 두세요)"
                      className="flex-1 px-2 py-1 border border-[#e5e5e5] rounded-md text-xs"
                    />
                  </label>
                </div>

                <div className="pl-7 text-xs text-[#8a8a8a]">
                  {includeNames.length > 0 ? `손님이 ${includeNames.join(' · ')} 금액을 물으면 이 줄도 함께 안내합니다.` : '손님이 이벤트나 이 시술을 직접 물을 때 안내합니다.'}{' '}
                  <button
                    type="button"
                    onClick={() => setOpenIncludes(openIncludes === row.key ? null : row.key)}
                    className="text-[#6d4e42] underline underline-offset-2 cursor-pointer"
                  >
                    {openIncludes === row.key ? '닫기' : '고치기'}
                  </button>
                  {openIncludes === row.key && (
                    <div className="flex flex-wrap gap-1.5 mt-2">
                      {INCLUDE_OPTIONS.map((opt) => {
                        const on = row.includes.includes(opt.prefix);
                        return (
                          <button
                            key={opt.prefix}
                            type="button"
                            aria-pressed={on}
                            onClick={() => toggleInclude(row, opt.prefix)}
                            className={`px-2 py-1 rounded-full border text-[11px] cursor-pointer ${
                              on ? 'bg-[#b4988d] border-[#b4988d] text-white' : 'bg-white border-[#e5e5e5] text-[#575756]'
                            }`}
                          >
                            {opt.labelKo}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <p className="text-[11px] text-[#b4b4b4] leading-relaxed">
        ‘직원이 확인’으로 둔 줄은 손님이 5% 적용 금액을 물어도 AI가 계산하지 않고 직원 확인 목록에 올립니다. 손님 화면의 이름은 저장할 때 10개
        언어로 옮겨지므로 저장에 30초쯤 걸릴 수 있습니다.
      </p>
    </div>
  );
}
