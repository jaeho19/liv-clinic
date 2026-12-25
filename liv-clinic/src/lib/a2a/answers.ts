/**
 * A2A 안내 에이전트의 답변. AI 모델 없이 홈페이지에 있는 사실로만 만든다.
 *
 * - 답변은 한국어 또는 영어다(광고 표현 검사가 두 언어만 다룬다). 다른 언어로 물으면 영어로 답하고 링크만 그 언어의 페이지로 건다.
 * - 진단과 처방을 하지 않고 금액과 할인을 말하지 않는다. 모든 답 끝에 전문의 상담이 필요하다고 적는다.
 * - 상담 신청을 대신 접수하지 않는다(2026-12-25 결정). 시술이 골라진 상담 페이지 주소만 돌려준다.
 */
import type { Locale } from '@/i18n/routing';
import en from '@/messages/en.json';
import ko from '@/messages/ko.json';
import { getClosedDates } from '@/lib/chat/businessHours';
import { closuresWithin, kstDateKey } from '@/lib/closureNotice';
import { SITE_INFO, SOCIAL_LINKS } from '@/lib/constants';
import { contactTreatmentValue } from '@/lib/contactTreatment';
import { CLINIC_EN } from '@/lib/llms/full';
import { CLINIC_KO, doctorKo, readMessage, treatmentLabel, type LlmsMessages } from '@/lib/llms/summary';
import { SITE_URL } from '@/lib/siteEnvironment';
import { treatmentFacts } from '@/lib/treatmentFacts';
import { TREATMENT_PAGES, treatmentPath, type TreatmentPage } from '@/lib/treatmentPages';
import type { AgentRequest, SkillId } from './intent';
import { TREATMENT_SUMMARIES } from './treatmentSummaries';

type AnswerLanguage = 'ko' | 'en';
type SkillAnswer = { skill: SkillId } & Record<string, unknown>;

export interface AgentAnswer {
  text: string;
  data: { language: AnswerLanguage; pageLanguage: Locale; answers: SkillAnswer[]; notice: string; consultationUrl: string };
}

const MESSAGES: Record<AnswerLanguage, LlmsMessages> = { ko, en };

