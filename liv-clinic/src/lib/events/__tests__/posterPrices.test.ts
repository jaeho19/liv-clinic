import { describe, it, expect } from 'vitest';
import { audienceNote, dedupePosterRows, mergePosterReads, parsePosterRead, posterRowLabel, posterRowsToInputs, type PosterRow } from '../posterPrices';
import { defaultBenefitStack, deriveIncludes } from '../priceRows';

// 이벤트 포스터에서 가격 줄 읽기 (스펙 2026-12-18 §11) — 모델이 낸 것을 그대로 믿지 않는다.
//   1. 줄마다 포스터에 적힌 금액 글자(amount_text)를 프로그램이 다시 읽어 숫자(amount_krw)와 같은지 본다
//   2. 같은 그림을 두 번 읽혀 두 결과가 같은 줄만 받는다

const row = (over: Partial<PosterRow> = {}): PosterRow => ({
  section: '속건조 탈출 프로젝트',
  label: '리쥬란힐러 2cc + LDM 6분 + 수분팩',
  detail: null,
  variant: null,
  amountText: '19만 9천원',
  amount: 199_000,
  addon: false,
  parent: null,
  ...over,
});
const raw = (rows: unknown[], vat = 'excluded') => JSON.stringify({ rows, vat });
const RAW_ROW = { section: '속건조 탈출 프로젝트', label: '리쥬란힐러 2cc + LDM 6분 + 수분팩', variant: null, amount_text: '19만 9천원', amount_krw: 199000, addon: false, parent: null };

describe('parsePosterRead — 모델 출력 읽기', () => {
  it('줄을 읽고 부가세 표기를 돌려준다', () => {
    expect(parsePosterRead(raw([RAW_ROW]))).toEqual({ rows: [row()], rejected: [], vat: 'excluded', audience: null });
    expect(parsePosterRead(raw([], 'weird'))).toEqual({ rows: [], rejected: [], vat: 'unknown', audience: null });
  });

  it('이름과 따로 적힌 구성(detail), 대상이 정해진 이벤트(audience)를 읽는다. 로마 숫자 같은 호환 글자는 보통 글자로 바꾼다', () => {
    const program = { section: null, label: '홍조 주사피부염 프로그램', detail: '자가세안 + 레이저 (클라리티Ⅱ 3가지 모드) + LED', variant: '5회', amount_text: '70만원', amount_krw: 700000, addon: false, parent: null };
    const read = parsePosterRead(JSON.stringify({ rows: [program], vat: 'excluded', audience: ' 수험생 ' }))!;
    expect(read.rows[0]).toMatchObject({ label: '홍조 주사피부염 프로그램', detail: '자가세안 + 레이저 (클라리티II 3가지 모드) + LED', variant: '5회', amount: 700_000 });
    expect(read.audience).toBe('수험생');
    expect(parsePosterRead(JSON.stringify({ rows: [], vat: 'unknown', audience: 123 }))!.audience).toBeNull();
  });

  it('적힌 금액 글자를 다시 읽은 값과 숫자가 다르면 그 줄을 버린다 — 모델이 숫자를 잘못 옮긴 것이다', () => {
    const read = parsePosterRead(raw([RAW_ROW, { ...RAW_ROW, label: '틀린 줄', amount_krw: 190000 }, { ...RAW_ROW, label: '금액 글자 없음', amount_text: '상담 후' }]))!;
    expect(read.rows).toHaveLength(1);
    expect(read.rejected).toEqual([
      { label: '틀린 줄', amountText: '19만 9천원', reason: '금액을 다시 읽은 값이 다릅니다' },
      { label: '금액 글자 없음', amountText: '상담 후', reason: '금액을 다시 읽은 값이 다릅니다' },
    ]);
  });

  it('이름이 없거나 꼴이 틀린 줄은 버린다. JSON 이 아니면 null', () => {
    expect(parsePosterRead(raw([{ ...RAW_ROW, label: '  ' }, 'x', null]))!.rows).toEqual([]);
    expect(parsePosterRead('not json')).toBeNull();
    expect(parsePosterRead('{"rows":"x"}')).toBeNull();
  });
});

