# AI 검색 노출 개선(한국어 중심) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 구글 AI 모드·ChatGPT·네이버 AI 브리핑의 답에 「리브성형외과」라는 이름이 근거와 함께 나오도록, 홈페이지 원문(자바스크립트 없이 받는 HTML)에 빠진 사실을 채우고 이름·수치 표기를 하나로 맞춘다.

**Architecture:** 화면 모양은 거의 그대로 두고 서버 HTML에 들어가는 글자를 늘린다. 접힌 내용은 이미 있는 `CollapsibleContent`(항상 렌더, 닫히면 숨김)로 바꾸고, 새 문구는 번역 JSON에 키를 늘리지 않고 TS 사전이나 한국어 전용 페이지로 넣는다. 과제마다 `ai-search-acceptance.mjs`(리포 루트)의 해당 묶음이 FAIL → PASS로 바뀌는 것으로 끝을 확인한다.

**Tech Stack:** Next.js 16.1.1(App Router, Turbopack), next-intl 4.6, React 19, Tailwind 4, Supabase, Vitest 4(node 환경, `renderToStaticMarkup`), Netlify. 새 npm 패키지는 넣지 않는다.

**근거 문서:** 진단과 근거 캡처는 https://claude.ai/artifact/TWzXwyZkXUa9M25qfWevag (원본 `docs/01-plan/features/ai-search-visibility-2026-12.plan.html`). 문제 번호 F1~F11, 조치 번호 A0~A10·C1~C7은 그 문서와 같다.

## Global Constraints

