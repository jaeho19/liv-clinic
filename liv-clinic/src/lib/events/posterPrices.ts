import { defaultBenefitStack, deriveIncludes, parseKoreanAmount, type BenefitStackInput, type PriceRowInput } from './priceRows';

// 이벤트 포스터 그림에서 가격 줄 읽기 (스펙 2026-12-18 chat-ai-staff-feedback §11). 순수 함수 — 모델 호출은 posterPrices.server.ts.
// 모델이 낸 것을 그대로 믿지 않는다. 틀린 금액이 손님에게 나가지 않도록 두 가지를 본다:
//   1. 줄마다 포스터에 적힌 금액 글자("19만 9천원")를 프로그램이 다시 읽어, 모델이 낸 숫자와 같은지
//   2. 같은 그림을 두 번 읽혀, 두 결과에 모두 있는 줄만 (금액 · 이름 속 숫자가 같고 이름이 거의 같은 줄)
// 어긋난 줄은 넣지 않고 화면에 알린다 — 그 줄만 직원이 손으로 넣는다.
// 대상이 정해진 이벤트(수험생 등)로 읽히면 줄마다 조건에 그 대상을 적는다 — 저장은 직원이 확인한 뒤에 한다(posterClient.ts).

export interface PosterRow {
  /** 그 줄이 든 상자의 제목(「속건조 탈출 프로젝트」). 없으면 null */
  section: string | null;
  /** 포스터에 적힌 구성 이름 그대로 */
  label: string;
  /** 이름과 따로 적힌 구성(「자가세안 + 레이저 + … + 모델링」). 이름이 곧 구성이면 null */
  detail: string | null;
  /** 수량이 다른 두 번째 금액의 표시("2병" · "1시린지"). 없으면 null */
  variant: string | null;
  /** 포스터에 적힌 금액 글자 */
  amountText: string;
  /** 원(포스터에 적힌 대로 — 부가세 별도인지는 vat 로 본다) */
  amount: number;
  /** 구성 아래 괄호로 적힌 추가 선택 줄 */
  addon: boolean;
  /** 추가 선택 줄이 달린 구성의 이름 */
  parent: string | null;
}

export type PosterVat = 'excluded' | 'included' | 'unknown';

export interface PosterRejected {
  label: string;
  amountText: string;
  reason: string;
}

export interface PosterRead {
  rows: PosterRow[];
  /** 금액 글자와 숫자가 어긋나 버린 줄 */
  rejected: PosterRejected[];
  vat: PosterVat;
  /** 이 금액을 받는 대상이 정해져 있으면 그 대상(「수험생」). 누구나 받으면 null */
  audience: string | null;
}

const LABEL_MAX = 240;
const SECTION_MAX = 60;
const ROWS_MAX = 60;
const AUDIENCE_MAX = 30;

// NFKC: 로마 숫자 「Ⅱ」 · 전각 글자처럼 읽을 때마다 달라지는 호환 글자를 보통 글자로 맞춘다
const flat = (v: unknown, max: number): string =>
  typeof v === 'string' ? Array.from(v.normalize('NFKC').replace(/\s+/g, ' ').trim()).slice(0, max).join('') : '';

/** 모델이 낸 JSON 을 읽는다. JSON 이 아니거나 rows 가 목록이 아니면 null. */
export function parsePosterRead(content: string): PosterRead | null {
  let json: unknown;
  try {
    json = JSON.parse(content);
  } catch {
    return null;
  }
  const o = (json && typeof json === 'object' && !Array.isArray(json) ? json : null) as Record<string, unknown> | null;
  if (!o || !Array.isArray(o.rows)) return null;
  const rows: PosterRow[] = [];
  const rejected: PosterRejected[] = [];
  for (const item of o.rows.slice(0, ROWS_MAX)) {
    if (!item || typeof item !== 'object') continue;
    const r = item as Record<string, unknown>;
    const label = flat(r.label, LABEL_MAX);
    if (!label) continue;
    const amountText = flat(r.amount_text, 40);
    const amount = typeof r.amount_krw === 'number' ? r.amount_krw : Number.NaN;
    // 포스터에 적힌 금액 글자를 프로그램이 다시 읽는다 — 모델이 숫자로 옮기다 틀린 줄을 여기서 거른다
    if (!Number.isSafeInteger(amount) || parseKoreanAmount(amountText) !== amount) {
      rejected.push({ label, amountText, reason: '금액을 다시 읽은 값이 다릅니다' });
      continue;
    }
    rows.push({
      section: flat(r.section, SECTION_MAX) || null,
      label,
      detail: flat(r.detail, LABEL_MAX) || null,
      variant: flat(r.variant, 20) || null,
      amountText,
      amount,
      addon: r.addon === true,
      parent: flat(r.parent, LABEL_MAX) || null,
    });
  }
  const vat: PosterVat = o.vat === 'excluded' || o.vat === 'included' ? o.vat : 'unknown';
  return { rows, rejected, vat, audience: flat(o.audience, AUDIENCE_MAX) || null };
}

