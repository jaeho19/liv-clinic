/**
 * 유입 통계 빠른 입력 화면 부품의 정적 모습.
 *
 * 환경은 `node`(jsdom 없음)라 react-dom/server 로 마크업을 만들어 본다.
 * 누른 뒤의 규칙(에이전시 자동 채움, 빈칸 저장 불가, 누른 순서)은 src/lib/inflow/__tests__/quickEntry.test.ts 가 맡는다.
 */
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import type { ComponentProps } from 'react';
import SeenPicker from '../SeenPicker';
import QuickEntry from '../QuickEntry';
import LeadRowCard from '../LeadRowCard';
import DayClose from '../DayClose';
import InflowReportTab from '../InflowReportTab';
import { SEEN_PLACES } from '@/lib/inflow/seenPlaces';
import type { InflowLeadRow } from '@/types/admin';

type Supabase = ComponentProps<typeof QuickEntry>['supabase'];
const supabase = {} as Supabase;
const noop = () => {};

const lead = (p: Partial<InflowLeadRow> = {}): InflowLeadRow =>
  ({
    id: 'lead-1',
    contact_date: '2027-01-02',
    channel: 'kakao',
    agency: null,
    is_returning: false,
    name: '시험 손님',
    reserved: false,
    reserved_date: null,
    visited: false,
    visited_date: null,
    paid: false,
    paid_date: null,
    paid_amount_krw: null,
    outcome: null,
    channel_category: null,
    touch_path: [],
    touch_order_known: true,
    path_status: null,
    followup_count: 0,
    last_followup_date: null,
    ...p,
  }) as InflowLeadRow;

const row = (p: Partial<InflowLeadRow> = {}) =>
  renderToStaticMarkup(
    <LeadRowCard lead={lead(p)} supabase={supabase} showDate={false} onChanged={noop} onEdit={noop} onDelete={noop} />
  );

/** 마크업의 단추가 모두 type="button" 인지 (폼 안에 들어가도 제출 단추가 되지 않게) */
const allButtonsTyped = (html: string) => (html.match(/<button/g) ?? []).length === (html.match(/<button type="button"/g) ?? []).length;

describe('SeenPicker', () => {
  it('선택지를 모두 보이고 사유 두 가지와 순서 모름을 함께 둔다', () => {
    const html = renderToStaticMarkup(<SeenPicker value={{ seen: [], orderKnown: true, status: null }} onChange={noop} />);
    for (const p of SEEN_PLACES) expect(html).toContain(p.label);
    expect(html).toContain('아직 못 물어봄');
    expect(html).toContain('손님이 모름');
    expect(html).toContain('순서 모름');
    expect(allButtonsTyped(html)).toBe(true);
  });

  it('맨 처음 누른 곳에 「처음」, 그다음부터는 번호가 붙는다', () => {
    const html = renderToStaticMarkup(
      <SeenPicker value={{ seen: ['instagram', 'homepage'], orderKnown: true, status: null }} onChange={noop} />
    );
    expect(html).toMatch(/처음<\/span>인스타그램/);
    expect(html).toMatch(/>2<\/span>홈페이지/);
  });

  it('순서 모름이면 번호를 붙이지 않는다', () => {
    const html = renderToStaticMarkup(
      <SeenPicker value={{ seen: ['instagram', 'homepage'], orderKnown: false, status: null }} onChange={noop} />
    );
    expect(html).not.toContain('처음</span>');
  });
});

describe('QuickEntry', () => {
  const html = renderToStaticMarkup(
    <QuickEntry supabase={supabase} date="2027-01-02" managerOptions={['김']} agencyOptions={['바이올렛', '핵사컴퍼니']} onSaved={noop} />
  );

  it('문의 수단, 에이전시, 본 곳, 관심 시술, 담당자를 한 번에 적는다', () => {
    for (const text of ['새 문의 빠른 입력', '문의 수단', '이름이나 ID', '에이전시', '어디서 보셨나요', '국내 해외 구분', '관심 시술', '담당자']) {
      expect(html).toContain(text);
    }
    expect(html).toContain('바이올렛');
    expect(html).toContain('핵사컴퍼니');
  });

  it('단추는 모두 type="button" 이다', () => {
    expect(allButtonsTyped(html)).toBe(true);
  });
});