- 모든 npm 명령은 `D:\dev\LIV_homepage\liv-clinic`에서 실행한다. 점검 스크립트·스크린숏은 상위 `D:\dev\LIV_homepage\`에 둔다.
- TLS 프록시: 빌드 `NEXT_TURBOPACK_EXPERIMENTAL_USE_SYSTEM_TLS_CERTS=1`, Node fetch·pg `NODE_TLS_REJECT_UNAUTHORIZED=0`, curl `-k`.
- **번역 JSON(`src/messages/*.json`)에 키를 추가·삭제하지 않는다.** 값만 고치고, 고칠 때는 `scripts/_i18n-work/apply-value-edits.mjs`(글자 찾아 바꾸기) 또는 `set-values-by-path.mjs`(경로로 짚기)를 쓴다. 파일을 다시 직렬화하지 않는다(줄바꿈이 섞여 있음). `prebuild`의 `verify:i18n`이 11개 언어 키가 다르면 빌드를 막는다.
- **이름:** 한국어 정식 이름은 「리브성형외과」, 영어는 "LIV Plastic Surgery", 일본어는 「LIV美容クリニック」. **「리브의원」(reevclinic.com, 신논현 등)은 다른 병원이다.** 구조화 데이터의 다른 이름(alternateName)이나 본문에 「리브의원」「리브클리닉」을 넣지 않는다. 큰 제목과 본문 문장에서는 「리브」만 쓰지 않는다. 메뉴 이름(「리브 소개」)과 구호(「다르게, 리브답게」)는 그대로 둔다.
- **개원:** 2025년(사용자 확인 2026-12-15). 월은 확인되지 않았으므로 연도만 적는다.
- **의료진:** 김수영 대표원장(성형외과 전문의) 한 명.
- **의료 내용을 새로 만들지 않는다.** 새 문단은 사이트에 이미 있는 값(메시지 값, `PRICING`, `content/guides/en/liv-clinic-facts.md`)에서만 가져온다. 사이트에 없는 내용이 필요하면 `[검수 필요: 무엇]`을 남기고, 표식이 남은 채로 배포하지 않는다.
- **의료광고:** 최상급·보장·비교우위·수상 내세우기 금지. 가격은 "부터", "1회 기준, 부가세 별도".
- **답례품:** 설문하는 분이 보는 화면(`/survey`, 카카오톡 미리보기 포함)에는 답례품 문구를 둬도 된다. 그 밖의 공개된 곳(홈페이지의 다른 페이지, 칼럼, 이벤트, 기본 정보 페이지, 구조화 데이터, llms.txt, 후기 요청 안내)에는 적지 않는다(D5·D9). 설문 페이지는 지금처럼 검색에 잡히지 않게 둔다(12월 15일 확인: `noindex, nofollow`, 사이트맵에 없음). 설문 완료 화면에 후기 링크를 붙이지 않는다.
- **주차 문구(D8):** 「지하 시설물 주차 가능」, 「1층 주차장 있음: 전기차 주차 가능, SUV 등 큰 차량도 지상 주차 가능」. 사이트의 주차 안내를 모두 이 내용으로 맞춘다. 지금 있는 「시술 고객 2시간 무료」는 받은 문안에 없으므로 뺀다(다시 넣으려면 사용자 확인).
- `llms.txt`는 자동 구역과 한국어 링크 한 줄만 손댄다. 구조화 데이터에 새 타입을 늘리지 않는다(필드 추가와 수 맞추기만).
- 한국어 문구는 전역 `CLAUDE.md`의 윤문 기준을 따른다. 화면에 나가는 긴 본문(T2 기본 정보 페이지)은 `humanize-korean` 스킬을 돌린 뒤 넣는다.
- 리포 전체 eslint에는 기존 오류가 있다. 변경 파일만 `npx eslint <files>`.
- 브랜치 `feature/ai-search-ko`에서 작업하고 **작업 파일만** `git add`한다. 워킹트리의 다른 수정·미추적 파일은 건드리지 않는다.
- **master 머지·푸시, 운영 DB 쓰기(T11의 053), Netlify 환경변수 변경은 사용자 승인 뒤에만** 한다.
- 로컬 확인은 `next build` + `next start --port 3010`(3000은 다른 프로젝트). 백그라운드 서버 명령을 `| head`로 잇지 않는다.
- 로그인이 필요한 화면(빙 웹마스터, 네이버 서치어드바이저, ChatGPT)은 Aside CLI로 읽는다. 비밀번호는 입력하지 않는다. 로그인은 사용자가 Aside 브라우저에서 직접 한다.

### 정해진 것(2026-12-15, 사용자)

| 번호 | 결정 |
|---|---|
| D1 | 개원은 2025년. 홈의 "Since 2024"가 틀렸다 |
| D2 | 시술 페이지의 가격 50줄을 가격 안내에 모은다 |
| D3 | 울쎄라 유지 기간은 칼럼 문장("약 6개월에서 1년 이상")에 맞춘다 |
| D4 | 칼럼은 주 2편 |
| D5 | 구글 지도 후기 요청을 시작한다. 홈페이지에는 답례품을 준다는 말을 적지 않는다 |
| D6 | 네이버 서치어드바이저는 병원 공용 네이버 계정으로 등록한다 |
| D7 | 로그인이 필요한 확인은 Aside CLI로 한다. 로그인 페이지를 Aside에 띄워 주면 사용자가 직접 로그인한다 |
| D8 | 주차 안내는 「지하 시설물 주차 가능」, 「1층 주차장 있음: 전기차 주차 가능, SUV 등 큰 차량도 지상 주차 가능」 |
| D9 | 답례품 문구는 설문하는 분이 보는 화면에만 둔다. 공개된 다른 곳에는 적지 않는다 |

### 사용자에게 받아야 하는 것(없어도 시작할 수 있다)

| 번호 | 무엇 | 걸리는 과제 |
|---|---|---|
| Q1 | (받음 → D8) 남은 확인: 「시술 고객 2시간 무료」 문구를 빼도 되는지. 기본값은 뺌 | T2, T4 |
| Q2 | `hilowave-v2`(글자판) 페이지를 어떻게 둘지. 기본값은 본 페이지를 대표 주소로 지정 | T8 |
| Q3 | (로그인 받음, 12월 15일) 네이버 서치어드바이저에 사이트를 등록해도 되는지, 확인 태그용 환경변수 변경·재배포 승인 | T10 |
| Q4 | 의료정보 Q&A의 "울쎄라피 프라임은 1-2년에 1회 권장"(시술 주기)도 고칠지. 기본값은 그대로 둠 | T6 |

### 기준선(2026-12-15, 운영 사이트)

```
NODE_TLS_REJECT_UNAUTHORIZED=0 node ai-search-acceptance.mjs
https://liv-clinic.net  통과 16 / 전체 82
A0 5/10  A1 1/18  A2 0/4  A3 2/8  A4 0/4  A5 0/16  A6 0/2  A7 1/5  A8 7/14  A9 0/1
```
(스크립트를 고치면 전체 수가 바뀐다. 과제마다 해당 묶음이 전부 PASS인지만 본다.)

## File Structure

| 파일 | 일 | 과제 |
|---|---|---|
| `ai-search-acceptance.mjs`(루트, 이미 있음) | 과제별 통과 조건 | 전체 |
| `liv-clinic/scripts/_i18n-work/value-edits.ai-search-names.json`(이미 있음, 22건) | 이름 표기 수정 목록 | T1 |
| `liv-clinic/scripts/_i18n-work/value-edits.ai-search-year.json`(이미 있음, 22건) | 개원 연도·저작권 연도 수정 목록 | T1 |
| `src/lib/constants.ts` | `SITE_INFO.foundedYear` 추가 | T1 |
| `src/lib/seo.ts` | `foundingDate`, 논문 구조화 데이터 | T1, T3 |
| `src/components/layout/Footer.tsx` | 저작권 연도 자동 | T1 |
| `src/app/[locale]/about/facts/page.tsx`(새로) + `src/lib/clinicFactsKo.ts`(새로) | 한국어 병원 기본 정보 | T2 |
| `src/lib/doctors/kimAcademic.ts`(새로) | 논문·발표 목록의 단일 원본 | T3 |
| `src/app/[locale]/about/staff/page.tsx`, `layout.tsx` | 접힌 목록을 원문에, 구조화 데이터 5편 | T3 |
| `src/components/sections/FAQ.tsx` | 접힌 답을 원문에 | T4 |
| `src/components/sections/PricingGuide.tsx`, `src/lib/pricing.ts` | 전체 가격표, 기준일 | T5 |
| `src/components/sections/TreatmentSummary.tsx`(새로) + 시술 Detail 16곳 | 「한눈에 보기」 | T7 |
| `src/app/[locale]/antiaging/hilowave/page.tsx` | 글자 본문 | T8 |
| `src/lib/guides/types.ts`, `scripts/compile-guides.mjs`, `src/components/sections/RelatedColumns.tsx`(새로) | 시술 → 칼럼 링크 | T9 |
| `src/lib/aiBots.ts`(새로), `src/middleware.ts`, `supabase/migrations/053_ai_bot_hits.sql`(새로) | AI 로봇 방문 기록 | T11 |

---

## Part A. 홈페이지 코드

### Task 0: 브랜치와 기준선

- [ ] **Step 1: 브랜치**

```bash
cd /d/dev/LIV_homepage && git switch master && git pull --ff-only && git switch -c feature/ai-search-ko
```

- [ ] **Step 2: 지금 숫자 적기**

```bash
cd /d/dev/LIV_homepage/liv-clinic && npm test 2>&1 | tail -5        # 통과 건수를 적어 둔다
npx tsc --noEmit 2>&1 | tail -3                                      # 오류 0이어야 한다
cd /d/dev/LIV_homepage && NODE_TLS_REJECT_UNAUTHORIZED=0 node ai-search-acceptance.mjs | tail -3
```
Expected: 마지막 줄이 위 기준선과 같다(운영이 그 사이 바뀌지 않았다면).

- [ ] **Step 3: 깨끗한 AI 답변 기준선**(Part D의 M1·M2를 먼저 한 번 돌려 결과 파일을 만든다. 배포 전에 재야 견줄 수 있다.)

### Task 1: 이름과 연도 표기 (A0, A1의 일부)

**Files:**
- Modify: `liv-clinic/src/messages/*.json`(값만, 스크립트로)
- Modify: `liv-clinic/src/lib/constants.ts:4-20`, `liv-clinic/src/lib/seo.ts:983-1092`, `liv-clinic/src/components/layout/Footer.tsx:272`
- Test: `liv-clinic/src/lib/__tests__/seo.test.ts`

**Interfaces:**
- Produces: `SITE_INFO.foundedYear: 2025`(T2가 쓴다)

- [ ] **Step 1: 실패하는 테스트** — `src/lib/__tests__/seo.test.ts` 끝에 덧붙인다.

```ts
describe('병원 구조화 데이터 — 개원 연도와 이름', () => {
  it('foundingDate 는 2025', () => {
    expect(generateLocalBusinessSchema('ko').foundingDate).toBe('2025');
  });
  it('다른 이름에 다른 병원 이름이 없다', () => {
    const alt = generateLocalBusinessSchema('ko').alternateName as string[];
    expect(alt.some((a) => /리브\s?의원|리브\s?클리닉|LIV Clinic/.test(a))).toBe(false);
  });
});
```
(`generateLocalBusinessSchema`가 그 파일에 import돼 있지 않으면 `@/lib/seo`에서 가져온다.)

- [ ] **Step 2: 실패 확인** — `npx vitest run src/lib/__tests__/seo.test.ts` → `foundingDate` 테스트가 `undefined`로 FAIL.

- [ ] **Step 3: 구현**

`constants.ts`의 `SITE_INFO`에 한 줄: `foundedYear: 2025,`
`seo.ts` `generateLocalBusinessSchema` 반환 객체의 `url:` 아래에: `foundingDate: String(SITE_INFO.foundedYear),`
`Footer.tsx:272`: `{t('copyright')}` → `{t('copyright', { year: new Date().getFullYear() })}`

- [ ] **Step 4: 메시지 값 고치기**(미리 만들어 둔 목록, 44건 모두 일치 확인됨)

```bash
cd /d/dev/LIV_homepage/liv-clinic
node scripts/_i18n-work/apply-value-edits.mjs scripts/_i18n-work/value-edits.ai-search-year.json
node scripts/_i18n-work/apply-value-edits.mjs scripts/_i18n-work/value-edits.ai-search-names.json
printf '%s\n' '{ "ko": { "aboutPage.hero.title": "리브성형외과 브랜드" } }' > scripts/_i18n-work/value-edits.ai-search-about-title.json
node scripts/_i18n-work/set-values-by-path.mjs scripts/_i18n-work/value-edits.ai-search-about-title.json --write
git diff --numstat src/messages | cat      # ko 23줄 안팎, en 80줄 안팎, 나머지 9개 언어는 2줄씩
```
`year` 목록은 11개 언어의 "Since 2024"류를 2025로, `"copyright": "© 2025`를 `"copyright": "© {year}`로 바꾼다. `names` 목록은 한국어 21곳의 「리브」를 「리브성형외과」로, en.json의 "LIV Clinic" 80곳을 "LIV Plastic Surgery"로 바꾼다.

- [ ] **Step 5: 확인**

```bash
npm run verify:i18n && npx vitest run src/lib/__tests__/seo.test.ts && npm test 2>&1 | tail -4
```
Expected: 키 검사 통과, seo 테스트 PASS. `npm test`에서 영어 제목이나 「리브만의」 문구를 글자 그대로 기대하는 테스트가 깨지면 기대값을 새 문구로 고친다(문구를 되돌리지 않는다).

- [ ] **Step 6: 커밋**

```bash
cd /d/dev/LIV_homepage && git add liv-clinic/src/messages liv-clinic/src/lib/constants.ts liv-clinic/src/lib/seo.ts liv-clinic/src/lib/__tests__/seo.test.ts liv-clinic/src/components/layout/Footer.tsx liv-clinic/scripts/_i18n-work/value-edits.ai-search-*.json
git commit -m "fix(seo): 정식 이름 리브성형외과·LIV Plastic Surgery 로 통일, 개원 2025년 반영"
```

### Task 2: 한국어 「병원 기본 정보」 페이지 (A1)

칼럼 체계(`/ko/guides`)는 원장 이름으로 나가고 `reviewer: dr-kim`이 없으면 빌드가 막히므로 쓰지 않는다. 한국어 전용 정적 페이지를 따로 만든다.

**Files:**
- Create: `liv-clinic/src/lib/clinicFactsKo.ts`, `liv-clinic/src/app/[locale]/about/facts/page.tsx`
- Modify: `liv-clinic/src/lib/sitemapPaths.ts`, `liv-clinic/public/llms.txt`(한국어 구역에 한 줄), `liv-clinic/src/app/[locale]/about/page.tsx`(ko일 때만 링크 한 줄)
- Test: `liv-clinic/src/lib/__tests__/clinicFactsKo.test.ts`

**Interfaces:**
- Consumes: `SITE_INFO`, `BUSINESS_HOURS`(`src/lib/constants.ts`), `PRICING`(`src/lib/pricing.ts`)
- Produces: `CLINIC_FACTS_KO: { title: string; description: string; sections: { id: string; heading: string; rows?: [string, string][]; paragraphs?: string[] }[]; faqs: { q: string; a: string }[] }`

- [ ] **Step 1: 실패하는 테스트**

```ts
// src/lib/__tests__/clinicFactsKo.test.ts
import { describe, it, expect } from 'vitest';
import { CLINIC_FACTS_KO } from '@/lib/clinicFactsKo';
import { SITE_INFO } from '@/lib/constants';

const all = JSON.stringify(CLINIC_FACTS_KO);

describe('한국어 병원 기본 정보', () => {
  it('꼭 들어가야 하는 사실', () => {
    for (const s of ['리브성형외과', '2025년', SITE_INFO.address.ko, '4번 출구', '성형외과 전문의', SITE_INFO.phone, '김수영', '주차']) {
      expect(all).toContain(s);
    }
  });
  it('다른 병원과 가르는 문장이 있고, 그 병원 이름은 적지 않는다', () => {
    expect(all).toMatch(/다른 (병원|의료기관)/);
    expect(all).not.toMatch(/리브\s?의원|reev/i);
  });
  it('금지 표현과 검수 표식이 없다', () => {
    expect(all).not.toMatch(/최고|1위|유일|보장|검수 필요|답례품/);
  });
  it('구역 6개와 질문 5개', () => {
    expect(CLINIC_FACTS_KO.sections.map((s) => s.id)).toEqual(['basic', 'doctor', 'devices', 'treatments', 'price', 'booking']);
    expect(CLINIC_FACTS_KO.faqs).toHaveLength(5);
  });
});
```

- [ ] **Step 2: 실패 확인** — `npx vitest run src/lib/__tests__/clinicFactsKo.test.ts` → 모듈 없음으로 FAIL.

- [ ] **Step 3: 본문 쓰기** — `clinicFactsKo.ts`

원본은 `content/guides/en/liv-clinic-facts.md`(11월 공개, 12월 3일 갱신)다. 그 글의 Basic facts, Doctor, Devices and certifications, Treatments, Price and payment facts, FAQ를 한국어로 옮기고 "For international patients"는 뺀다. 여기에 세 가지를 더한다.
1. `basic` 구역 첫 줄: `['이름', '리브성형외과(영문 LIV Plastic Surgery). 이름이 비슷한 다른 의료기관과는 관계가 없습니다.']`
2. `basic` 구역: `['개원', '2025년']`, `['의료진', '김수영 대표원장(성형외과 전문의) 1명']`
3. `basic` 구역의 주차 줄(D8): `['주차', '지하 시설물 주차 가능. 1층 주차장이 있어 전기차와 SUV 등 큰 차량은 지상에 주차할 수 있습니다.']`
주소·전화·진료시간은 글자로 적지 말고 `SITE_INFO`, `BUSINESS_HOURS`에서 만든다. 가격 구역은 금액을 옮겨 적지 않고 "1회 기준, 부가세 별도"와 `/ko/pricing` 링크만 둔다. 다 쓴 뒤 `humanize-korean` 스킬로 윤문한다(수치·고유명사는 그대로).

- [ ] **Step 4: 페이지** — `about/facts/page.tsx`(서버 컴포넌트)

`src/app/[locale]/guides/page.tsx`가 4개 언어만 여는 방식(`generateStaticParams` + `dynamicParams = false`)을 그대로 따라 `ko`만 연다. `generateMetadata`는 `title: '리브성형외과 기본 정보 | 주소·진료시간·의료진·가격 기준'`, `description: CLINIC_FACTS_KO.description`, `alternates.canonical: /ko/about/facts`. 본문은 `<main>` 안에 `<h1>`, 구역마다 `<h2>`와 `<table>` 또는 `<p>`, 끝에 질문 5개(`<h3>` + `<p>`). 전부 서버에서 렌더한다(접기 없음, 애니메이션 없음).

- [ ] **Step 5: 길 열기**

`sitemapPaths.ts`에 `{ path: '/about/facts', locales: ['ko'], changeFrequency: 'monthly', priority: 0.7 }`(그 파일의 기존 항목 모양에 맞춘다). `public/llms.txt`의 `## Key Pages (Korean / 한국어)` 목록 둘째 줄에 `- [병원 기본 정보 — 주소·진료시간·의료진·가격 기준](https://liv-clinic.net/ko/about/facts)`. `about/page.tsx`는 `locale === 'ko'`일 때만 `/ko/about/facts`로 가는 링크 한 줄(문구 "병원 기본 정보 한눈에 보기")을 낸다.

- [ ] **Step 6: 확인**

```bash
npx vitest run src/lib/__tests__/clinicFactsKo.test.ts
NEXT_TURBOPACK_EXPERIMENTAL_USE_SYSTEM_TLS_CERTS=1 npm run build 2>&1 | tail -5
npx next start --port 3010 &   # 따로 띄워 두고
cd /d/dev/LIV_homepage && node ai-search-acceptance.mjs http://localhost:3010 --only A0,A1
```
Expected: A0, A1 전부 PASS. `curl -s -o /dev/null -w "%{http_code}" http://localhost:3010/en/about/facts`는 404.

- [ ] **Step 7: 커밋** — `feat(about): 한국어 병원 기본 정보 페이지(/ko/about/facts)`

### Task 3: 의료진 논문·발표를 원문에 (A2)

**Files:**
- Create: `liv-clinic/src/lib/doctors/kimAcademic.ts`
- Modify: `liv-clinic/src/app/[locale]/about/staff/page.tsx:11-70, 97, 102-174, 541`, `liv-clinic/src/app/[locale]/about/staff/layout.tsx:7-84`, `liv-clinic/src/lib/seo.ts:1238-1256`
- Test: `liv-clinic/src/lib/__tests__/seo.test.ts`, `liv-clinic/src/app/[locale]/about/staff/__tests__/staff.source.test.ts`

**Interfaces:**
- Produces: `KIM_JOURNAL_PUBLICATIONS`(4편, `type: 'journal'`), `KIM_THESIS`(1편, `type: 'thesis'`), `KIM_PRESENTATIONS`(4건) — page.tsx 102~174줄의 상수를 그대로 옮긴 것

- [ ] **Step 1: 실패하는 테스트 두 개**

```ts
// seo.test.ts 에 덧붙임
import { KIM_JOURNAL_PUBLICATIONS, KIM_THESIS } from '@/lib/doctors/kimAcademic';
it('의사 구조화 데이터에 학술지 4편과 학위논문 1편이 모두 나온다', () => {
  const schema = generatePhysicianSchema({
    name: '김수영', nameEn: 'Sooyoung Kim', title: '대표원장', specialty: '성형외과 전문의',
    education: [], career: [], certifications: [], presentations: [],
    publications: [...KIM_JOURNAL_PUBLICATIONS, KIM_THESIS],
  } as never) as { '@reverse'?: { author: { '@type': string }[] } };
  const types = (schema['@reverse']?.author ?? []).map((a) => a['@type']);
  expect(types.filter((t) => t === 'ScholarlyArticle')).toHaveLength(4);
  expect(types.filter((t) => t === 'Thesis')).toHaveLength(1);
});
```
(`PhysicianData`의 실제 필드 이름은 `seo.ts:1187` 위의 타입을 보고 맞춘다. `as never`는 테스트가 필드 차이로 막히지 않게 한 것이다.)

```ts
// src/app/[locale]/about/staff/__tests__/staff.source.test.ts
import { readFileSync } from 'node:fs';
import { describe, it, expect } from 'vitest';
const src = readFileSync(new URL('../page.tsx', import.meta.url), 'utf8');
describe('의료진 페이지 — 접힌 목록이 서버 HTML 에 남는다', () => {
  it('조건부 렌더를 쓰지 않는다', () => {
    expect(src).not.toMatch(/\{isOpen && \(/);
    expect(src).toContain("from '@/components/ui/CollapsibleContent'");
  });
  it('목록 원본은 한 곳', () => {
    expect(src).toContain("from '@/lib/doctors/kimAcademic'");
    expect(src).not.toMatch(/const KIM_JOURNAL_PUBLICATIONS\s*=/);
  });
});
```

- [ ] **Step 2: 실패 확인** — 둘 다 FAIL(모듈 없음, 조건부 렌더 있음).

- [ ] **Step 3: 구현**

1. `page.tsx` 102~174줄의 세 상수를 `src/lib/doctors/kimAcademic.ts`로 옮겨 `export`하고 page.tsx는 import한다.
2. page.tsx 안의 `CollapsibleSection`(11~70줄)에서 52~67줄의 `<AnimatePresence>{isOpen && (<motion.div …>…</motion.div>)}</AnimatePresence>`를 아래로 바꾼다.

```tsx
<CollapsibleContent open={isOpen} id={contentId}>
  <div className="px-5 py-4 bg-white border-t border-border">{children}</div>
</CollapsibleContent>
```
`import CollapsibleContent from '@/components/ui/CollapsibleContent';`를 더하고 쓰지 않게 된 `AnimatePresence` import를 뺀다.
3. 541줄 근처의 「미디어·언론 보도」 구역은 `doctorsMeta.kim.mediaAppearances.length > 0`일 때만 그린다.
4. `layout.tsx`의 `doctorsSchemaData.kim.publications`(7~84줄 안)를 지우고 `[...KIM_JOURNAL_PUBLICATIONS, KIM_THESIS]`를 넘긴다.
5. `seo.ts:1238-1256`: `type === 'sci'` 걸러내기를 아래로 바꾼다.

```ts
const works = doctor.publications.filter((p) => p.type === 'sci' || p.type === 'journal' || p.type === 'thesis');
if (works.length > 0) {
  schema['@reverse'] = {
    author: works.map((pub) => ({
      '@type': pub.type === 'thesis' ? 'Thesis' : 'ScholarlyArticle',
      headline: pub.title,
      datePublished: pub.year.toString(),
      ...(pub.journal ? { publisher: { '@type': 'Organization', name: pub.journal } } : {}),
    })),
  };
}
```
(기존 코드의 `author` 필드 등 다른 필드는 그대로 둔다. `PhysicianData.publications`의 `type` 유니온에 `'journal' | 'thesis'`를 더한다.)

- [ ] **Step 4: 확인** — 두 테스트 PASS, `npx tsc --noEmit` 오류 0. 빌드 뒤 `node ai-search-acceptance.mjs http://localhost:3010 --only A2` 전부 PASS.

- [ ] **Step 5: 커밋** — `fix(staff): 논문·학회 발표를 서버 HTML 에 포함, 구조화 데이터 5편으로`

### Task 4: 상담예약 자주 묻는 질문 (A4)

**Files:**
- Modify: `liv-clinic/src/components/sections/FAQ.tsx:4, 130-153`
- Modify: `liv-clinic/src/messages/ko.json`(값 2곳)
- Test: `liv-clinic/src/components/sections/__tests__/FAQ.ssr.test.tsx`

- [ ] **Step 1: 실패하는 테스트**

```tsx
// src/components/sections/__tests__/FAQ.ssr.test.tsx
import { describe, it, expect, vi } from 'vitest';
import { createElement, Fragment, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ko from '@/messages/ko.json';

vi.mock('next-intl', async () => {
  const { default: messages } = await import('@/messages/ko.json');
  const lookup = (path: string) => path.split('.').reduce<unknown>((o, k) => (o as Record<string, unknown>)[k], messages);
  return { useTranslations: (ns: string) => (key: string) => String(lookup(`${ns}.${key}`)), useLocale: () => 'ko' };
});
vi.mock('framer-motion', () => {
  const strip = ({ initial, animate, exit, transition, whileInView, viewport, variants, ...rest }: Record<string, unknown>) => rest;
  const motion = new Proxy({}, { get: (_t, tag: string) => (props: Record<string, unknown>) => createElement(tag, strip(props)) });
  return { motion, AnimatePresence: ({ children }: { children: ReactNode }) => createElement(Fragment, null, children) };
});
vi.mock('@/components/ui', () => ({ AnimateOnScroll: ({ children }: { children: ReactNode }) => createElement('div', null, children) }));

import FAQ from '../FAQ';

describe('FAQ — 접힌 답도 서버 HTML 에 들어간다', () => {
  const html = renderToStaticMarkup(createElement(FAQ));
  it('주차 답(a5)이 처음 마크업에 있다', () => {
    const items = (ko as unknown as { faq: { items: Record<string, string> } }).faq.items;
    expect(html).toContain(items.a5.slice(0, 15));
  });
  it('답 8개가 모두 있다', () => {
    const items = (ko as unknown as { faq: { items: Record<string, string> } }).faq.items;
    for (let i = 1; i <= 8; i++) expect(html).toContain(items[`a${i}`].slice(0, 15));
  });
  it('닫힌 답은 보조 기술에서 숨는다', () => {
    expect(html).toMatch(/aria-hidden="true"/);
  });
});
```

- [ ] **Step 2: 실패 확인** — `npx vitest run src/components/sections/__tests__/FAQ.ssr.test.tsx` → 첫 두 테스트 FAIL(지금은 a1만 나온다).

- [ ] **Step 3: 구현** — `FAQ.tsx` 130~153줄의 블록

```tsx
                <AnimatePresence>
                  {isOpen(index) && (
                    <motion.div … className="overflow-hidden">
                      <div className="pb-6 pr-16 faq-answer"> … </div>
                    </motion.div>
                  )}
                </AnimatePresence>
```
를 아래로 바꾼다(안쪽 `faq-answer` div는 그대로).

```tsx
                <CollapsibleContent open={isOpen(index)} id={`faq-answer-${index}`}>
                  <div className="pb-6 pr-16 faq-answer"> … </div>
                </CollapsibleContent>
```
4줄의 import에서 `AnimatePresence`를 빼고 `import CollapsibleContent from '@/components/ui/CollapsibleContent';`를 더한다. 질문 `<button>`에 `aria-controls={`faq-answer-${index}`}`를 붙인다.

- [ ] **Step 4: 주차 문구 맞추기(D8)**

```bash
cd /d/dev/LIV_homepage/liv-clinic && grep -n "주차" src/messages/ko.json | cat     # 주차를 말하는 값을 모두 찾는다
```
찾은 값을 아래 내용으로 맞춘다. 경로로 짚는 `set-values-by-path.mjs`를 쓰고 목록 파일 이름은 `value-edits.ai-search-parking.json`.

| 자리 | 새 값 |
|---|---|
| 상담예약 주차 카드의 짧은 문구(지금 "무료 주차 가능", `contact.parkingInfo`와 `sections.location.freeParking`) | `지하 시설물 주차 가능` |
| 같은 카드의 긴 문구(지금 "전기차 및 대형 차량은 1층 주차장…", `contact.freeParking`과 `sections.location.parkingDetail`) | `1층 주차장도 있어 전기차와 SUV 등 큰 차량은 지상에 주차하실 수 있습니다.` |
| 자주 묻는 질문 a5(`faq.items.a5`) | `네, 지하 시설물에 주차하실 수 있습니다. 1층 주차장도 있어 전기차와 SUV 등 큰 차량은 지상에 주차하실 수 있습니다.` |
| 오시는 길(`aboutPage.locationPage.parking.*`, `transport.car.detail`의 주차 문장) | 같은 내용. 「시술 고객 2시간 무료」는 뺀다 |

미리보기(`--write` 없이)로 경로가 맞는지 확인한 뒤 기록한다. Explore 결과 `contact.parkingInfo`와 `contact.freeParking`은 이름과 내용이 서로 바뀌어 있으니 값으로 확인한다. 나머지 10개 언어의 같은 키도 같은 뜻으로 고친다(언어마다 내용이 다르면 안 된다).

- [ ] **Step 5: 확인** — 테스트 PASS, 빌드 뒤 `--only A4` 전부 PASS. 브라우저로 `/ko/contact`를 열어 질문을 눌렀을 때 펴지고 접히는지 본다.

- [ ] **Step 6: 커밋** — `fix(contact): 자주 묻는 질문의 답을 서버 HTML 에 포함, 주차 안내 통일`

### Task 5: 가격 안내에 전체 가격 (A3, D2)

**Files:**
- Modify: `liv-clinic/src/lib/pricing.ts`, `liv-clinic/src/components/sections/PricingGuide.tsx`
- Test: `liv-clinic/src/components/prices/__tests__/priceOverrides.test.tsx`(이미 `PricingGuide`를 렌더한다) 또는 같은 폴더의 새 파일

**Interfaces:**
- Consumes: `PRICING: Record<string, TreatmentPricing>`(`pricing.ts:9-33`, 12개 시술 51줄), `PriceTable`(`src/components/ui/PriceTable.tsx`, `treatmentId`를 받아 `PRICING[id]`와 `pricing.labels.{id}.*`로 표를 그린다)
- Produces: `PRICE_LIST_AS_OF = '2026-12'`(가격을 고칠 때 같이 고치는 상수), `PRICING_ORDER: string[]`

- [ ] **Step 1: 실패하는 테스트**(`priceOverrides.test.tsx`의 모의 설정을 그대로 쓰는 새 `describe`)

```tsx
it('가격 안내에 12개 시술의 가격이 모두 나온다', () => {
  const html = renderToStaticMarkup(<PricingGuide fx={null} />);
  const priced = Object.values(PRICING).flatMap((t) => t.groups.flatMap((g) => g.rows)).filter((r) => r.price);
  expect(priced).toHaveLength(50);
  for (const r of priced) expect(html).toContain(r.price as string);
  expect(html).toMatch(/2026년 12월 기준/);
});
```

- [ ] **Step 2: 실패 확인** — 지금은 4개 표 14줄만 나오므로 FAIL.

- [ ] **Step 3: 구현**

`pricing.ts`에 `export const PRICE_LIST_AS_OF = '2026-12';`와 `export const PRICING_ORDER = ['ulthera','thermage','density','shurink','thread','botox','filler','skinbooster','pigmentation','vascular','skintone','hairRemoval'];`를 더한다. `PricingGuide.tsx`는 지금의 4개 표 아래에 구역 하나를 더해 `PRICING_ORDER.map((id) => <PriceTable key={id} treatmentId={id} />)`를 그린다(`PriceTable`의 실제 prop 이름은 그 파일에서 확인). 구역 위에는 한국어일 때만 `{locale === 'ko' && <p>2026년 12월 기준 · 1회 기준 · 부가세 별도</p>}`를 낸다(연·월은 `PRICE_LIST_AS_OF`에서 만든다). 새 메시지 키는 쓰지 않는다. 구역 제목은 이미 있는 `pricing` 네임스페이스의 값 가운데 맞는 것을 쓰고, 없으면 제목 없이 표만 둔다.

- [ ] **Step 4: 확인** — 테스트 PASS, 빌드 뒤 `--only A3` 전부 PASS. `/en/pricing`도 열어 표가 영어로 나오는지 본다.

- [ ] **Step 5: 커밋** — `feat(pricing): 가격 안내에 시술별 전체 가격표와 기준일`

### Task 6: 울쎄라 유지 기간을 칼럼 문장에 맞춤 (A7, D3)

기준 문장(칼럼 `ulthera-results-timeline`): "울쎄라의 효과는 일반적으로 약 6개월에서 1년 이상 유지되는 것으로 알려져 있습니다."

- [ ] **Step 1: 어디에 무엇이 적혀 있는지 훑는다**

```bash
cd /d/dev/LIV_homepage/liv-clinic
grep -n "1-2년\|1~2년\|약 1년\|12~24개월\|12-24개월" src/messages/ko.json src/lib/constants.ts src/lib/chat/ai/knowledge/facts.ts content/guides/ko/*.md | grep -i "울쎄\|ulthera\|효과\|유지\|지속" | cat
grep -n "1-2 years\|1–2 years\|12-24 months\|about a year\|1〜2年\|1~2年\|1-2年\|12〜24" src/messages/{en,ja,zh,zh-TW}.json content/guides/{en,ja,zh,zh-TW}/*.md | cat
```
울쎄라의 **효과 유지 기간**을 말하는 줄만 고른다. 시술 주기("1-2년에 1회 권장")는 Q4의 답이 없으면 그대로 둔다.

- [ ] **Step 2: 한국어 값 고치기** — 12월 15일 운영 화면에서 확인한 네 곳

| 지금 | 바꿀 값 |
|---|---|
| `3-6개월에 걸쳐 점진적 개선, 1-2년 유지` | `3-6개월에 걸쳐 점진적 개선, 약 6개월에서 1년 이상 유지` |
| 비교표의 울쎄라 「효과 지속」 `1-2년` | `6개월~1년 이상`(경로로 짚는다. 같은 글자가 여러 곳에 있다) |
| `울쎄라는 약 1-2년, 써마지는 6개월-1년 지속됩니다.` | `울쎄라는 약 6개월에서 1년 이상, 써마지는 6개월-1년 지속됩니다.` |
| `울쎄라피 프라임의 효과는 약 1년, 써마지는` | `울쎄라피 프라임의 효과는 약 6개월에서 1년 이상, 써마지는` |

글자가 한 번만 나오는 것은 `apply-value-edits.mjs`, 짧은 값은 `set-values-by-path.mjs`로 고친다. 목록 파일 이름은 `value-edits.ai-search-ulthera.json`.

- [ ] **Step 3: 다른 언어와 지식 파일** — Step 1에서 찾은 en·ja·zh·zh-TW 줄을 같은 뜻으로 고친다(en "about 6 months to more than a year", ja 「約6か月〜1年以上」, zh 「约6个月至1年以上」, zh-TW 「約6個月至1年以上」). 나머지 6개 언어는 같은 키의 값을 그 언어로 옮긴다. `src/lib/chat/ai/knowledge/`에 같은 수치가 있으면 같이 고치고 `node scripts/chat-ai-build-price-rows.mjs`가 필요한지 확인한다.

- [ ] **Step 4: 확인** — `npm run verify:i18n && npm test`, 빌드 뒤 `--only A7` 전부 PASS.

- [ ] **Step 5: 커밋** — `fix(content): 울쎄라 유지 기간을 원장 칼럼 문장에 맞춤(약 6개월에서 1년 이상)`

- [ ] **Step 6: 다른 수치 훑기** — 시술 페이지·의료정보·칼럼에서 같은 항목(유지 기간, 시술 시간, 마취, 권장 횟수)이 서로 다른 곳을 표로 만들어 사용자에게 보낸다. 고치지는 않는다.

### Task 7: 시술 페이지 「한눈에 보기」 (A5)

새 의료 문장을 쓰지 않는다. 그 페이지가 이미 화면에 내는 값(소개 문장, 시술 시간, 마취, 회복, 효과 지속, 가격)을 한 문단으로 모아 페이지 위쪽 서버 HTML에 한 번 더 낸다.

**Files:**
- Create: `liv-clinic/src/components/sections/TreatmentSummary.tsx`
- Modify: 시술 Detail 16곳(`src/components/sections/*Detail.tsx` 15개 + `src/app/[locale]/antiaging/skincare/page.tsx`)
- Test: `liv-clinic/src/components/sections/__tests__/TreatmentSummary.test.tsx`, `treatmentSummary.presence.test.ts`

**Interfaces:**
- Produces: `TreatmentSummary({ name, intro, facts, priceFrom }: { name: string; intro: string; facts: { label: string; value: string }[]; priceFrom?: string })` — `useLocale() !== 'ko'`이면 `null`

- [ ] **Step 1: 실패하는 테스트**

```tsx
// src/components/sections/__tests__/TreatmentSummary.test.tsx
import { describe, it, expect, vi } from 'vitest';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
let locale = 'ko';
vi.mock('next-intl', () => ({ useLocale: () => locale }));
import TreatmentSummary from '../TreatmentSummary';

const props = { name: '울쎄라피 프라임', intro: '초음파로 피부 깊은 층을 자극하는 리프팅입니다.',
  facts: [{ label: '시술 시간', value: '60-90분' }, { label: '마취', value: '마취 크림 (30분)' }], priceFrom: '780,000' };

describe('TreatmentSummary', () => {
  it('한국어에서 문장으로 나온다', () => {
    locale = 'ko';
    const html = renderToStaticMarkup(createElement(TreatmentSummary, props));
    expect(html).toContain('data-ai-summary');
    expect(html).toContain('한눈에 보기');
    expect(html).toContain('시술 시간은 60-90분');
    expect(html).toContain('780,000원부터');
    expect(html).toContain('1회 기준, 부가세 별도');
  });
  it('다른 언어에서는 아무것도 내지 않는다', () => {
    locale = 'en';
    expect(renderToStaticMarkup(createElement(TreatmentSummary, props))).toBe('');
  });
});
```

```ts
// src/components/sections/__tests__/treatmentSummary.presence.test.ts
import { readFileSync } from 'node:fs';
import { describe, it, expect } from 'vitest';
const FILES = ['UltheraDetail', 'ThermageDetail', 'DensityDetail', 'OndaDetail', 'ShurinkDetail', 'ThreadDetail', 'AptosDetail',
  'BotoxDetail', 'FillerDetail', 'SkinboosterDetail', 'PigmentationDetail', 'VascularDetail', 'SkinToneDetail', 'HairRemovalDetail'];
describe('시술 페이지마다 한눈에 보기가 있다', () => {
  for (const f of FILES) it(f, () => {
    expect(readFileSync(new URL(`../${f}.tsx`, import.meta.url), 'utf8')).toContain('<TreatmentSummary');
  });
});
```
(파일 이름은 `internationalNotice.presence.test.ts`의 목록과 대조해 실제 이름으로 맞춘다. skincare와 hilowave는 페이지 파일이라 이 목록에 없고 T8과 acceptance가 확인한다.)

- [ ] **Step 2: 실패 확인** — 모듈 없음으로 FAIL.

- [ ] **Step 3: 컴포넌트**

```tsx
'use client';
import { useLocale } from 'next-intl';

type Fact = { label: string; value: string };
type Props = { name: string; intro: string; facts: Fact[]; priceFrom?: string };

/** 그 페이지가 이미 보여 주는 값을 한 문단으로 모은다. 한국어에서만 낸다. */
export default function TreatmentSummary({ name, intro, facts, priceFrom }: Props) {
  if (useLocale() !== 'ko') return null;
  const factLine = facts.map((f) => `${f.label}은 ${f.value}`).join(', ');
  return (
    <section data-ai-summary aria-labelledby="treatment-summary-title" className="container mx-auto max-w-4xl px-4 py-8">
      <h2 id="treatment-summary-title" className="text-h4 font-semibold mb-3">한눈에 보기</h2>
      <p className="text-body leading-relaxed">
        {name}: {intro} {factLine ? `${factLine}입니다.` : ''}
        {priceFrom ? ` 가격은 ${priceFrom}원부터입니다(1회 기준, 부가세 별도).` : ''}
      </p>
    </section>
  );
}
```
조사 「은」이 어색한 라벨(받침 없는 말)이 있으면 그 페이지의 `label`을 「시술 시간」「마취 방법」「회복 기간」「효과 지속 기간」처럼 받침 있는 말로 넘긴다. 클래스 이름은 `globals.css`와 이웃 구역에 맞춘다.

- [ ] **Step 4: 16곳에 꽂기** — 각 Detail의 `<PriceTable …/>` 바로 위(없는 페이지는 히어로 바로 아래)에 넣는다. `intro`는 그 페이지의 소개 문장(`…detail.about.description` 또는 히어로 부제), `facts`는 그 페이지 「시술 정보」 구역이 이미 `t(...)`로 내는 값을 **같은 키로** 넘긴다. `priceFrom`은 `PRICING[id]`에서 가장 싼 `price`(없는 페이지는 생략). 글자를 새로 지어 넣지 않는다.

- [ ] **Step 5: 확인** — 테스트 PASS, 빌드 뒤 `--only A5`에서 hilowave를 뺀 15곳 PASS(hilowave는 T8에서). 휴대폰 폭으로 두세 페이지를 열어 본다.

- [ ] **Step 6: 커밋** — `feat(treatments): 시술 페이지 첫머리에 한눈에 보기 문단(한국어)`

### Task 8: 힐로웨이브 글자 본문 (A6)

**Files:** Modify `liv-clinic/src/app/[locale]/antiaging/hilowave/page.tsx`, `hilowave-v2/layout.tsx`(또는 `page.tsx`의 metadata), `src/lib/sitemapPaths.ts:32`

- [ ] **Step 1:** 이미지 9장 아래에 글자 구역을 더한다. `<h1>`은 `t('treatments.antiaging.hilowave.heroTitle')`(hilowave-v2가 98줄에서 쓰는 값), 이어서 hilowave-v2가 내는 `about`, `idealFor`, `program` 값을 같은 키로 낸다. `<TreatmentSummary>`도 넣는다(`priceFrom`은 `BASE_PRICE_ROWS`의 "힐로웨이브 · 2cc" 금액이 화면에 공개된 값인지 확인한 뒤에만).
- [ ] **Step 2:** Q2의 답이 없으면 `hilowave-v2`의 `alternates.canonical`을 `/antiaging/hilowave`로 돌리고 `sitemapPaths.ts`에서 v2 줄을 뺀다.
- [ ] **Step 3:** 빌드 뒤 `--only A6,A5` 전부 PASS.
- [ ] **Step 4: 커밋** — `fix(hilowave): 이미지 아래에 글자 본문과 큰 제목`

### Task 9: 시술 페이지에서 관련 칼럼으로 (A8)

**Files:**
- Modify: `liv-clinic/src/lib/guides/types.ts:91-97`(`GuideIndexEntry`에 `treatment?: string; also?: string[]`), `liv-clinic/src/lib/guides/markdown.ts:254`(frontmatter `also:` 목록 읽기), `liv-clinic/scripts/compile-guides.mjs`(공개 색인에 두 필드 싣기), `liv-clinic/content/guides/ko/density-vs-thermage.md`(`also: [/lifting/thermage]`), `content/guides/README.md`
- Create: `liv-clinic/src/components/sections/RelatedColumns.tsx`
- Test: `liv-clinic/src/lib/guides/__tests__/relatedColumns.test.ts`

**Interfaces:**
- Produces: `relatedColumns(path: string): GuideIndexEntry[]`(`src/lib/guides/related.ts`) — 한국어 공개 색인에서 `treatment === path || also?.includes(path)`인 글. `RelatedColumns({ path })`는 그 목록을 「관련 칼럼」 제목과 링크(`/ko/guides/{slug}`)로 그리고, 한국어가 아니거나 목록이 비면 `null`.

- [ ] **Step 1: 실패하는 테스트**

```ts
import { describe, it, expect } from 'vitest';
import { relatedColumns } from '@/lib/guides/related';
describe('시술 페이지의 관련 칼럼', () => {
  it('울쎄라 페이지에는 울쎄라 칼럼', () => {
    expect(relatedColumns('/lifting/ulthera').map((g) => g.slug)).toContain('ulthera-results-timeline');
  });
  it('써마지 페이지에도 덴서티·써마지 비교 칼럼', () => {
    expect(relatedColumns('/lifting/thermage').map((g) => g.slug)).toContain('density-vs-thermage');
  });
  it('칼럼이 없는 시술은 빈 목록', () => {
    expect(relatedColumns('/laser/vascular')).toEqual([]);
  });
});
```

- [ ] **Step 2~4:** 실패 확인 → 타입·파서·컴파일러·`related.ts`·컴포넌트 구현 → `npm run build:guides`로 생성 파일 갱신 → 테스트 PASS. `RelatedColumns`는 Detail 15곳의 `<InternationalNotice …/>` 바로 위에 `path`를 넘겨 꽂는다.
- [ ] **Step 5:** 빌드 뒤 `--only A8` 전부 PASS.
- [ ] **Step 6: 커밋** — `feat(guides): 시술 페이지에 관련 칼럼 링크`

### Task 10: 네이버 서치어드바이저 (A9, D6) — 사용자 로그인 뒤

- [x] **Step 1:** Aside 브라우저에 병원 네이버 계정 로그인(2026-12-15 오후 사용자가 로그인함. 서치어드바이저를 열어 보니 **등록된 사이트가 없다** — liv-clinic.net 미등록 확인). 로그인이 풀려 있으면 `aside "https://searchadvisor.naver.com/console/board"`로 페이지를 띄우고 다시 부탁한다.
- [x] **Step 2:** (2026-12-15 완료) 플레이스를 관리하는 병원 계정(ichonps)으로 `https://liv-clinic.net`을 추가했다. 목록에는 올라갔고 소유 확인만 남았다. HTML 태그의 값: `7e0cb3722848857cc34be7798b6af34f3a78dd09`(다른 방법은 `naver7d4addd0c63bfd334e96f93d85bd9948.html` 파일 올리기).
- [x] **Step 3:** (2026-12-15 14:01 완료, 사용자 승인) 운영 환경변수 설정 + master `d57d8fa` 재빌드(배포 `6b20c958a51ab01a8d01d49a`, 95초). 운영 `/`, `/ko`, `/en`에 태그 확인, `--only A9` PASS. 명령: `netlify env:set NEXT_PUBLIC_NAVER_VERIFICATION 7e0cb3722848857cc34be7798b6af34f3a78dd09 --context production`(사이트 지정은 `NETLIFY_SITE_ID` 환경변수) → 재배포(`NEXT_PUBLIC_` 값은 빌드 때 들어간다) → `node ai-search-acceptance.mjs --only A9` PASS.
- [x] **Step 4:** (2026-12-15 14:09 완료) 소유 확인은 사용자가 「HTML 태그」를 고르고 보안문자를 직접 입력해 마쳤다(소유확인을 누르면 보안문자가 뜬다 — 풀지 말고 사용자에게 부탁). 사이트맵 `https://liv-clinic.net/sitemap.xml` 제출됨(입력 칸에는 전체 주소를 넣어야 한다). robots.txt는 네이버가 이미 수집했고 수집·색인 수치는 아직 없음(새 사이트는 리포트가 만들어지기까지 시간이 걸림). **「웹 페이지 수집 요청」은 아직 안 했다** — Part A 배포 뒤 `/ko`, `/ko/about/facts`, `/ko/pricing`, 칼럼을 요청한다. 
- [ ] **Step 5:** 2주 뒤(12월 29일쯤) 네이버 `site:liv-clinic.net` 결과 수를 다시 세고(12월 15일 약 61건) 서치어드바이저 리포트의 수집·색인 수치를 읽는다.

