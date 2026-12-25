/**
 * public/llms.txt 의 자동 생성 구역 두 개 — 한국어 요약, 언어별 시술 링크.
 * 손으로 적으면 진료시간이나 시술이 바뀔 때 어긋나므로 사이트가 쓰는 값에서 만든다.
 * compile-guides(tsx)가 불러온다 — next-intl 이나 seo.ts 를 import 하지 말 것.
 */
import { LOCALE_META } from '../../i18n/locales-meta';
import type { Locale } from '../../i18n/routing';
import { CLINIC_FACTS_KO } from '../clinicFactsKo';
import { BUSINESS_HOURS, SITE_INFO, SOCIAL_LINKS } from '../constants';
import { TREATMENT_PAGES, treatmentNameKey, treatmentPath, type TreatmentPage, type TreatmentPageId } from '../treatmentPages';

/** llms.txt 는 운영 주소를 그대로 적는 정적 파일이다. */
export const LLMS_SITE = 'https://liv-clinic.net';
/** 표식 이름: <!-- {이름}:start … --> … <!-- {이름}:end --> */
export const KOREAN_SUMMARY = 'korean-summary';
export const TREATMENT_LINKS = 'treatments';

export type LlmsMessages = Record<string, unknown>;

/** 'nav.contact' 같은 키로 번역 파일의 값을 꺼낸다. */
export function readMessage(messages: LlmsMessages, key: string): unknown {
  return key.split('.').reduce<unknown>((node, part) => (node as Record<string, unknown> | undefined)?.[part], messages);
}

const rows = Object.fromEntries(CLINIC_FACTS_KO.sections.flatMap((section) => section.rows ?? []));

/** 병원 정보 한국어 문장 — llms.txt 의 요약과 A2A 안내 에이전트가 같은 말을 쓴다. */
export const CLINIC_KO = {
  address: rows['주소'],
  station: rows['가까운 역'],
  hours: `평일 ${BUSINESS_HOURS.weekday.open}~${BUSINESS_HOURS.weekday.close}, 토요일 ${BUSINESS_HOURS.saturday.open}~${BUSINESS_HOURS.saturday.close}. 일요일과 공휴일은 쉽니다.`,
  parking: rows['주차'],
  languages: rows['상담 언어'],
  reply: rows['답변'],
  change: rows['변경과 취소'],
} as const;

export const doctorKo = (ko: LlmsMessages): string =>
  `${readMessage(ko, 'sections.doctors.kim.name')} ${readMessage(ko, 'sections.doctors.kim.title')}(${readMessage(ko, 'sections.doctors.kim.specialty')})`;

/** 한국어 요약. 사실은 「병원 기본 정보」(/ko/about/facts)와 같은 값이다. */
export function koreanSummaryLines(ko: LlmsMessages): string[] {
  return [
    '## 한국어 요약 (Korean summary)',
    '',
    CLINIC_FACTS_KO.lead,
    '',
    `- 주소: ${CLINIC_KO.address}`,
    `- 위치: ${CLINIC_KO.station}`,
    `- 진료시간: ${CLINIC_KO.hours}`,
    `- 전화: ${SITE_INFO.phone}`,
    `- 주차: ${CLINIC_KO.parking}`,
    `- 의료진: ${doctorKo(ko)}`,
    `- 상담 언어: ${CLINIC_KO.languages}`,
    '',
    '### 상담 신청 방법',
    '',
    `- 홈페이지 상담 예약: ${LLMS_SITE}/ko/contact 에서 이름, 연락처, 관심 시술을 적고 개인정보 수집에 동의한 뒤 신청합니다. 희망 날짜와 시간은 적지 않아도 됩니다.`,
    `- 전화: ${SITE_INFO.phone}`,
    `- 카카오톡 채널: ${SOCIAL_LINKS.kakao}`,
    `- 답변: ${CLINIC_KO.reply}`,
    `- 변경과 취소: ${CLINIC_KO.change}`,
    '- 어떤 시술이 맞는지 정하려면 전문의 상담이 필요합니다.',
  ];
}