describe('posterRowLabel — 저장할 한국어 이름', () => {
  it('상자 제목은 대괄호로 앞에 붙인다(손님에게 보이는 이름에서는 빠진다). 제목이 없으면 이름만', () => {
    expect(posterRowLabel(row())).toBe('[속건조 탈출 프로젝트] 리쥬란힐러 2cc + LDM 6분 + 수분팩');
    expect(posterRowLabel(row({ section: null }))).toBe('리쥬란힐러 2cc + LDM 6분 + 수분팩');
    expect(posterRowLabel(row({ section: '올킬~! 색소지우개', label: '피코토닝 + 클라리티' }))).toBe('[올킬~! 색소지우개] 피코토닝 + 클라리티');
  });

  it('수량이 다른 두 번째 금액: 이름에 그 단위의 "1"이 있으면 수량을 바꾸고, 없으면 괄호로 붙인다', () => {
    expect(posterRowLabel(row({ section: null, label: '쥬베룩볼륨 1병 + LDM 6분 + LED', variant: '2병' }))).toBe('쥬베룩볼륨 2병 + LDM 6분 + LED');
    expect(posterRowLabel(row({ section: null, label: '리투오 1시린지 + LDM 6분 + LED', variant: '2시린지' }))).toBe('리투오 2시린지 + LDM 6분 + LED');
    expect(posterRowLabel(row({ section: null, label: '힐로웨이브 2cc + LDM 6분 + 수분팩', variant: '1시린지' }))).toBe('힐로웨이브 2cc + LDM 6분 + 수분팩 (1시린지)');
    expect(posterRowLabel(row({ section: null, label: '힐로웨이브 2cc + LDM 6분 + 수분팩', variant: '2시린지' }))).toBe('힐로웨이브 2cc + LDM 6분 + 수분팩 (2시린지)');
    // 같은 수량이면 그대로
    expect(posterRowLabel(row({ section: null, label: '스컬트라 1병 + LED', variant: '1병' }))).toBe('스컬트라 1병 + LED');
  });

  it('이름과 구성이 따로 적힌 프로그램: `이름 (횟수): 구성`', () => {
    const program = row({ section: null, label: '홍조 주사피부염 프로그램', detail: '자가세안 + 레이저 (클라리티II 3가지 모드) + LED + 모델링', variant: '5회', amountText: '70만원', amount: 700_000 });
    expect(posterRowLabel(program)).toBe('홍조 주사피부염 프로그램 (5회): 자가세안 + 레이저 (클라리티II 3가지 모드) + LED + 모델링');
    expect(posterRowLabel({ ...program, variant: null })).toBe('홍조 주사피부염 프로그램: 자가세안 + 레이저 (클라리티II 3가지 모드) + LED + 모델링');
  });

  it('추가 선택 줄: 어느 구성에 더하는 것인지 적는다', () => {
    expect(posterRowLabel(row({ section: null, label: '울쎄라 100샷 추가', addon: true, parent: '울쎄라피 프라임 300샷 + 온다리프팅 60kj + 진정팩' }))).toBe(
      '추가 선택: 울쎄라 100샷 추가 (울쎄라피 프라임 300샷 + 온다리프팅 60kj + 진정팩 구성에 추가할 때)'
    );
    expect(posterRowLabel(row({ label: '스킨보톡스 추가', addon: true, parent: null }))).toBe('[속건조 탈출 프로젝트] 추가 선택: 스킨보톡스 추가');
  });
});

