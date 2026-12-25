/** A2A v1.0 Agent Card — /.well-known/agent-card.json 으로 내보내고, /a2a 가 같은 카드로 요청을 검사한다. */
import { AgentCard } from '@a2a-js/sdk';
import { SITE_INFO } from '@/lib/constants';
import { SITE_URL } from '@/lib/siteEnvironment';
import type { SkillId } from './intent';

const TEXT = 'text/plain';
const JSON_TYPE = 'application/json';

type Skill = { id: SkillId; name: string; description: string; tags: string[]; examples: string[] };

const SKILLS: Skill[] = [
  {
    id: 'clinic-info',
    name: 'Clinic information (병원 안내)',
    description:
      'Location, opening hours, closures, parking and consultation languages. 위치, 진료시간, 휴진일, 주차, 상담 언어를 안내합니다. Optional data part: {"skill":"clinic-info","language":"en"}.',
    tags: ['clinic', 'location', 'hours', 'parking', 'languages', 'Seoul', 'Sinsa', '진료시간', '위치', '주차'],
    examples: ['토요일 진료시간과 주차 알려줘', '신사역에서 어떻게 가나요?', 'Where is the clinic and what are the opening hours?'],
  },
  {
    id: 'treatment-info',
    name: 'Treatment information (시술 안내)',
    description:
      'Summaries of treatments published on the website: what it is, treatment time, anesthesia, recovery and cautions. No diagnosis, prescription, recommendation or prices. 홈페이지에 공개된 시술 설명만 안내하며 진단, 처방, 가격 안내는 하지 않습니다. Optional data part: {"skill":"treatment-info","treatment":"ulthera","language":"en"}.',
    tags: ['treatment', 'lifting', 'laser', 'botox', 'filler', 'anti-aging', '시술', '리프팅', '레이저'],
    examples: ['울쎄라 시술 시간과 주의사항 알려줘', '필러와 보톡스는 어떤 시술이에요?', 'How long does Thermage FLX take and what is the recovery like?'],
  },
  {
    id: 'consultation-request',
    name: 'How to request a consultation (상담 신청 안내)',
    description:
      'Returns the consultation page, with the treatment preselected when possible, so that the patient can send the request personally. It does not submit a request, accept contact details or confirm an appointment. 상담 페이지 주소를 안내합니다. 신청을 대신 접수하거나 연락처를 받거나 예약을 확정하지 않습니다. Optional data part: {"skill":"consultation-request","treatment":"thermage","language":"ja"}.',
    tags: ['consultation', 'contact', 'appointment', '상담', '예약'],
    examples: ['써마지 상담을 신청하고 싶어요', '상담 예약은 어떻게 하나요?', 'I would like to request a consultation for Ultherapy'],
  },
];

export const AGENT_CARD: AgentCard = AgentCard.fromJSON({
  name: 'LIV Plastic Surgery information agent (리브성형외과 안내)',
  description:
    'Answers questions about LIV Plastic Surgery, a non-surgical anti-aging clinic near Sinsa Station in Seoul, using only what is published on its website. Answers are in Korean or English; links point to the page in the requested language (ko, en, ja, zh, zh-TW, vi, th, ru, fr, mn, ar). General information only: no diagnosis or prescription, and an in-person consultation with the plastic surgeon is required. Messages are not stored. 리브성형외과 홈페이지에 공개된 내용만 안내합니다.',
  version: '1.0.0',
  provider: { organization: SITE_INFO.nameEn, url: SITE_URL },
  supportedInterfaces: [{ url: `${SITE_URL}/a2a`, protocolBinding: 'JSONRPC', protocolVersion: '1.0' }],
  capabilities: { streaming: false, pushNotifications: false },
  defaultInputModes: [TEXT, JSON_TYPE],
  defaultOutputModes: [TEXT, JSON_TYPE],
  skills: SKILLS,
});