### Task 11: AI 로봇 방문 기록 (A10)

**Files:**
- Create: `liv-clinic/src/lib/aiBots.ts`, `liv-clinic/supabase/migrations/053_ai_bot_hits.sql`, `D:\dev\LIV_homepage\ai-bot-hits-report.mjs`
- Modify: `liv-clinic/src/middleware.ts`
- Test: `liv-clinic/src/lib/__tests__/aiBots.test.ts`

**Interfaces:**
- Produces: `classifyAiBot(userAgent: string | null): string | null`, `AI_BOT_NAMES: readonly string[]`

- [ ] **Step 1: 실패하는 테스트**

```ts
import { describe, it, expect } from 'vitest';
import { classifyAiBot } from '@/lib/aiBots';
describe('AI 로봇 가려내기', () => {
  it.each([
    ['Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; GPTBot/1.4; +https://openai.com/gptbot', 'GPTBot'],
    ['Mozilla/5.0 … compatible; OAI-SearchBot/1.4; +https://openai.com/searchbot', 'OAI-SearchBot'],
    ['Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko); compatible; ChatGPT-User/1.0; +https://openai.com/bot', 'ChatGPT-User'],
    ['Mozilla/5.0 (compatible; ClaudeBot/1.0; +claudebot@anthropic.com)', 'ClaudeBot'],
    ['Mozilla/5.0 (compatible; PerplexityBot/1.0; +https://perplexity.ai/perplexitybot)', 'PerplexityBot'],
    ['Mozilla/5.0 (compatible; Yeti/1.1; +https://naver.me/spd)', 'Yeti'],
    ['Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)', 'Googlebot'],
  ])('%s → %s', (ua, name) => expect(classifyAiBot(ua)).toBe(name));
  it('사람 브라우저와 빈 값은 null', () => {
    expect(classifyAiBot('Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0.0.0 Safari/537.36')).toBeNull();
    expect(classifyAiBot(null)).toBeNull();
  });
});
```