describe('mergePosterReads — 두 번 읽어 같은 줄만 받는다', () => {
  it('두 결과가 같으면 모두 받는다', () => {
    const a = [row(), row({ label: '리쥬란hb 2cc + LDM 6분 + 수분팩', amountText: '29만 9천원', amount: 299_000 })];
    expect(mergePosterReads(a, [...a].reverse())).toEqual({ rows: a, disagreed: [] });
  });

  it('띄어쓰기 · 한 글자 차이(포스터의 오타를 한쪽이 고쳐 읽음)는 같은 줄로 본다 — 첫 번째 읽은 이름을 쓴다', () => {
    const a = [row({ label: '덴서티 알파팁 300샷 + 온다리프팅 30kj + 주름보톡스 3부위(국산) + LDM', amountText: '100만원', amount: 1_000_000 })];
    const b = [row({ label: '텐서티 알파팁 300샷 + 온다리프팅 30kj + 주름보톡스 3부위 (국산) + LDM', amountText: '100만원', amount: 1_000_000 })];
    expect(mergePosterReads(a, b)).toEqual({ rows: a, disagreed: [] });
  });

  it('금액이 다르거나, 이름 속 숫자(샷 수 · 용량)가 다르거나, 한쪽에만 있는 줄은 받지 않고 따로 알린다', () => {
    const shared = row();
    const a = [shared, row({ label: '울쎄라피 프라임 300샷', amountText: '100만원', amount: 1_000_000 }), row({ label: '써마지 600샷', amountText: '250만원', amount: 2_500_000 })];
    const b = [shared, row({ label: '울쎄라피 프라임 300샷', amountText: '110만원', amount: 1_100_000 }), row({ label: '써마지 900샷', amountText: '250만원', amount: 2_500_000 }), row({ label: '한쪽에만 있는 줄', amountText: '5만원', amount: 50_000 })];
    const merged = mergePosterReads(a, b);
    expect(merged.rows).toEqual([shared]);
    expect(merged.disagreed.map((d) => `${d.label} ${d.amount}`)).toEqual([
      '울쎄라피 프라임 300샷 1000000',
      '써마지 600샷 2500000',
      '울쎄라피 프라임 300샷 1100000',
      '써마지 900샷 2500000',
      '한쪽에만 있는 줄 50000',
    ]);
  });

  it('이름과 구성이 따로 적힌 프로그램: 두 번 모두 같으면 구성까지 받는다', () => {
    const program = (over: Partial<PosterRow> = {}) =>
      row({ section: null, label: '홍조 주사피부염 프로그램', detail: '자가세안 + 레이저 (클라리티II 3가지 모드) + LED + 모델링', variant: '5회', amountText: '70만원', amount: 700_000, ...over });
    const a = [program(), program({ variant: '10회', amountText: '120만원', amount: 1_200_000 })];
    const b = [program({ detail: '자가세안 + 레이저(클라리티II 3가지 모드) + LED + 모델링' }), program({ variant: '10회', amountText: '120만원', amount: 1_200_000 })];
    expect(mergePosterReads(a, b)).toEqual({ rows: a, disagreed: [] });
  });

  it('이름 · 횟수 · 금액은 같은데 구성만 어긋나면(한쪽에 없거나 다르게 읽음) 구성을 빼고 이름만 받는다', () => {
    const program = (over: Partial<PosterRow> = {}) => row({ section: null, label: '리프팅 관리 프로그램', detail: '자가세안 + 마취크림 10분 + 레이저 + LED', variant: '5회', amountText: '70만원', amount: 700_000, ...over });
    expect(mergePosterReads([program()], [program({ detail: null })])).toEqual({ rows: [program({ detail: null })], disagreed: [] });
    expect(mergePosterReads([program({ detail: null })], [program()])).toEqual({ rows: [program({ detail: null })], disagreed: [] });
    expect(mergePosterReads([program()], [program({ detail: '자가세안 + 마취크림 20분 + 레이저 + LED' })])).toEqual({ rows: [program({ detail: null })], disagreed: [] });
    // 이름이 다르면 구성이 같아도 받지 않는다
    expect(mergePosterReads([program()], [program({ label: '기미 잡티 프로그램' })]).rows).toEqual([]);
    // 횟수가 다르면 다른 줄이다
    expect(mergePosterReads([program()], [program({ variant: '10회' })]).rows).toEqual([]);
  });

  it('같은 이름 · 같은 금액이 두 번 나오면 두 번 다 맞아야 한다', () => {
    const a = [row(), row()];
    expect(mergePosterReads(a, [row()]).rows).toHaveLength(1);
    expect(mergePosterReads(a, [row()]).disagreed).toHaveLength(1);
  });
});