const COPY = {
  ko: {
    clinic: { address: '주소', station: '가까운 역', hours: '진료시간', closures: '다가오는 휴진일', parking: '주차', languages: '상담 언어', doctor: '의료진', phone: '전화', directions: '오시는 길' },
    treatment: { duration: '시술 시간', anesthesia: '마취', recovery: '회복', cautions: '주의사항', more: '자세한 안내' },
    askAtConsultation: '상담에서 확인해 주세요',
    list: '홈페이지에서 안내하는 시술입니다. 어떤 시술이 맞는지는 이 창구에서 정하지 않습니다.',
    pricing: '가격은 이 창구에서 안내하지 않습니다. 가격 안내 페이지에서 확인해 주세요',
    consult: {
      lead: '이 창구는 상담 신청을 받거나 예약을 확정하지 않습니다. 지금 보낸 내용은 접수되지 않았습니다. 환자 본인이 아래 상담 페이지에서 직접 신청해 주세요. 이름과 연락처는 이 창구에 적지 마세요.',
      page: '상담 신청 페이지',
      fields: '적는 내용: 이름, 연락처, 관심 시술(희망 날짜와 시간은 적지 않아도 됩니다). 제출하기 전에 본인이 개인정보 수집에 동의해야 합니다.',
      reply: '답변',
      change: '변경과 취소',
      phone: '전화',
      messenger: `카카오톡 채널: ${SOCIAL_LINKS.kakao}`,
    },
    help: [
      '리브성형외과 안내 창구입니다. 다음 세 가지를 안내합니다.',
      '- 병원 안내: 위치, 진료시간, 주차, 상담 언어 (예: 토요일 진료시간 알려줘)',
      '- 시술 안내: 홈페이지에 공개된 시술 설명 (예: 울쎄라 시술 시간과 주의사항 알려줘)',
      '- 상담 신청 방법: 본인이 신청하는 상담 페이지 안내 (예: 써마지 상담을 신청하고 싶어요)',
    ],
    notice: `일반 안내이며 진단이나 처방이 아닙니다. 결과와 부작용은 사람마다 다르고, 시술을 정하려면 전문의 상담이 필요합니다. 시술을 받은 뒤 불편한 증상이 있으면 병원(${SITE_INFO.phone})에 바로 전화해 주세요.`,
    consultation: '상담 신청',
  },
  en: {
    clinic: { address: 'Address', station: 'Nearest station', hours: 'Hours', closures: 'Upcoming closures', parking: 'Parking', languages: 'Consultation languages', doctor: 'Doctor', phone: 'Phone', directions: 'Directions' },
    treatment: { duration: 'Treatment time', anesthesia: 'Anesthesia', recovery: 'Recovery', cautions: 'Cautions', more: 'Details' },
    askAtConsultation: 'please ask at the consultation',
    list: 'These are the treatments described on the website. This agent does not decide which one is suitable.',
    pricing: 'This agent does not quote prices. Please see the price list page',
    consult: {
      lead: 'This agent does not submit requests or confirm appointments. Nothing has been submitted. The patient needs to send the request personally on the consultation page below. Please do not send names or contact details here.',
      page: 'Consultation page',
      fields: 'Fields: name, contact number, treatment of interest (preferred date and time are optional). The patient must agree to the collection of personal information before sending it.',
      reply: 'Reply',
      change: 'Changes and cancellations',
      phone: 'Phone',
      messenger: 'Live chat on the website, WhatsApp, LINE and WeChat are also available.',
    },
    help: [
      'This is the information desk of LIV Plastic Surgery in Seoul. It covers three things.',
      '- Clinic information: location, opening hours, parking, languages (e.g. "What are the Saturday hours?")',
      '- Treatment information: descriptions published on the website (e.g. "How long does Ultherapy Prime take?")',
      '- How to request a consultation: the page where patients apply themselves (e.g. "I would like a Thermage consultation")',
    ],
    notice: `This is general information, not a diagnosis or a prescription. Results and side effects differ from person to person, and an in-person consultation with the plastic surgeon is required to decide on any treatment. If you have any discomfort after a treatment, please call the clinic right away (${SITE_INFO.phoneInternational}).`,
    consultation: 'Consultation request',
  },
} as const;

type Reply = { text: string; data: SkillAnswer };
type Context = { language: AnswerLanguage; page: (path: string) => string; treatments: TreatmentPage[]; consultationUrl: string; now: Date };

const line = (label: string, value: string) => `- ${label}: ${value}`;

function clinicInfo({ language, page, now }: Context): Reply {
  const label = COPY[language].clinic;
  const isKo = language === 'ko';
  const info = {
    address: isKo ? CLINIC_KO.address : CLINIC_EN.address,
    station: isKo ? CLINIC_KO.station : CLINIC_EN.station,
    hours: isKo ? CLINIC_KO.hours : CLINIC_EN.hours,
    parking: isKo ? CLINIC_KO.parking : `${en.contact.parkingInfo}. ${en.contact.freeParking}`,
    languages: isKo ? CLINIC_KO.languages : CLINIC_EN.languages,
    doctor: isKo ? doctorKo(ko) : CLINIC_EN.doctor,
    phone: isKo ? SITE_INFO.phone : SITE_INFO.phoneInternational,
    directions: page('/about/location'),
  };
  const upcomingClosures = closuresWithin([...getClosedDates()], kstDateKey(now));
  const { address, station, hours, ...rest } = info;
  const lines = (part: Partial<typeof info>) => Object.entries(part).map(([key, value]) => line(label[key as keyof typeof info], value));
  return {
    text: [
      isKo ? SITE_INFO.name : SITE_INFO.nameEn,
      ...lines({ address, station, hours }),
      ...(upcomingClosures.length ? [line(label.closures, upcomingClosures.join(', '))] : []),
      ...lines(rest),
    ].join('\n'),
    data: { skill: 'clinic-info', ...info, upcomingClosures },
  };
}

