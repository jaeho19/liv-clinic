/**
 * 관리자 이벤트 화면의 「AI 상담 안내용 가격」 (스펙 2026-12-18 §5.3).
 * 환경은 `node`(jsdom 없음)라 react-dom/server 로 처음 그려지는 모습을 검사한다 — 붙여 넣은 줄을 나누는 일은 priceRows.test.ts 가 본다.
 */
import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import EventPriceRows, {
  draftAmount,
  draftProblems,
  draftsFromInputs,
  draftsToPayload,
  newPriceRowDraft,
  posterNoticeHeadline,
  type PosterNotice,
} from '../EventPriceRows';

const ROWS = [
  newPriceRowDraft({ labelKo: '(한정특가) 울쎄라피 프라임 300샷 + 온다리프팅 20kj', amountText: '1000000', benefitStack: 'ask', includes: ['ulthera.name'] }),
  newPriceRowDraft({ labelKo: '주름보톡스 3부위', amountText: '15만원', noteKo: '독일산' }),
  newPriceRowDraft({ labelKo: '금액을 아직 안 넣은 줄', amountText: '' }),
];

describe('입력 칸의 금액', () => {
  it('숫자만 · 만 원 꼴을 모두 읽는다. 읽지 못하면 null', () => {
    expect(draftAmount('1000000')).toBe(1_000_000);
    expect(draftAmount(' 15만원 ')).toBe(150_000);
    expect(draftAmount('19만 9천원')).toBe(199_000);
    expect(draftAmount('1,590,000원')).toBe(1_590_000);
    for (const bad of ['', '0', '상담 후', '300샷']) expect(draftAmount(bad), bad).toBeNull();
  });
});

describe('저장 전 확인과 저장 요청의 꼴', () => {
  it('이름이 비었거나 금액이 없는 줄을 번호와 함께 알려 준다', () => {
    expect(draftProblems(ROWS)).toEqual(['AI 안내용 가격 3번째 줄: 금액을 넣어 주세요.']);
    expect(draftProblems([newPriceRowDraft({ amountText: '1000' })])).toEqual(['AI 안내용 가격 1번째 줄: 구성 이름을 넣어 주세요.']);
    expect(draftProblems(ROWS.slice(0, 2))).toEqual([]);
  });

  it('저장 요청에는 금액을 원으로 바꿔 싣는다', () => {
    expect(draftsToPayload(ROWS.slice(0, 2))).toEqual([
      { labelKo: '(한정특가) 울쎄라피 프라임 300샷 + 온다리프팅 20kj', amount: 1_000_000, unit: 'fixed', benefitStack: 'ask', includes: ['ulthera.name'], noteKo: '' },
      { labelKo: '주름보톡스 3부위', amount: 150_000, unit: 'fixed', benefitStack: 'yes', includes: [], noteKo: '독일산' },
    ]);
  });
});

describe('화면', () => {
  const html = renderToStaticMarkup(<EventPriceRows rows={ROWS} onChange={() => {}} />);

  it('줄마다 이름 · 읽은 금액(부가세 별도) · 5% 선택이 보인다', () => {
    expect(html).toContain('AI 상담 안내용 가격 (선택)');
    expect(html).toContain('value="(한정특가) 울쎄라피 프라임 300샷 + 온다리프팅 20kj"');
    expect(html).toContain('1,000,000원 (부가세 별도)');
    expect(html).toContain('150,000원 (부가세 별도)');
    expect(html).toContain('채팅 예약 5% 할인');
    expect(html).toMatch(/<option value="ask" selected="">직원이 확인<\/option>/);
  });

  it('금액을 읽지 못한 줄에는 넣어 달라는 말이 보인다', () => {
    expect(html.match(/금액을 넣어 주세요/g)).toHaveLength(1);
  });

  it('함께 안내할 시술이 있으면 그 이름을, 없으면 직접 물을 때 안내한다고 적는다', () => {
    expect(html).toContain('손님이 울쎄라피 프라임 금액을 물으면 이 줄도 함께 안내합니다.');
    expect(html.match(/손님이 이벤트나 이 시술을 직접 물을 때 안내합니다\./g)).toHaveLength(2);
  });

  it('줄이 없으면 붙여 넣는 칸과 안내만 보인다. 읽는 중이면 그렇게 적는다', () => {
    const empty = renderToStaticMarkup(<EventPriceRows rows={[]} onChange={() => {}} loading />);
    expect(empty).toContain('표로 옮기기');
    expect(empty).toContain('저장해 둔 가격을 읽는 중입니다');
    expect(empty).not.toContain('삭제');
  });
});