/** 언어 이름의 영어 표기와 싣는 순서. 앞의 다섯 언어는 llms.txt 에 따로 정리한 구역(Key Pages)이 있다. */
const LANGUAGES: [Locale, string][] = [
  ['ko', 'Korean'], ['en', 'English'], ['ja', 'Japanese'], ['zh', 'Simplified Chinese'], ['zh-TW', 'Traditional Chinese'],
  ['vi', 'Vietnamese'], ['th', 'Thai'], ['ru', 'Russian'], ['fr', 'French'], ['mn', 'Mongolian'], ['ar', 'Arabic'],
];
const HAS_KEY_PAGES: readonly Locale[] = ['ko', 'en', 'ja', 'zh', 'zh-TW'];

/** 사이트의 영어 이름이 광고 문구에 가까운 레이저 4개는 평이한 이름으로 적는다. */
const PLAIN_NAME_EN: Partial<Record<TreatmentPageId, string>> = {
  pigmentation: 'Pigmentation laser',
  vascular: 'Vascular laser',
  skintone: 'Skin tone laser',
  'hair-removal': 'Laser hair removal',
};

/** 현지에서 더 널리 쓰는 이름(전에 손으로 고른 것) */
const LOCAL_NAMES: Partial<Record<Locale, Partial<Record<TreatmentPageId, string>>>> = {
  ja: { thermage: 'サーマクール(サーマジ)FLX', thread: '糸リフト' },
  'zh-TW': { thread: '埋線拉提' },
};

export function treatmentLabel(page: TreatmentPage, locale: Locale, messages: LlmsMessages): string {
  const nameEn = PLAIN_NAME_EN[page.id] ?? page.nameEn;
  const name = LOCAL_NAMES[locale]?.[page.id] ?? String(readMessage(messages, treatmentNameKey(page, locale)));
  if (locale === 'en') return PLAIN_NAME_EN[page.id] ?? name;
  return name.toLowerCase().includes(nameEn.toLowerCase()) ? name : `${name} (${nameEn})`;
}

/** 11개 언어의 시술 페이지 링크. 따로 정리한 구역이 없는 언어는 첫 화면 · 가격 · 상담 링크를 앞에 붙인다. */
export function treatmentLinkLines(messages: Record<string, LlmsMessages>): string[] {
  const lines = [
    '## Treatment pages by language',
    '',
    'General information only. Whether a treatment is suitable is decided at an in-person consultation with the plastic surgeon.',
  ];
  for (const [locale, language] of LANGUAGES) {
    const own = messages[locale];
    const link = (label: unknown, path: string) => `- [${label}](${LLMS_SITE}/${locale}${path})`;
    lines.push('', `### ${language === 'English' ? language : `${language} / ${LOCALE_META[locale].name}`}`, '');
    if (!HAS_KEY_PAGES.includes(locale)) {
      lines.push(
        link(readMessage(own, 'common.home'), ''),
        link(readMessage(own, 'nav.pricing'), '/pricing'),
        link(readMessage(own, 'nav.contact'), '/contact'),
      );
    }
    lines.push(...TREATMENT_PAGES.map((page) => link(treatmentLabel(page, locale, own), treatmentPath(page))));
  }
  return lines;
}

/** 본문에서 표식 사이만 바꾼다. 표식이 없으면 그대로 돌려준다. 줄바꿈은 파일의 것을 따른다. */
export function syncBlock(text: string, name: string, lines: readonly string[]): string {
  const start = text.match(new RegExp(`<!-- ${name}:start[^>]*-->`));
  if (!start || start.index === undefined) return text;
  const from = start.index + start[0].length;
  const to = text.indexOf(`<!-- ${name}:end -->`, from);
  if (to === -1) return text;
  const eol = text.slice(from, from + 2) === '\r\n' ? '\r\n' : '\n';
  return text.slice(0, from) + (lines.length ? `${eol}${eol}${lines.join(eol)}${eol}${eol}` : eol) + text.slice(to);
}