const QUANTITY_RE = /^(\d+)\s*(병|시린지|바이알|cc|회|줄|샷|부위)$/i;

/** 수량이 다른 두 번째 금액의 이름 — `쥬베룩볼륨 1병 …` + `2병` → `쥬베룩볼륨 2병 …`. 이름에 그 단위의 "1"이 없으면 괄호로 붙인다 */
function withVariant(label: string, variant: string | null): string {
  if (!variant) return label;
  const m = QUANTITY_RE.exec(variant.trim());
  if (m) {
    const one = new RegExp(`(^|[^\\d.])1\\s*${m[2]}`, 'gi');
    const hits = label.match(one)?.length ?? 0;
    if (hits === 1) return Number(m[1]) === 1 ? label : label.replace(one, (_all, before: string) => `${before}${m[1]}${m[2]}`);
  }
  return `${label} (${variant.trim()})`;
}

/** 상자 제목을 뺀 이름 — 추가 선택 줄은 어느 구성에 더하는 것인지까지, 이름과 구성이 따로 적힌 프로그램은 `이름 (횟수): 구성` */
function bareLabel(row: PosterRow): string {
  if (row.addon) return `추가 선택: ${row.label}${row.parent ? ` (${row.parent} 구성에 추가할 때)` : ''}`;
  const name = withVariant(row.label, row.variant);
  return row.detail ? `${name}: ${row.detail}` : name;
}

/** 저장할 한국어 이름 — `[상자 제목] 구성`. 대괄호는 직원과 AI가 줄을 알아보는 데 쓰고 손님에게 보이는 이름에서는 빠진다 */
export function posterRowLabel(row: PosterRow): string {
  const bare = bareLabel(row);
  return row.section ? `[${row.section}] ${bare}` : bare;
}

const norm = (s: string): string => s.replace(/\s+/g, '').toLowerCase();
const numbersOf = (s: string): string => (s.match(/\d+(?:\.\d+)?/g) ?? []).join(',');

/** 글자 두 개씩 묶은 조각이 얼마나 겹치는가(0~1) — 한두 글자 다른 이름을 같은 줄로 알아본다 */
function similarity(a: string, b: string): number {
  if (a === b) return 1;
  if (a.length < 2 || b.length < 2) return 0;
  const grams = (s: string) => {
    const m = new Map<string, number>();
    for (let i = 0; i < s.length - 1; i++) m.set(s.slice(i, i + 2), (m.get(s.slice(i, i + 2)) ?? 0) + 1);
    return m;
  };
  const ga = grams(a);
  const gb = grams(b);
  let shared = 0;
  for (const [g, n] of ga) shared += Math.min(n, gb.get(g) ?? 0);
  return (2 * shared) / (a.length - 1 + (b.length - 1));
}

const SAME_LABEL_MIN = 0.85;

// 샷 수 · 용량 같은 이름 속 숫자는 꼭 같아야 한다 — 300샷과 600샷은 다른 구성이다
const sameText = (a: string, b: string): boolean => numbersOf(a) === numbersOf(b) && similarity(a, b) >= SAME_LABEL_MIN;

/** 금액과 이름(수량 · 횟수까지)이 같은 줄인가 — 따로 적힌 구성은 보지 않는다. 긴 구성이 같다고 이름이 다른 줄을 같은 줄로 보면 안 된다 */
function sameName(a: PosterRow, b: PosterRow): boolean {
  if (a.amount !== b.amount || a.addon !== b.addon) return false;
  const nameOf = (r: PosterRow): string => norm(bareLabel({ ...r, parent: null, detail: null }));
  return sameText(nameOf(a), nameOf(b));
}