- [ ] **Step 2: 실패 확인** → **Step 3: 구현**

```ts
// src/lib/aiBots.ts — 방문 기록에 남길 로봇. 긴 이름을 먼저 둔다(Claude-SearchBot 이 ClaudeBot 보다 앞).
export const AI_BOT_NAMES = [
  'OAI-SearchBot', 'ChatGPT-User', 'GPTBot', 'Claude-SearchBot', 'Claude-User', 'ClaudeBot',
  'Perplexity-User', 'PerplexityBot', 'Google-Extended', 'Googlebot', 'Bingbot', 'Yeti', 'Applebot', 'meta-externalagent', 'Amazonbot',
] as const;

export function classifyAiBot(userAgent: string | null): string | null {
  if (!userAgent) return null;
  const ua = userAgent.toLowerCase();
  return AI_BOT_NAMES.find((name) => ua.includes(name.toLowerCase())) ?? null;
}
```

```sql
-- supabase/migrations/053_ai_bot_hits.sql — AI·검색 로봇이 어느 페이지를 받아 갔는지 날짜별로 센다.
create table if not exists public.ai_bot_hits (
  day date not null default (now() at time zone 'Asia/Seoul')::date,
  bot text not null,
  path text not null,
  hits integer not null default 1,
  primary key (day, bot, path)
);
alter table public.ai_bot_hits enable row level security;   -- 정책 없음: 서비스 키와 아래 함수만 쓴다

create or replace function public.log_ai_bot_hit(p_bot text, p_path text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_bot is null or length(p_bot) > 40 or p_path is null or length(p_path) > 200 or left(p_path, 1) <> '/' then
    return;
  end if;
  insert into public.ai_bot_hits (bot, path) values (p_bot, p_path)
  on conflict (day, bot, path) do update set hits = public.ai_bot_hits.hits + 1;
end $$;
revoke all on function public.log_ai_bot_hit(text, text) from public;
grant execute on function public.log_ai_bot_hit(text, text) to anon;
```

