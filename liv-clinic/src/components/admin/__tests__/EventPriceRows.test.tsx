/**
 * 관리자 이벤트 화면의 「AI 상담 안내용 가격」 (스펙 2026-12-18 §5.3).
 * 환경은 `node`(jsdom 없음)라 react-dom/server 로 처음 그려지는 모습을 검사한다 — 붙여 넣은 줄을 나누는 일은 priceRows.test.ts 가 본다.
 */
import { describe, it, expect } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import EventPriceRows, { draftAmount, draftProblems, draftsToPayload, newPriceRowDraft } from '../EventPriceRows';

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
