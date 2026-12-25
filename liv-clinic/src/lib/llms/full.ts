/**
 * /llms-full.txt — llms.txt 보다 자세한 한국어 · 영어판. 시술마다 설명, 시간, 마취, 회복, 주의사항, 문답을 싣는다.
 * 새 문장을 쓰지 않는다. 홈페이지에 이미 나가는 글에서 고르고, 효과 보장 · 최상급 · 할인처럼 광고로 읽힐 문장과
 * 금액은 고쳐 쓰지 않고 통째로 뺀다. 금액은 가격 안내 페이지로 보낸다.
 */
import en from '@/messages/en.json';
import ko from '@/messages/ko.json';
import { claimIssues } from '@/lib/chat/ai/guards';
import { BUSINESS_HOURS, SITE_INFO } from '@/lib/constants';
import { treatmentFacts } from '@/lib/treatmentFacts';
import { visibleTreatmentFaqs } from '@/lib/treatmentFaqs';
import { getTreatmentForeignFaqs, type TreatmentForeignId } from '@/lib/treatmentsForeign';
import { TREATMENT_PAGES, treatmentPath, type TreatmentPage } from '@/lib/treatmentPages';
import { koreanSummaryLines, LLMS_SITE, readMessage, treatmentLabel, type LlmsMessages } from './summary';

type FullLocale = 'ko' | 'en';
const MESSAGES: Record<FullLocale, LlmsMessages> = { ko, en };

/** 광고로 읽힐 말 — 채팅 AI 의 금지 표현(claimIssues)에 더해 안내 파일에서만 막는 것 */
const PROMOTIONAL =
  /즉각|즉시 효과|영구|할인|프로모션|이벤트|명품|최상|최적의 (?:결과|효과)|혁신|극대화|탁월|안전하게|안심하고|discount|promotion|permanent|immediate(?:ly)?\s+(?:lift|effect|result|improve|visible)|instant|optimal\s+(?:result|effect)|innovative|maximi[sz]|excel(?:s|lent)|premium|\bsafe(?:ly)?\b|state-of-the-art/i;
/** 효과를 낮춰 말하거나 시술 이름일 뿐인 말 — 검사하기 전에 지운다 */
const HARMLESS = /즉각적으로 나타나지 않|does not produce immediate results|반영구|semi-permanent/gi;
const PRICE = /\d[\d,]*\s*(?:만\s?)?원|KRW|₩/;

export function isPlainFact(text: string): boolean {
  const rest = text.replace(HARMLESS, '');
  return claimIssues(rest).length === 0 && !PROMOTIONAL.test(rest) && !PRICE.test(rest);
}

const LABELS = {
  ko: { duration: '시술 시간', anesthesia: '마취', recovery: '회복', cautions: '주의사항', faq: '자주 묻는 질문' },
  en: { duration: 'Treatment time', anesthesia: 'Anesthesia', recovery: 'Recovery', cautions: 'Cautions', faq: 'Questions and answers' },
} as const;

/** 레이저 제모의 본문 키만 이름이 다르다 */
const descriptionKey = (page: TreatmentPage) =>
  page.id === 'hilowave'
    ? 'treatments.antiaging.hilowave.about.body'
    : `treatments.${page.category}.${page.id === 'hair-removal' ? 'hairRemoval' : page.id}.description`;

const sentences = (text: string) => text.split(/(?<=[.!?])\s+/).filter(Boolean);