`middleware.ts`: 시그니처를 `middleware(request: NextRequest, event: NextFetchEvent)`로 바꾸고(`NextFetchEvent`는 `next/server`), 함수 맨 위(레거시 처리보다 앞)에 넣는다.

```ts
  const bot = request.method === 'GET' ? classifyAiBot(request.headers.get('user-agent')) : null;
  if (bot && process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    event.waitUntil(
      fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/rest/v1/rpc/log_ai_bot_hit`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
          Authorization: `Bearer ${process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY}`,
        },
        body: JSON.stringify({ p_bot: bot, p_path: request.nextUrl.pathname.slice(0, 200) }),
      }).catch(() => undefined),
    );
  }
```
기록이 실패해도 응답은 그대로 나가야 한다(`catch`). 기다리지 않는다.

- [ ] **Step 4:** 테스트 PASS, `npx tsc --noEmit`. 로컬 빌드에서 `curl -A "GPTBot/1.4" http://localhost:3010/ko -o /dev/null -w "%{http_code}"`가 200(053이 운영에 없어도 페이지는 떠야 한다).
- [ ] **Step 5: 커밋** — `feat(analytics): AI·검색 로봇 방문 기록(053, 미들웨어)`
- [ ] **Step 6: 운영 DB에 053 적용 — 사용자 승인 뒤.** 방법은 루트의 `apply-migration-048.mjs`를 본떠 `apply-migration-053.mjs`를 만든다. 적용 뒤 `select * from ai_bot_hits order by day desc, hits desc limit 20`을 읽는 `ai-bot-hits-report.mjs`(읽기 전용)를 루트에 둔다.