describe('dedupePosterRows · posterRowsToInputs — 여러 장을 합쳐 저장할 줄로', () => {
  it('다른 그림에 같은 줄(이름 · 금액)이 또 나오면 한 번만 넣는다', () => {
    expect(dedupePosterRows([row(), row({ section: '다른 제목' }), row({ amount: 200_000, amountText: '20만원' })])).toHaveLength(2);
  });

  it('5% 겹침은 그 줄에 (한정특가)가 붙었을 때만 직원 확인 — 상자 제목에 든 한정특가로는 정하지 않는다', () => {
    const inputs = posterRowsToInputs([
      row({ section: 'LIV 한정특가 리프팅', label: '(한정특가) 울쎄라피 프라임 300샷 + 온다리프팅 20kj', amountText: '100만원', amount: 1_000_000 }),
      row({ section: 'LIV 한정특가 리프팅', label: '울쎄라피 프라임 400샷 + 온다리프팅 80kj + LDM', amountText: '200만원', amount: 2_000_000 }),
    ]);
    expect(inputs).toEqual([
      { labelKo: '[LIV 한정특가 리프팅] (한정특가) 울쎄라피 프라임 300샷 + 온다리프팅 20kj', amount: 1_000_000, unit: 'fixed', benefitStack: 'ask', includes: ['ulthera.name'], noteKo: null },
      { labelKo: '[LIV 한정특가 리프팅] 울쎄라피 프라임 400샷 + 온다리프팅 80kj + LDM', amount: 2_000_000, unit: 'fixed', benefitStack: 'yes', includes: ['ulthera.name'], noteKo: null },
    ]);
  });

  it('대상이 정해진 이벤트(수험생 등): 줄마다 조건에 대상을 적고, 5%는 직원 확인으로 둔다', () => {
    const rows = [row({ section: null, label: '주름보톡스', amountText: '1만 5천원', amount: 15_000 })];
    expect(posterRowsToInputs(rows, { audience: '수험생' })).toEqual([{ labelKo: '주름보톡스', amount: 15_000, unit: 'fixed', benefitStack: 'ask', includes: [], noteKo: '수험생 대상' }]);
    expect(posterRowsToInputs(rows, { audience: null })[0]).toMatchObject({ benefitStack: 'yes', noteKo: null });
    expect(audienceNote('수험생 대상')).toBe('수험생 대상');
    expect(audienceNote(' 첫 방문 고객 ')).toBe('첫 방문 고객 대상');
  });

  it('추가 선택 줄에는 함께 안내할 시술을 달지 않는다', () => {
    const [addon] = posterRowsToInputs([row({ section: null, label: '울쎄라 100샷 추가', addon: true, parent: '울쎄라피 프라임 300샷', amountText: '35만원', amount: 350_000 })]);
    expect(addon.includes).toEqual([]);
  });
});

describe('priceRows 의 기본값 — 포스터 글자에 맞춘 보완', () => {
  it('defaultBenefitStack 은 맨 앞 [상자 제목]을 빼고 본다', () => {
    expect(defaultBenefitStack('[LIV 한정특가 리프팅] 울쎄라피 프라임 400샷')).toBe('yes');
    expect(defaultBenefitStack('[LIV 한정특가 리프팅] (한정특가) 울쎄라피 프라임 300샷')).toBe('ask');
    expect(defaultBenefitStack('(한정특가) 바디온다 100kj')).toBe('ask');
  });

  it('자갈턱 보톡스(턱끝)는 윤곽 보톡스(사각턱)로 잇지 않는다 — 수험생이벤트 포스터에서 본 것', () => {
    expect(deriveIncludes('턱끝필러 + 자갈턱보톡스')).toEqual([]);
    expect(deriveIncludes('온다리프팅 60kj + 턱보톡스')).toEqual(['botox.botoxContour']);
  });

  it('포스터의 "텐서티"(덴서티의 오타)도 덴서티로 잇는다', () => {
    expect(deriveIncludes('텐서티 알파팁 300샷 + 온다리프팅 30kj')).toEqual(['density.alphaTip']);
  });
});