function treatmentInfo({ language, page, treatments }: Context): Reply {
  const copy = COPY[language];
  const raw = (key: string) => readMessage(MESSAGES[language], key);
  const pricingUrl = page('/pricing');
  const pricing = `${copy.pricing}: ${pricingUrl}`;
  const name = (t: TreatmentPage) => treatmentLabel(t, language, MESSAGES[language]);

  if (treatments.length === 0) {
    const available = TREATMENT_PAGES.map((t) => ({ id: t.id, name: name(t), url: page(treatmentPath(t)) }));
    return {
      text: [copy.list, ...available.map((t) => line(t.name, t.url)), '', pricing].join('\n'),
      data: { skill: 'treatment-info', treatments: [], available, pricingUrl },
    };
  }

  const answers = treatments.map((t) => {
    const { duration, anesthesia, recovery, cautions } = treatmentFacts(t, language, raw);
    return { id: t.id, name: name(t), summary: TREATMENT_SUMMARIES[t.id][language], duration, anesthesia, recovery, cautions, url: page(treatmentPath(t)) };
  });
  const blocks = answers.map((t) =>
    [
      t.name,
      t.summary,
      ...(['duration', 'anesthesia', 'recovery'] as const).flatMap((key) => (t[key] ? [line(copy.treatment[key], t[key])] : [])),
      line(copy.treatment.cautions, t.cautions.length ? t.cautions.join(' / ') : copy.askAtConsultation),
      line(copy.treatment.more, t.url),
    ].join('\n'),
  );
  return { text: [...blocks, pricing].join('\n\n'), data: { skill: 'treatment-info', treatments: answers, pricingUrl } };
}

function consultationRequest({ language, consultationUrl }: Context): Reply {
  const copy = COPY[language].consult;
  const isKo = language === 'ko';
  const phone = isKo ? SITE_INFO.phone : SITE_INFO.phoneInternational;
  const reply = isKo ? CLINIC_KO.reply : CLINIC_EN.reply;
  const change = isKo ? CLINIC_KO.change : en.contact.notice3;
  return {
    text: [copy.lead, line(copy.page, consultationUrl), `- ${copy.fields}`, line(copy.reply, reply), line(copy.change, change), line(copy.phone, phone), `- ${copy.messenger}`].join('\n'),
    data: { skill: 'consultation-request', submitted: false, url: consultationUrl, requiredFields: ['name', 'phone', 'treatment', 'privacy consent by the patient'], phone, reply, change },
  };
}

const ANSWER: Record<SkillId, (context: Context) => Reply> = {
  'clinic-info': clinicInfo,
  'treatment-info': treatmentInfo,
  'consultation-request': consultationRequest,
};

export function answerMessage(request: AgentRequest, now = new Date()): AgentAnswer {
  const { pageLanguage, treatments, skills } = request;
  const language: AnswerLanguage = pageLanguage === 'ko' ? 'ko' : 'en';
  const copy = COPY[language];
  const page = (path: string) => `${SITE_URL}/${pageLanguage}${path}`;
  // 상담 폼의 선택지에 있는 시술을 하나만 말했을 때 그 시술을 골라 둔다
  const only = treatments.length === 1 && contactTreatmentValue(treatments[0].id) ? treatments[0].id : null;
  const consultationUrl = page(only ? `/contact?treatment=${only}` : '/contact');

  const replies = skills.map((skill) => ANSWER[skill]({ language, page, treatments, consultationUrl, now }));
  const body = replies.length ? replies.map((r) => r.text) : [copy.help.join('\n')];
  // 상담 신청 답에는 같은 주소가 이미 있다
  const closing = skills.includes('consultation-request') ? copy.notice : `${copy.notice}\n${copy.consultation}: ${consultationUrl}`;
  return {
    text: [...body, closing].join('\n\n'),
    data: { language, pageLanguage, answers: replies.map((r) => r.data), notice: copy.notice, consultationUrl },
  };
}