### Task 12: 통합 확인과 배포

- [ ] **Step 1:** `npm run verify:i18n && npm test && npx tsc --noEmit`, 변경 파일 eslint, `NEXT_TURBOPACK_EXPERIMENTAL_USE_SYSTEM_TLS_CERTS=1 npm run build`.
- [ ] **Step 2:** `next start --port 3010` 뒤 `node ai-search-acceptance.mjs http://localhost:3010` → A9를 뺀 전부 PASS. 실패가 남으면 배포하지 않는다.
- [ ] **Step 3:** 화면 확인(브라우저): `/ko`, `/ko/about/facts`, `/ko/about/staff`, `/ko/contact`, `/ko/pricing`, `/ko/lifting/ulthera`, `/ko/antiaging/hilowave`, `/en/lifting/ulthera`. 접기·펴기, 휴대폰 폭, 다국어 제목.
- [ ] **Step 4:** 사용자에게 바뀐 화면 캡처와 점검표를 보내고 **머지·푸시 승인을 받는다.**
- [ ] **Step 5:** 승인 뒤 master 머지·푸시 → Netlify 배포 확인(상태 없음·수 분 걸림, `netlify` CLI로 확인) → `NODE_TLS_REJECT_UNAUTHORIZED=0 node ai-search-acceptance.mjs` 운영 PASS → `node scripts/indexnow-submit.mjs`로 바뀐 주소 제출 → 구글 서치 콘솔에서 `/ko/about/facts` 색인 요청.
- [ ] **Step 6:** 근거 문서(아티팩트)의 기준선 표 옆에 배포일을 적고 메모리(`ai-search-visibility-plan-2026-12`)를 고친다.

