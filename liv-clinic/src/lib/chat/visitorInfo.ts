import 'server-only';
import { escapeSlackText } from '@/lib/chat/slack';
import { localeKoName, messengerLabelKo, staffChannelLabel } from '@/lib/chat/slackText';

// 직원에게 보이는 손님 정보 (스펙 2026-12-18 chat-ai-staff-feedback §4.1). 순수 함수 — DB 는 visitorHistory.ts 가 읽는다.
// 홈페이지가 스스로 아는 것만 적는다: 시작 화면의 별명, 사이트 언어, 브라우저(어느 앱 안에서 열었는가), 남긴 연락처, 이전 상담.
// 위챗 · LINE 계정의 닉네임이나 고유 ID는 받을 길이 없다(병원 메신저는 업무폰의 개인 계정이다).

const KST_OFFSET_MS = 9 * 60 * 60 * 1000;

/** 메신저 · SNS 앱 안의 브라우저 — 위에서부터 먼저 맞는 것 */
const IN_APP: Array<[RegExp, string]> = [
  [/MicroMessenger/i, 'WeChat'],
  [/\bLine\//i, 'LINE'],
  [/KAKAOTALK/i, 'KakaoTalk'],
  [/Instagram/i, 'Instagram'],
  [/FBAN|FBAV|FB_IAB/i, 'Facebook'],
  [/WhatsApp/i, 'WhatsApp'],
];

function deviceOf(ua: string): string | null {
  if (/iPhone/i.test(ua)) return 'iPhone';
  if (/iPad/i.test(ua)) return 'iPad';
  if (/Android/i.test(ua)) return 'Android';
  if (/Windows/i.test(ua)) return 'Windows';
  if (/Macintosh|Mac OS X/i.test(ua)) return 'Mac';
  if (/Linux/i.test(ua)) return 'Linux';
  return null;
}

/** 보통 브라우저의 이름. 앱 안의 웹뷰(Safari · Chrome 표시가 없다)는 null */
function browserOf(ua: string): string | null {
  if (/Edg(e|A|iOS)?\//i.test(ua)) return 'Edge';
  if (/SamsungBrowser\//i.test(ua)) return 'Samsung Internet';
  if (/Whale\//i.test(ua)) return 'Whale';
  if (/CriOS\//i.test(ua)) return 'Chrome';
  if (/FxiOS\/|Firefox\//i.test(ua)) return 'Firefox';
  if (/Chrome\//i.test(ua) && !/; wv\)/.test(ua)) return 'Chrome';
  if (/Version\/[\d.]+.*Safari\//i.test(ua)) return 'Safari';
  return null;
}

/**
 * 브라우저 글자(user-agent) → `iPhone · Safari` · `Android · WeChat 안에서 열람`.
 * 메신저 안에서 연 손님은 그 메신저 이름을 적는다 — 위챗으로 넘어온 손님을 알아보는 단서다. 모르는 꼴이면 null.
 */
export function describeUserAgent(userAgent: string | null | undefined): string | null {
  const ua = (userAgent ?? '').trim();
  if (!ua) return null;
  const device = deviceOf(ua);
  if (!device) return null;
  const inApp = IN_APP.find(([re]) => re.test(ua))?.[1];
  if (inApp) return `${device} · ${inApp} 안에서 열람`;
  const browser = browserOf(ua);
  return browser ? `${device} · ${browser}` : device;
}

export interface VisitorContactFields {
  email: string | null;
  messengerChannel: string | null;
  messengerHandle: string | null;
}

/** 직원에게 보이는 연락처 한 조각: `WeChat ID emma_0328` · `WhatsApp +65… · 이메일 a@b.com`. 없으면 null */
export function contactSummaryKo(c: VisitorContactFields): string | null {
  const parts: string[] = [];
  if (c.messengerChannel && c.messengerHandle) parts.push(`${messengerLabelKo(c.messengerChannel, c.messengerHandle)} ${c.messengerHandle}`);
  if (c.email) parts.push(`이메일 ${c.email}`);
  return parts.length > 0 ? parts.join(' · ') : null;
}

export interface PriorSession {
  id: string;
  createdAt: string;
  /** 그 상담의 Slack 방(보관된 방도 방 멤버는 열 수 있다). 방이 없던 상담은 null */
  slackChannelId: string | null;
  /** browser = 같은 브라우저, contact = 같은 연락처 */
  by: 'browser' | 'contact';
}

/** 한국 날짜 `10/01` */
export function kstMonthDay(iso: string): string {
  const d = new Date(Date.parse(iso) + KST_OFFSET_MS);
  return `${String(d.getUTCMonth() + 1).padStart(2, '0')}/${String(d.getUTCDate()).padStart(2, '0')}`;
}

export interface VisitorInfoArgs extends VisitorContactFields {
  visitorName: string | null;
  visitorLocale: string;
  userAgent: string | null;
  /** 손님이 카드에서 누른 병원 연락 단추 (chat_sessions.visitor_messenger_clicked) */
  messengerClicked: string | null;
  /** AI가 맡은 대화다 — 연락처가 없으면 AI가 한 번 요청한다 */
  aiAsksContact: boolean;
  /** 이전 상담 — 최근 것부터 */
  previous: PriorSession[];
}

/** 손님 정보 줄의 조각들: 별명 · 사이트 언어 · 접속 앱 · 연락처 · 이전 상담. 꾸밈 · 링크는 호출자(slackText.ts)가 붙인다 */
export function visitorInfoParts(a: VisitorInfoArgs): string[] {
  const parts: string[] = [];
  const name = (a.visitorName ?? '').replace(/\s+/g, ' ').trim();
  if (name) parts.push(`별명 ${name}`);
  parts.push(`${localeKoName(a.visitorLocale)} 사이트`);
  const app = describeUserAgent(a.userAgent);
  if (app) parts.push(app);
  const contact = contactSummaryKo(a);
  if (contact) parts.push(contact);
  else if (a.messengerClicked) parts.push(`연락처 없음 · 병원 ${staffChannelLabel(a.messengerClicked)} 을 열어 봄`);
  else parts.push(a.aiAsksContact ? '연락처 없음(AI가 요청)' : '연락처 없음');
  parts.push(a.previous.length > 0 ? `이전 상담 ${a.previous.length}건(최근 ${kstMonthDay(a.previous[0].createdAt)})` : '이전 상담 없음');
  return parts;
}

/**
 * Slack 에 올리는 손님 정보 한 줄 — 방의 첫 알림(새 문의) 아래 작은 글씨.
 * 이전 상담의 방이 있으면 그 방으로 가는 링크를 붙인다(보관된 방도 방 멤버는 열 수 있다).
 */
export function buildVisitorInfoLine(a: VisitorInfoArgs): string {
  const parts = visitorInfoParts(a).map(escapeSlackText);
  const room = a.previous[0]?.slackChannelId;
  if (room) parts[parts.length - 1] = parts[parts.length - 1].replace(/\)$/, ` <#${room}>)`);
  return ['손님 정보', ...parts].join(' · ');
}