describe('포스터에서 가격 읽기 (스펙 2026-12-18 §11)', () => {
  const input = (labelKo: string, amount: number) => ({ labelKo, amount, unit: 'fixed' as const, benefitStack: 'ask' as const, includes: ['ulthera.name'], noteKo: null });
  const summary = (over: Partial<PosterNotice['summary']> = {}): PosterNotice['summary'] => ({
    rows: [input('(한정특가) 울쎄라피 프라임 300샷', 1_000_000)],
    skipped: [],
    readImages: 4,
    failedImages: 0,
    ignoredImages: 0,
    vatIncluded: false,
    audience: null,
    ...over,
  });

  it('읽은 줄을 화면의 줄로 바꾼다', () => {
    const [d] = draftsFromInputs([input('(한정특가) 울쎄라피 프라임 300샷', 1_000_000)]);
    expect(d).toMatchObject({ labelKo: '(한정특가) 울쎄라피 프라임 300샷', amountText: '1000000', unit: 'fixed', benefitStack: 'ask', includes: ['ulthera.name'], noteKo: '' });
  });

  it('알림의 첫 줄: 저장까지 끝남 / 불러오기만 함 / 부가세 포함이라 저장 안 함 / 가격 없음 / 읽지 못함', () => {
    expect(posterNoticeHeadline({ summary: summary(), saved: true })).toContain('가격 1줄을 읽어 AI 상담 안내에 넣었습니다');
    expect(posterNoticeHeadline({ summary: summary(), saved: false })).toContain('[수정하기]를 눌러야 저장됩니다');
    expect(posterNoticeHeadline({ summary: summary({ vatIncluded: true }), saved: false })).toContain('부가세 포함 금액으로 적혀 있어 저장하지 않았습니다');
    expect(posterNoticeHeadline({ summary: summary({ rows: [] }), saved: false })).toContain('가격을 찾지 못했습니다');
    // 대상이 정해진 이벤트는 저장하지 않고 조건을 확인받는다
    const limited = posterNoticeHeadline({ summary: summary({ audience: '수험생' }), saved: false });
    expect(limited).toContain('「수험생」');
    expect(limited).toContain('저장하지 않았습니다');
    expect(limited).toContain('[수정하기]를 눌러야 저장됩니다');
    expect(posterNoticeHeadline({ summary: summary({ rows: [], failedImages: 4 }), saved: false })).toContain('포스터를 읽지 못했습니다');
  });

  it('대상이 정해진 이벤트의 알림은 확인이 필요한 색(노랑)으로 보인다', () => {
    const html = renderToStaticMarkup(<EventPriceRows rows={[]} onChange={() => {}} notice={{ saved: false, summary: summary({ audience: '수험생' }) }} />);
    expect(html).toContain('bg-amber-50');
    expect(html).not.toContain('bg-emerald-50');
  });

  it('단추는 넘겨받았을 때만 보이고, 읽는 중에는 눌리지 않는다', () => {
    expect(renderToStaticMarkup(<EventPriceRows rows={[]} onChange={() => {}} />)).not.toContain('포스터에서 가격 읽어 오기');
    expect(renderToStaticMarkup(<EventPriceRows rows={[]} onChange={() => {}} onReadPosters={() => {}} />)).toContain('포스터에서 가격 읽어 오기');
    const reading = renderToStaticMarkup(<EventPriceRows rows={[]} onChange={() => {}} onReadPosters={() => {}} reading />);
    expect(reading).toContain('포스터를 읽는 중입니다');
    expect(reading).toMatch(/<button[^>]*disabled=""[^>]*>포스터를 읽는 중입니다/);
  });

  it('넣지 않은 줄 · 읽지 못한 그림 · 한도를 넘은 그림을 알린다', () => {
    const html = renderToStaticMarkup(
      <EventPriceRows
        rows={[]}
        onChange={() => {}}
        notice={{
          saved: true,
          summary: summary({ skipped: [{ label: '주름보톡스 3부위', detail: '두 번 읽은 금액이 다릅니다: 150,000원 / 160,000원' }], failedImages: 1, ignoredImages: 2, readImages: 12 }),
        }}
      />
    );
    expect(html).toContain('아래 1줄은 두 번 읽은 결과가 달라 넣지 않았습니다');
    expect(html).toContain('주름보톡스 3부위 — 두 번 읽은 금액이 다릅니다: 150,000원 / 160,000원');
    expect(html).toContain('그림 1장은 읽지 못했습니다');
    expect(html).toContain('앞의 12장만 읽었습니다');
  });
});