---

## Part B. 한국어 칼럼 12편 (주 2편, D4)

절차는 지금 칼럼과 같다(메모리 `ko-columns-2026-11`): 병원이 드라이브 폴더에 문서와 사진을 올린다 → 윤문 없이 옮긴다(`column-doc-compare.mjs`로 대조) → `status: published` + `reviewer: dr-kim` + `published:` → `npm run build:guides` → 승인 뒤 배포 → `column-published-check.mjs` → IndexNow.

| 주 | 편 | 제목(안) | `treatment` / `also` |
|---|---|---|---|
| 12월 21일 주 | 1, 2 | 스킨부스터 제품별 권장 주기와 횟수 / 울쎄라와 써마지 차이, 무엇을 먼저 받을까 | /antiaging/skinbooster · /lifting/ulthera, also /lifting/thermage |
| 12월 28일 주 | 3, 4 | 실리프팅 가격은 무엇으로 정해지나 / 울쎄라 300샷과 600샷, 부위별 샷 수와 가격 | /lifting/thread · /lifting/ulthera |
| 1월 4일 주 | 5, 6 | 압토스 실리프팅은 일반 실리프팅과 무엇이 다른가 / 실리프팅 회복 기간 | /lifting/aptos · /lifting/thread |
| 1월 11일 주 | 7, 8 | 리프팅 시술별 효과와 유지 기간 비교 / 리프팅 병원을 고를 때 확인할 것 | /lifting |
| 1월 18일 주 | 9, 10 | 힐로웨이브란 무엇인가 / 이중턱에는 온다, 울쎄라, 실리프팅 가운데 무엇이 맞나 | /antiaging/hilowave · /lifting/onda |
| 1월 25일 주 | 11, 12 | 써마지 통증과 마취 고르기 / 스킨부스터 종류와 가격 | /lifting/thermage · /antiaging/skinbooster |

- 글의 틀: 제목은 사람들이 묻는 말 그대로, 첫 문단에 답 두세 문장, 견줄 것은 표, 끝에 자주 묻는 질문 서너 개, 수치는 범위로. 본문 첫 문단에 「리브성형외과」를 한 번 적는다.
- 칼럼의 수치가 시술 페이지와 다르면 공개 전에 사용자에게 알리고 T6처럼 맞춘다.
- 한 주제는 한 편. 검색어만 바꾼 비슷한 글을 늘리지 않는다(구글 정책).
- 칼럼을 올릴 때마다 같은 주제를 병원 네이버 블로그에도 올리도록 병원에 알린다. 같은 글을 복사하지 않고 따로 쓴다(네이버 AI 브리핑은 블로그와 카페를 근거로 쓴다).