describe('LeadRowCard', () => {
  it('유입 경로를 모르는 문의에는 「경로 묻기」가 붙는다', () => {
    expect(row()).toContain('경로 묻기');
    expect(row({ path_status: 'not_asked' })).toContain('경로 묻기');
  });

  it('에이전시 문의, 경로가 적힌 문의, 손님이 모르는 문의에는 붙지 않는다', () => {
    expect(row({ agency: '바이올렛' })).not.toContain('경로 묻기');
    expect(row({ channel_category: 'referral' })).not.toContain('경로 묻기');
    expect(row({ path_status: 'unknown' })).not.toContain('경로 묻기');
    expect(row({ path_status: 'unknown' })).toContain('손님이 모름');
  });

  it('본 곳을 누른 순서대로 보여 준다', () => {
    expect(row({ channel_category: 'instagram', touch_path: ['instagram', 'homepage'], path_status: 'known' })).toContain(
      '본 곳: 인스타그램 → 홈페이지'
    );
    expect(row({ touch_path: ['instagram', 'homepage'], touch_order_known: false, path_status: 'known' })).toContain(
      '본 곳: 인스타그램, 홈페이지 (순서 모름)'
    );
  });

  it('줄에서 예약, 내원, 결제, 노쇼, 후속 연락을 바로 누른다', () => {
    const html = row();
    for (const text of ['예약', '내원', '결제', '노쇼', '후속 연락']) expect(html).toContain(`>${text}</button>`);
    expect(allButtonsTyped(html)).toBe(true);
  });

  it('결제금액과 후속 연락 횟수를 줄에 보여 준다', () => {
    const html = row({ paid: true, paid_date: '2027-01-02', paid_amount_krw: 490000, followup_count: 2, last_followup_date: '2027-01-02' });
    expect(html).toContain('490,000원');
    expect(html).toContain('후속 연락 2번');
    expect(html).toContain('한 번 빼기');
  });

  it('새 열이 아직 없는 자료(060 적용 전)로도 그려진다', () => {
    const old = lead();
    const bare = { ...old } as Record<string, unknown>;
    for (const k of ['touch_path', 'touch_order_known', 'path_status', 'followup_count', 'last_followup_date', 'reserved_on']) delete bare[k];
    const html = renderToStaticMarkup(
      <LeadRowCard lead={bare as unknown as InflowLeadRow} supabase={supabase} showDate onChanged={noop} onEdit={noop} onDelete={noop} />
    );
    expect(html).toContain('시험 손님');
    expect(html).toContain('경로 묻기');
  });
});

describe('DayClose', () => {
  it('신규 문의는 자동으로 들어가고 전체 손님 숫자 여섯 칸을 적는다', () => {
    const html = renderToStaticMarkup(<DayClose supabase={supabase} date="2027-01-02" newCount={3} row={null} onSaved={noop} />);
    expect(html).toContain('1월 2일 (토) 하루 마감');
    expect(html).toContain('그날 적은 문의 수, 자동');
    for (const text of ['예약', '예약 노쇼', '내원', '결제', '미결제', '후속 연락']) expect(html).toContain(`>${text}</label>`);
    expect((html.match(/<input/g) ?? []).length).toBe(6);
    expect(html).toContain('아직 마감하지 않았습니다');
  });

  it('마감한 날은 적어 둔 값으로 시작한다', () => {
    const html = renderToStaticMarkup(
      <DayClose
        supabase={supabase}
        date="2026-12-14"
        newCount={4}
        row={{ day: '2026-12-14', reserved: 12, no_show: 1, visited: 10, paid: 9, unpaid: 0, followup: 0, closed_at: '2026-12-14T09:00:00Z' }}
        onSaved={noop}
      />
    );
    expect(html).toContain('value="12"');
    expect(html).toContain('value="0"');
    expect(html).toContain('마감함');
  });
});

describe('InflowReportTab', () => {
  it('문의도 마감도 없으면 빈 안내를 보인다', () => {
    const html = renderToStaticMarkup(<InflowReportTab leads={[]} counts={[]} />);
    expect(html).toContain('이 기간에는 적힌 문의와 마감한 날이 없습니다');
    expect(html).toContain('표 복사');
    expect(html).toContain('엑셀 받기');
  });
});