function treatmentLines(page: TreatmentPage, locale: FullLocale): string[] {
  const raw = (key: string) => readMessage(MESSAGES[locale], key);
  const label = LABELS[locale];
  const facts = treatmentFacts(page, locale, raw);
  const description = sentences(String(raw(descriptionKey(page)) ?? '')).filter(isPlainFact).join(' ');
  const cautions = facts.cautions.filter(isPlainFact);
  // 외국인 안내의 문답은 시술마다 같은 말이라 병원 정보에 한 번만 적는다
  const shared = new Set(getTreatmentForeignFaqs(page.id as TreatmentForeignId, locale).map((f) => f.q));
  const faqs = visibleTreatmentFaqs(page, locale, raw).filter((f) => !shared.has(f.q) && isPlainFact(f.q) && isPlainFact(f.a));
  return [
    `### ${treatmentLabel(page, locale, MESSAGES[locale])}`,
    '',
    `${LLMS_SITE}/${locale}${treatmentPath(page)}`,
    ...(description ? ['', description] : []),
    '',
    ...(['duration', 'anesthesia', 'recovery'] as const).flatMap((key) =>
      facts[key] && isPlainFact(facts[key]) ? [`- ${label[key]}: ${facts[key]}`] : [],
    ),
    ...(cautions.length ? [`- ${label.cautions}: ${cautions.join(' / ')}`] : []),
    ...(faqs.length ? ['', `${label.faq}:`, '', ...faqs.map((f) => `- ${f.q} ${f.a}`)] : []),
    '',
  ];
}

/** 병원 정보 영어 문장 — llms-full.txt 와 A2A 안내 에이전트가 같은 말을 쓴다. */
export const CLINIC_EN = {
  address: `${SITE_INFO.address.en}, ${SITE_INFO.postalCode}`,
  station: '1 minute on foot from Sinsa Station (Line 3, Shinbundang Line) Exit 4',
  hours: `Mon–Fri ${BUSINESS_HOURS.weekday.open}–${BUSINESS_HOURS.weekday.close}, Sat ${BUSINESS_HOURS.saturday.open}–${BUSINESS_HOURS.saturday.close} (Korea time). Closed on Sundays and Korean public holidays.`,
  doctor: 'Sooyoung Kim, M.D., board-certified plastic surgeon',
  languages: 'Korean, English, Japanese, Chinese; interpretation is arranged free of charge',
  reply: 'The clinic replies within one business day.',
} as const;

function englishFacts(): string[] {
  return [
    '## Clinic information (English)',
    '',
    `- Name: ${SITE_INFO.nameEn} (Korean: ${SITE_INFO.name})`,
    `- Address: ${CLINIC_EN.address}`,
    `- Location: ${CLINIC_EN.station}`,
    `- Hours: ${CLINIC_EN.hours}`,
    `- Phone: ${SITE_INFO.phoneInternational}`,
    `- Doctor: ${CLINIC_EN.doctor}`,
    `- Languages: ${CLINIC_EN.languages}`,
    `- Consultation request: ${LLMS_SITE}/en/contact (name, contact number, treatment of interest and consent to the collection of personal information). Live chat on the website, WhatsApp, LINE and WeChat are also available.`,
    `- Prices: ${LLMS_SITE}/en/pricing (per session, VAT not included). International patients are charged from the same list as Korean patients.`,
    '',
    'This file is general information, not a diagnosis or a prescription. Results and side effects differ from person to person, and an in-person consultation with the plastic surgeon is required to decide on any treatment.',
  ];
}

export function buildLlmsFull(): string {
  return [
    '# LIV Plastic Surgery (리브성형외과)',
    '',
    `> Detailed Korean and English edition of ${LLMS_SITE}/llms.txt, taken from the public pages of the website.`,
    '',
    ...koreanSummaryLines(MESSAGES.ko),
    `- 가격: ${LLMS_SITE}/ko/pricing (1회 기준, 부가세 별도)`,
    '',
    '이 파일은 일반 안내이며 진단이나 처방이 아닙니다. 결과와 부작용은 사람마다 다르고, 시술을 정하려면 전문의 상담이 필요합니다.',
    '',
    '## 시술 안내 (한국어)',
    '',
    ...TREATMENT_PAGES.flatMap((page) => treatmentLines(page, 'ko')),
    ...englishFacts(),
    '',
    '## Treatments (English)',
    '',
    ...TREATMENT_PAGES.flatMap((page) => treatmentLines(page, 'en')),
  ].join('\n');
}