/** 따로 적힌 구성도 같은가 — 둘 다 없으면 같다 */
function sameDetail(a: PosterRow, b: PosterRow): boolean {
  if (a.detail === null || b.detail === null) return a.detail === b.detail;
  return sameText(norm(a.detail), norm(b.detail));
}

export interface PosterDisagreed {
  /** 상자 제목을 뺀 이름 */
  label: string;
  amount: number;
}

/**
 * 같은 그림을 두 번 읽은 결과 가운데 양쪽에 모두 있는 줄만 받는다. 이름이 조금 다르면 첫 번째 읽은 이름을 쓴다.
 * 한쪽에만 있거나 금액 · 이름 속 숫자가 다른 줄은 disagreed 로 돌려준다(넣지 않는다).
 * 이름 · 횟수 · 금액은 같은데 따로 적힌 구성만 어긋난 줄은 구성을 빼고 받는다 — 두 번 모두 본 것만 남긴다.
 */
export function mergePosterReads(a: PosterRow[], b: PosterRow[]): { rows: PosterRow[]; disagreed: PosterDisagreed[] } {
  const used = new Set<number>();
  const rows: PosterRow[] = [];
  const disagreed: PosterDisagreed[] = [];
  const brief = (r: PosterRow): PosterDisagreed => ({ label: bareLabel({ ...r, parent: null, detail: null }), amount: r.amount });
  for (const row of a) {
    let at = b.findIndex((other, i) => !used.has(i) && sameName(row, other) && sameDetail(row, other));
    let accepted = row;
    if (at < 0) {
      // 이름은 같은데 구성만 어긋났다 — 구성을 빼고 받는다
      at = b.findIndex((other, i) => !used.has(i) && sameName(row, other));
      accepted = { ...row, detail: null };
    }
    if (at < 0) {
      disagreed.push(brief(row));
      continue;
    }
    used.add(at);
    rows.push(accepted);
  }
  b.forEach((other, i) => {
    if (!used.has(i)) disagreed.push(brief(other));
  });
  return { rows, disagreed };
}

/** 여러 장을 합칠 때 — 다른 그림에 같은 줄(이름 · 금액)이 또 나오면 한 번만 넣는다(대표 포스터가 갤러리의 요약일 때) */
export function dedupePosterRows(rows: PosterRow[]): PosterRow[] {
  const seen = new Set<string>();
  return rows.filter((r) => {
    const key = `${norm(bareLabel({ ...r, parent: null }))}|${r.amount}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export type PosterPriceInput = Omit<PriceRowInput, 'sortOrder'>;

/** 조건 칸에 적을 글 — `수험생` → `수험생 대상` */
export function audienceNote(audience: string): string {
  const t = audience.replace(/\s+/g, ' ').trim();
  return /대상$/.test(t) ? t : `${t} 대상`;
}

/**
 * 대상이 정해진 이벤트의 줄 — 조건에 대상을 적고(이미 적힌 조건은 그대로) 채팅 예약 5%는 '직원이 확인'으로 둔다.
 * 그 대상이 아닌 손님에게 이 금액이나 겹친 할인을 확정해 안내하지 않게 하려는 기본값이다. 직원이 화면에서 고칠 수 있다.
 */
export function applyAudience<T extends { benefitStack: BenefitStackInput; noteKo: string | null }>(rows: T[], audience: string | null | undefined): T[] {
  if (!audience) return rows;
  const note = audienceNote(audience);
  return rows.map((r) => ({ ...r, benefitStack: 'ask', noteKo: r.noteKo || note }));
}

/**
 * 읽은 줄 → 저장할 줄. 함께 안내할 시술과 채팅 예약 5%의 기본값은 관리자 화면의 붙여 넣기와 같은 규칙이다 —
 * 5%는 그 줄에 `(한정특가)`가 붙었을 때만 '직원이 확인'(상자 제목에 든 한정특가로는 정하지 않는다).
 * audience 를 주면 대상이 정해진 이벤트의 줄로 만든다(applyAudience).
 */
export function posterRowsToInputs(rows: PosterRow[], opts: { audience?: string | null } = {}): PosterPriceInput[] {
  const inputs = rows.map((row): PosterPriceInput => {
    const labelKo = posterRowLabel(row);
    return {
      labelKo,
      amount: row.amount,
      unit: 'fixed',
      benefitStack: defaultBenefitStack(labelKo),
      includes: row.addon ? [] : deriveIncludes(labelKo),
      noteKo: null,
    };
  });
  return applyAudience(inputs, opts.audience);
}