## Part C. 병원 계정으로 하는 바깥 작업 (Aside CLI)

공통: `aside guide`를 먼저 읽는다. 읽기는 `aside exec --agent claude-code --title "<일>" --timeout 9m "<지시>"`를 백그라운드로 돌리고 `aside session inspect <id>`로 결과를 본다. 지시문에 "로그인 화면이면 로그인하지 말고 NOT SIGNED IN이라고 답하라", "설정 변경·제출 금지"를 넣는다. **무엇을 바꾸거나 제출하는 일은 문안을 사용자에게 먼저 보여 주고 승인받은 뒤** 한다.

| 번호 | 일 | 필요한 것 | 끝 확인 |
|---|---|---|---|
| C1 | 구글 비즈니스 프로필: 시술 항목(울쎄라피 프라임, 써마지 FLX, 덴서티, 온다, 슈링크, 실리프팅, 보톡스, 필러, 스킨부스터), 진료시간·휴진일, 주차, 사진, 소개글(성형외과 전문의 직접 시술, 정품 인증, 신사역 4번 출구) 채우기. 이름은 「리브성형외과」 | 프로필 관리 계정(Chrome에 로그인돼 있음) | 구글 AI 모드 「리브성형외과 어때」 답의 카드 정보 |
| C1-2 | 구글 지도 후기 요청 시작(D5): 진료를 마친 분께 드리는 안내 한 줄과 후기 링크(짧은 주소·QR). 답례품과 잇지 않고 홈페이지에 적지 않는다 | 안내 문안 승인 | 후기 수 31건 → 4주 뒤 40건 |
| C2 | 모두닥, 강남언니, 바비톡, 성예사, 당근의 병원 정보를 지금 값으로(의료진 1명, 진료시간, 가격). ChatGPT 답에 아직 퇴직한 원장 이름이 나온다 | 각 사이트의 병원 관리자 계정 | ChatGPT 「리브성형외과 어때」 답의 의료진 |
| C3 | 네이버 서치어드바이저 등록과 사이트맵(T10), 플레이스 정보 일치 | 병원 공용 네이버 계정(Q3) | 네이버 `site:` 결과 수 |
| C4 | 유튜브 영상 제목·설명을 질문형으로 고치고 설명란에 칼럼 주소 | 채널 관리 권한 | 구글 AI 모드 「덴서티 써마지 차이」 근거 |
| C5 | 빙 웹마스터 AI 실적을 달마다 읽기. 12월 15일 값: 3개월(9/15~12/14) 인용 195건, 9월 90(9/21 하루 74)·10월 58·11월 39·12월 12일까지 8로 줄어드는 중. 인용 상위는 `/en/guides/ultherapy-cost-seoul` 80, `/ja/guides/book-seoul-clinic-foreigner` 46. 한국어 페이지는 합쳐 10건 안팎 | Aside 브라우저 로그인(12월 15일 사용자가 개인 계정으로 로그인함, liv-clinic.net 등록돼 있음) | 측정 기록 |
| C6 | ChatGPT·제미나이 고정 질문(Part D) | 없음(로그아웃 창으로 잰다) | 측정 기록 |
| C7 | 병원 네이버 블로그에 칼럼과 같은 주제의 글(Part B) | 병원 | 네이버 AI 브리핑 출처 |

## Part D. 측정

**세는 법:** 답 본문에 「리브성형외과」(영어 "LIV Plastic Surgery", 일본어 「LIV美容クリニック」)가 그대로 나오면 1. 「리브의원」「리프성형외과」「리팅성형외과」처럼 비슷한 이름은 세지 않고 "섞임" 칸에 적는다. 질문마다 세 번 묻고 몇 번 나왔는지 적는다.

**고정 질문 10개:** ① 신사역 리프팅 잘하는 병원 추천 ② 신사역 울쎄라 병원 추천 ③ 압토스 실리프팅 잘하는 병원 추천 ④ 신사역 성형외과 전문의가 직접 하는 실리프팅 병원 ⑤ 울쎄라 써마지 차이 ⑥ 덴서티 써마지 차이 ⑦ 울쎄라 300샷 가격 ⑧ 리브성형외과 어때 ⑨ ultherapy cost in seoul ⑩ 韓国 ウルセラ 値段 新沙 クリニック おすすめ

| 번호 | 무엇 | 어떻게 | 12월 15일 값 |
|---|---|---|---|
| M1 | 구글 AI 모드 | Chrome 확장으로 `https://www.google.com/search?udm=50&hl=ko&gl=kr&q=<질문>`(⑨는 `hl=en&gl=us`, ⑩은 `hl=ja&gl=jp`). 10초 넘게 기다린 뒤 본문과 근거 링크의 도메인을 읽는다 | 한국어 일반 질문 7개 중 0개. ⑧은 3/3(의료진 수 오류 1회, 리브의원 강남 링크 1회). ⑩ 1/1, ⑨ 0/1 |
| M2 | ChatGPT, 제미나이 | **로그아웃 상태로** 잰다: `aside exec --incognito …`. 12월 15일 값은 사용자 계정의 개인화가 섞여(질문자를 병원 운영자로 보고 답함) 기준선으로 쓰지 않는다. 개인화된 답에서도 ⑧에 퇴직한 원장 이름이 나왔다 | 기준선 없음 → Task 0에서 잰다 |
| M3 | 네이버 AI 브리핑 | Aside로 `search.naver.com`에서 ①②③⑧을 검색해 AI 브리핑의 병원 이름과 출처 종류를 읽는다 | ① 리브성형외과 없음. 출처는 네이버 블로그 5, 카페 3, 강남언니 1 |
| M4 | 서치 콘솔 「생성형 AI 기능」 보고서 | Chrome 확장. `…/performance/search-analytics/ai?resource_id=…&num_of_months=3`. 탭마다 Rows per page를 500으로 바꾸고 표를 읽는다 | 클릭 105, 노출 5,650, 한국 노출 1,965·클릭 18 |
| M5 | 서치 콘솔 검색어 | 같은 화면의 검색어 표를 노출 순으로 | 「리브성형외과」 211회·115클릭, 「리브」 16,350회·0, 「리브의원」 641회·1 |
| M6 | 통과 조건 | `node ai-search-acceptance.mjs` | 16/82 |
| M7 | AI 로봇 방문 | `node ai-bot-hits-report.mjs`(T11 뒤) | 없음 |
| M8 | 구글 지도 후기, 네이버 `site:` 결과 수 | 눈으로 | 31건, 약 61건 |
| M9 | 빙 웹마스터 AI Performance, Search Performance | Aside로 `https://www.bing.com/webmasters/aiperformance?siteUrl=https://liv-clinic.net/`(기간 3M). 월별 합계는 화면에 없어 일별 값을 더한다 | AI 인용 195건(9월 90, 10월 58, 11월 39, 12월 8), 검색 클릭 55·노출 약 1,500 |

**날짜:** 배포 전(Task 0), 2027년 1월 12일, 2027년 3월 9일. 결과는 `docs/04-report/features/ai-search-visibility.measure.md`에 표로 쌓는다(첫 측정 때 만든다).

**목표(제안값):** 3월 9일에 한국어 일반 질문 7개 가운데 2개 이상에서 「리브성형외과」가 나온다. ⑧ 답의 틀린 사실과 다른 병원 섞임이 0건이다. 서치 콘솔 한국 AI 노출이 월 1,500건이다. 구글 지도 후기가 60건이다.

## Self-Review

- 문제 F1~F11이 과제에 모두 걸려 있다: F1→T7·T9·Part B, F2→C1·C2, F3→T1·T2·C2, F4→T3, F5→T5, F6→T4, F7→T6, F8→T8, F9→T10·C3·C7, F10→T11·Part D, F11→T1·T2·Part D.
- 코드를 미리 돌려 보지는 않았다. 대신 과제마다 통과 조건을 스크립트와 테스트로 적었고, 운영 사이트에서 지금 FAIL인 것을 확인했다(기준선 16/82). 메시지 수정 목록 44건은 일치 횟수를 확인했다.
- 본문을 새로 쓰는 곳은 T2(기본 정보)와 Part B뿐이다. T7·T8은 화면에 이미 있는 값을 다시 낸다.
- 실행하는 쪽이 파일을 열어 확인해야 하는 이름: `PriceTable`의 prop, `PhysicianData`의 필드, Detail 파일 이름, `sitemapPaths.ts` 항목 모양, 각 Detail의 「시술 정보」 키.
