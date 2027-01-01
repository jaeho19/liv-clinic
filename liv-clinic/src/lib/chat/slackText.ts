import 'server-only';
import { escapeSlackText } from '@/lib/chat/slack';
import { formatKst, formatKstTime } from '@/lib/chat/kst';
import { CONTACT_CHANNEL_LABELS, validateContactHandle, type ContactChannel } from '@/lib/chat/contactChannels';
import { guestNumber, publicVisitorName } from '@/lib/chat/roomName';
import { CHAT_CONTACT_EMAIL } from '@/lib/constants';

// Slack에 보내는 모든 문구는 여기서만 만든다 — I/O 없음, 전부 Vitest로 고정.
// 표시가 틀렸다면 원인은 세션 행이거나 이 파일의 함수 하나뿐이다.

export const LOCALE_FLAG: Record<string, string> = {
  en: '🇬🇧',
  ja: '🇯🇵',
  zh: '🇨🇳',
  'zh-TW': '🇹🇼',
  vi: '🇻🇳',
  th: '🇹🇭',
  ru: '🇷🇺',
  fr: '🇫🇷',
  mn: '🇲🇳',
  ar: '🇸🇦',
};

const LOCALE_KO_NAME: Record<string, string> = {
  en: '영어',
  ja: '일본어',
  zh: '중국어(간체)',
  'zh-TW': '중국어(번체)',
  vi: '베트남어',
  th: '태국어',
  ru: '러시아어',
  fr: '프랑스어',
  mn: '몽골어',
  ar: '아랍어',
};

export function localeFlag(locale: string): string {
  return LOCALE_FLAG[locale] ?? '🌐';
}

export function localeKoName(locale: string): string {
  return LOCALE_KO_NAME[locale] ?? locale;
}

export function adminSessionUrl(sessionId: string): string | null {
  const base = process.env.NEXT_PUBLIC_SITE_URL;
  if (!base) return null;
  return `${base.replace(/\/$/, '')}/admin/chat/${sessionId}`;
}

/** 직원에게 보이는 채널 이름 — 이메일만 한국어, 메신저는 브랜드명. 모르는 값은 그대로 둔다. */
export function staffChannelLabel(channel: string | null | undefined): string {
  if (!channel) return '';
  if (channel === 'email') return '이메일';
  return CONTACT_CHANNEL_LABELS[channel as ContactChannel] ?? channel;
}

/**
 * 연락처의 이름표 — 위챗은 아이디 꼴(영문 · 숫자 · 밑줄)이면 `WeChat ID`, 표시 이름(한자 등)이면 `WeChat 이름` (스펙 2026-12-18 §4.3).
 * 직원이 아이디로 검색할 값인지, 친구 요청에서 눈으로 찾을 이름인지 알 수 있게 한다.
 */
export function messengerLabelKo(channel: string, handle: string): string {
  const name = staffChannelLabel(channel);
  if (channel === 'wechat') return validateContactHandle('wechat', handle) ? `${name} ID` : `${name} 이름`;
  if (channel === 'line') return `${name} ID`;
  return name;
}

export type RelaySender = 'visitor' | 'operator';

/**
 * 메시지 본문 라인.
 * - visitor : 한국어 번역을 먼저 보여주고 외국어 원문을 인용으로 붙인다.
 * - operator: 직원이 쓴 한국어 원문을 보여주고 방문자에게 나간 번역문을 인용으로 붙인다.
 */
export function buildBodyLines(args: {
  sender: RelaySender;
  visitorLocale: string;
  originalText: string;
  translatedText: string | null;
}): string[] {
  const original = escapeSlackText(args.originalText);
  const translated = args.translatedText?.trim();
  const hasUsefulTranslation = Boolean(translated && translated !== args.originalText.trim());

  if (args.sender === 'operator') {
    const lines = [original];
    if (hasUsefulTranslation) {
      lines.push(`> _${args.visitorLocale} 전달:_ ${escapeSlackText(translated!)}`);
    }
    return lines;
  }

  if (hasUsefulTranslation) {
    return [escapeSlackText(translated!), `> _원문:_ ${original}`];
  }
  return [original];
}

/** 어드민 화면에서 보낸 답장임을 Slack 쪽에서 구분할 수 있게 하는 머리말. */
function operatorPrefix(senderLabel: string | null): string {
  const who = senderLabel ? ` — ${escapeSlackText(senderLabel)}` : '';
  return `↩️ _관리자 화면 답장${who}_`;
}

// ── 알림의 조각: 큰 줄 + 설명 줄 (스펙 2026-10-01 slack-room-look §3.4, 2026-10-02 slack-room-notice-trim) ────
// 손님 방에서는 slackLook.ts 가 큰 줄만 색 막대에 넣는다 — 설명 줄은 방에서 뺐다(전달 실패의 사유만 남긴다).
// 글자만 올릴 때(스레드 방식·피드·긴급 정지·꾸민 글 실패)는 아래 build…Text 가 큰 줄과 설명 줄을 이어 붙인다.

export interface NoticeParts {
  /** 큰 줄 (mrkdwn) */
  headline: string;
  /** 설명 줄들 — 기울임 표시 없는 문장 */
  notes: string[];
}

const italic = (s: string): string => `_${s}_`;

// ── 스레드 모드 (현행 문구, 변경 없음) ────────────────────────────────────

/** 루트(첫) 메시지 — 세션 컨텍스트를 헤더로 붙인다. */
export function buildRootText(args: {
  sessionId: string;
  sender: RelaySender;
  senderLabel: string | null;
  visitorName: string | null;
  visitorLocale: string;
  visitorEmail: string | null;
  originalText: string;
  translatedText: string | null;
}): string {
  const flag = localeFlag(args.visitorLocale);
  const name = args.visitorName || '익명';
  const headline = args.sender === 'visitor' ? '새 채팅 문의' : '채팅 세션';
  const lines = [`${flag} *${headline}* — ${escapeSlackText(name)} (${args.visitorLocale})`];
  if (args.visitorEmail) lines.push(`✉️ ${escapeSlackText(args.visitorEmail)}`);
  lines.push('');
  if (args.sender === 'operator') lines.push(operatorPrefix(args.senderLabel));
  lines.push(...buildBodyLines(args));

  const url = adminSessionUrl(args.sessionId);
  if (url) {
    lines.push('');
    lines.push(`🔗 <${url}|관리자 화면에서 열기>`);
  }
  lines.push('');
  lines.push('_이 스레드에 답글을 달면 방문자에게 번역되어 전달됩니다._');
  return lines.join('\n');
}

/** 스레드 후속 메시지 — 본문만 (운영자면 머리말 1줄). 방 모드의 관리자 화면 답장 미러에도 쓴다. */
export function buildReplyText(args: {
  sender: RelaySender;
  senderLabel: string | null;
  visitorLocale: string;
  originalText: string;
  translatedText: string | null;
}): string {
  const lines = args.sender === 'operator' ? [operatorPrefix(args.senderLabel)] : [];
  lines.push(...buildBodyLines(args));
  return lines.join('\n');
}

/** 연락처 알림이 올라가는 곳: 손님 방 / #해외문의 스레드 / 붙일 곳이 없어 #해외문의에 단독 게시. */
export type ContactNoticeMode = 'room' | 'thread' | 'standalone';

const FOLLOWUP_CLASSIFIED_NOTE = "'오늘 연락할 손님'으로 분류했습니다.";

export interface ContactNoticeArgs {
  channelLabel: string;
  handle: string;
  mode: ContactNoticeMode;
  followup: boolean;
  /** 단독 게시(mode='standalone')일 때 붙이는 관리자 화면 주소 */
  adminUrl: string | null;
  /** 같은 손님의 이전 상담이 있으면 그 한 줄(priorSessionsNote) — 막대 아래 작은 글씨 (스펙 2026-12-18 §4.2) */
  priorNote?: string | null;
}

/** 이전 상담 한 줄: `같은 손님의 이전 상담 2건 · 최근 10/01 <#C…>`. 없으면 null */
export function priorSessionsNote(previous: ReadonlyArray<{ createdAt: string; slackChannelId: string | null }>): string | null {
  if (previous.length === 0) return null;
  const latest = previous[0];
  const day = formatKst(latest.createdAt).slice(0, 5);
  return `같은 손님의 이전 상담 ${previous.length}건 · 최근 ${day}${latest.slackChannelId ? ` <#${latest.slackChannelId}>` : ''}`;
}

/** 연락처 알림의 큰 줄 — 📱 알림과, 시작 화면에서 이메일을 넣은 손님의 첫 알림(초록 막대)이 같이 쓴다. */
export function contactNoticeHeadline(channelLabel: string, handle: string): string {
  return `📱 *손님이 연락처를 남겼습니다* — ${channelLabel}: ${escapeSlackText(handle)}`;
}

/**
 * 손님이 연락처를 남겼을 때 올리는 글의 조각 (스펙 2026-10-01 §4.5 b).
 * - followup=false(CHAT_FOLLOWUP=off): '오늘 연락할 손님' 안내를 붙이지 않는다 — 요약도 번역본도 올라오지 않기 때문이다.
 * - 번역본은 방에만 올라오므로 그 안내는 mode='room'에만 붙인다.
 */
export function contactNoticeParts(args: ContactNoticeArgs): NoticeParts & { link: string | null } {
  const headline = contactNoticeHeadline(args.channelLabel, args.handle);
  let notes: string[];
  if (!args.followup) {
    notes = ['이 연락처로 먼저 연락해 주세요.'];
  } else if (args.mode === 'room') {
    notes = [
      FOLLOWUP_CLASSIFIED_NOTE,
      '이 방에 한국어로 답을 쓰면 바로 아래에 번역본이 올라옵니다. 복사해서 위챗·왓츠앱·메일에 붙여 넣으세요.',
      '방에 답을 쓰면 목록에서 빠집니다. 상담이 끝나면 방을 보관(완료)해 주세요.',
    ];
  } else if (args.mode === 'thread') {
    notes = [FOLLOWUP_CLASSIFIED_NOTE, '이 스레드에 답글을 쓰면 목록에서 빠집니다.'];
  } else {
    notes = [FOLLOWUP_CLASSIFIED_NOTE, '관리자 화면에서 답하면 목록에서 빠집니다.'];
  }
  const link = args.mode === 'standalone' && args.adminUrl ? `🔗 <${args.adminUrl}|관리자 화면에서 열기>` : null;
  return { headline, notes, link };
}

/** 연락처 알림을 글자만으로 — 큰 줄, 기울임 설명 줄, (단독 게시면) 관리자 링크. */
export function buildContactText(args: ContactNoticeArgs): string {
  const p = contactNoticeParts(args);
  return [p.headline, ...(args.priorNote ? [args.priorNote] : []), ...p.notes.map(italic), ...(p.link ? [p.link] : [])].join('\n');
}

export interface MessengerClickArgs {
  channel: ContactChannel;
  sessionId: string;
  /** 번역본이 이 방에 올라오는 경우(방 모드 + CHAT_FOLLOWUP 켜짐)에만 그 안내를 붙인다 */
  copyHint: boolean;
}

/** 손님이 카드에서 병원 연락 단추를 눌렀을 때 방/스레드에 올리는 글의 조각 (§4.5 b). */
export function messengerClickParts(args: MessengerClickArgs): NoticeParts {
  // 손님 화면의 카드가 "이 번호를 보내 달라"고 안내한다 — 메신저에 온 첫 글에서 이 번호를 찾는다
  const number = guestNumber(args.sessionId);
  let headline: string;
  if (args.channel === 'wechat') {
    headline = `📲 손님이 병원 WeChat 아이디·QR을 확인했습니다 — 업무폰 WeChat에서 친구 요청과 손님 번호 ${number} 메시지를 확인해 주세요.`;
  } else if (args.channel === 'email') {
    headline = `📲 손님이 병원 이메일 주소를 확인했습니다 — ${CHAT_CONTACT_EMAIL} 메일함에서 손님 번호 ${number} 가 담긴 메일을 확인해 주세요.`;
  } else {
    const label = CONTACT_CHANNEL_LABELS[args.channel];
    headline = `📲 손님이 ${label}으로 이어가기를 눌렀습니다 — 병원 ${label}에서 손님 번호 ${number} 가 담긴 메시지를 확인해 주세요.`;
  }
  return { headline, notes: args.copyHint ? ['이 방에 답을 쓰면 번역본이 아래에 올라옵니다.'] : [] };
}

/** 단추 알림을 글자만으로 — 한 줄. */
export function buildMessengerClickText(args: MessengerClickArgs): string {
  const p = messengerClickParts(args);
  return [p.headline, ...p.notes].join(' ');
}

/**
 * 직원이 방에 「연결 위챗 小雨」라고 써서 메신저 이름을 적어 뒀을 때의 확인 한 줄 (messengerLink.ts).
 * 그 글이 손님에게 가지 않았음을 같은 줄에서 알린다 — 방 본문에 쓴 글은 보통 손님에게 가기 때문이다.
 * 이 줄이 방에 남아 있어 Slack 검색창에 메신저 이름(小雨)을 넣어도 방이 찾아진다.
 */
export function messengerLinkedHeadline(label: string, name: string): string {
  return `🔗 *메신저 이름을 적어 두었습니다* — ${escapeSlackText(label)}: ${escapeSlackText(name)} (손님에게 보내지 않음)`;
}

/** 메신저 이름을 DB에 적지 못했을 때(059 적용 전 · 일시 오류). 그 글은 이 경우에도 손님에게 보내지 않는다 */
export const MESSENGER_LINK_FAILED = '⚠️ *메신저 이름을 적어 두지 못했습니다* — 손님에게는 보내지 않았습니다. 잠시 뒤 다시 써 주세요.';

/** 직원 답글의 번역본 — 번역문만 담는다. 휴대폰 Slack의 "텍스트 복사"가 메시지 전체를 복사하므로 머리말·꾸밈을 붙이지 않는다 (§4.5 d). */
export function buildTranslationCopyText(translated: string): string {
  return escapeSlackText(translated);
}

export const EVENT_HINT_SENTENCE = '가격 문의로 보여 손님에게 이벤트 링크를 자동으로 보냈습니다. 가격은 직접 답해 주세요.';
/** 손님 방의 색 막대에 넣는 짧은 문장 — 방의 알림은 큰 줄만 올린다 (스펙 2026-10-02 slack-room-notice-trim). 글자만 문구는 위 문장 그대로다. */
export const EVENT_HINT_SHORT = '이벤트 링크를 자동으로 보냈습니다';

/** 가격 문의에 이벤트 링크가 자동으로 나갔음을 직원에게 알린다 (§4.10). */
export function buildEventHintNote(url: string): string {
  return [`🎁 ${italic(EVENT_HINT_SENTENCE)}`, url].join('\n');
}

// ── 방 모드 ─────────────────────────────────────────────────────────────

export interface RoomSessionInfo {
  sessionId: string;
  visitorName: string | null;
  visitorLocale: string;
  visitorEmail: string | null;
  /** 손님이 남긴 연락처 한 조각(visitorInfo.contactSummaryKo — `WeChat ID emma_0328`). 있으면 이메일 대신 이것을 적는다 */
  visitorContact?: string | null;
}

/**
 * 채널 주제: 🇻🇳 Thu Nguyen · 베트남어 · 손님 번호 4827 · thu@example.com · <관리자 링크> (250자 절단).
 * 손님이 연락처를 남기면 주제를 다시 쓴다 — 방 위쪽에서 늘 보인다(방은 비공개 채널이라 방 멤버만 본다).
 */
export function buildRoomTopic(s: RoomSessionInfo): string {
  const parts = [
    `${localeFlag(s.visitorLocale)} ${escapeSlackText(s.visitorName || '익명')}`,
    localeKoName(s.visitorLocale),
    `손님 번호 ${guestNumber(s.sessionId)}`,
  ];
  if (s.visitorContact) parts.push(escapeSlackText(s.visitorContact));
  else if (s.visitorEmail) parts.push(escapeSlackText(s.visitorEmail));
  const url = adminSessionUrl(s.sessionId);
  if (url) parts.push(`<${url}|관리자 화면에서 열기>`);
  return parts.join(' · ').slice(0, 250);
}

export const ROOM_FOOTER =
  '_이 채널에 쓰면 손님에게 번역되어 전달됩니다. 직원끼리 메모는 스레드로 남겨 주세요._';
export const ROOM_AUTO_ACK_NOTE =
  '_손님에게는 접수 안내(예상 시간·연락처 요청·시술과 방문일 질문)가 자동으로 나갔습니다._';
/** 시작 화면에서 이메일을 넣은 손님의 방 첫 메시지에 붙이는 꼬리말 (§4.5 b). */
export const ROOM_EMAIL_CONTACT_NOTE =
  "_이메일을 남긴 손님입니다 — '오늘 연락할 손님'으로 관리됩니다. 이 방에 답을 쓰면 번역본이 아래에 올라옵니다._";

function joinHead(parts: Array<string | null | undefined>): string {
  return parts.filter((p): p is string => Boolean(p && p.length > 0)).join(' · ');
}

/** 방의 첫 메시지(손님 첫 발신): 전원 멘션 + 접수 시각 + 본문 + 꼬리말 2줄 (+ 연락처 꼬리말) */
export function buildRoomFirstText(args: {
  mentionAll: string;
  receivedAt: string;
  visitorLocale: string;
  originalText: string;
  translatedText: string | null;
  /** 연락처가 이미 있는 손님이면 ROOM_EMAIL_CONTACT_NOTE */
  contactNote?: string | null;
}): string {
  const head = joinHead(['🔴 *새 문의*', args.mentionAll, `📥 ${formatKst(args.receivedAt)}`]);
  const lines = [
    head,
    ...buildBodyLines({
      sender: 'visitor',
      visitorLocale: args.visitorLocale,
      originalText: args.originalText,
      translatedText: args.translatedText,
    }),
    '',
    ROOM_FOOTER,
    ROOM_AUTO_ACK_NOTE,
  ];
  if (args.contactNote) lines.push(args.contactNote);
  return lines.join('\n');
}

export interface RoomFirstNoticeArgs {
  receivedAt: string;
  sessionId: string;
  /** 연락처가 이미 있는 손님이면 ROOM_EMAIL_CONTACT_NOTE */
  contactNote?: string | null;
  /** 손님 정보 한 줄(visitorInfo.buildVisitorInfoLine) — 새 문의 줄 아래 작은 글씨로 (스펙 2026-12-18 §4.1) */
  infoLine?: string | null;
}

/**
 * 방의 첫 알림(새 문의)의 큰 줄 — 손님 글을 손님 이름표로 따로 올릴 때 그 바로 뒤에 붙는다 (slack-room-look §3.4).
 * 손님 방의 색 막대에는 이 한 줄만 올린다 (스펙 2026-10-02 slack-room-notice-trim).
 * 손님 번호는 방 이름, 여기, 방 주제에 적는다(검색으로 방을 찾는다). 백틱 = 코드 글씨.
 */
export function roomFirstNoticeHeadline(args: { receivedAt: string; sessionId: string }): string {
  return `*새 문의* · 📥 ${formatKst(args.receivedAt)} · 손님 번호 \`${guestNumber(args.sessionId)}\``;
}

/** 첫 알림을 글자만으로 — 꾸민 알림이 거부됐을 때만 쓴다(손님 글은 이미 이름표로 올라가 있다). */
export function buildRoomFirstNoticeText(args: RoomFirstNoticeArgs): string {
  const lines = [`🔴 *새 문의* · 📥 ${formatKst(args.receivedAt)} · 손님 번호 ${guestNumber(args.sessionId)}`];
  if (args.infoLine) lines.push(args.infoLine);
  lines.push(ROOM_FOOTER, ROOM_AUTO_ACK_NOTE);
  if (args.contactNote) lines.push(args.contactNote);
  return lines.join('\n');
}

export const ROOM_REOPENED_LEAD = '🔔 *완료했던 문의에 손님이 다시 말을 걸었습니다*';

/** 방의 손님 후속 메시지: 담당자(또는 전원) 멘션 + 시각 + 본문. reopened면 🔔 머리말 */
export function buildRoomVisitorText(args: {
  mention: string;
  receivedAt: string;
  reopened: boolean;
  visitorLocale: string;
  originalText: string;
  translatedText: string | null;
}): string {
  const lead = args.reopened ? ROOM_REOPENED_LEAD : null;
  const head = joinHead([lead, args.mention, formatKstTime(args.receivedAt)]);
  return [
    head,
    ...buildBodyLines({
      sender: 'visitor',
      visitorLocale: args.visitorLocale,
      originalText: args.originalText,
      translatedText: args.translatedText,
    }),
  ].join('\n');
}

// ── #해외문의 피드 / 확대 알림 / 실패 알림 ───────────────────────────────

export type FeedKind = 'new' | 'resolved' | 'closed' | 'reopened' | 'escalated' | 'contact' | 'booking';

export function buildFeedLine(args: {
  kind: FeedKind;
  visitorName: string | null;
  visitorLocale: string;
  channelId: string | null;
  at: string;
  assignedLabel?: string | null;
  minutes?: number;
  /** kind='contact'일 때 남긴 채널 이름 (WeChat, 이메일 …) */
  contactLabel?: string | null;
  /** kind='booking'일 때 가예약 날짜·시각 — `10/14(수) 14:00` */
  bookingWhen?: string | null;
}): string {
  // #해외문의 는 방 멤버가 아닌 사람도 볼 수 있다 — 별명 칸에 연락처를 적은 손님은 익명으로 적는다 (스펙 2026-12-18 §4.1)
  const name = escapeSlackText(publicVisitorName(args.visitorName) || '익명');
  const link = args.channelId ? `<#${args.channelId}>` : null;
  const when = formatKst(args.at);
  const who = args.assignedLabel ? `담당 ${escapeSlackText(args.assignedLabel)}` : null;
  switch (args.kind) {
    case 'new':
      return joinHead(['🔴 새 문의', `${localeFlag(args.visitorLocale)} ${name}`, link, when]);
    case 'resolved':
      return joinHead(['✅ 완료', name, who, when]);
    case 'closed':
      return joinHead(['✅ 종료 안내 보냄', name, who, when]);
    case 'reopened':
      return joinHead(['🔄 다시 열림', name, link, when]);
    case 'escalated':
      return joinHead([`🚨 ${args.minutes ?? 30}분째 미응답`, name, link]);
    case 'contact':
      return joinHead(['📋 연락처 남김', `${localeFlag(args.visitorLocale)} ${name}`, args.contactLabel, link, when]);
    case 'booking':
      return joinHead(['🗓 가예약', `${localeFlag(args.visitorLocale)} ${name}`, args.bookingWhen, link, when]);
  }
}

// ── AI 1차 응대 (스펙 2026-10-02 chat-ai-first-response §4.11, 2026-10-22 chat-ai-slack-transcript) ───────────────
// 방 안에 새로 생기는 글: AI가 손님에게 한 답의 한국어 번역 전문(이름표 `AI 응대`), 가예약(파란 막대), 직원 확인 필요(빨간 막대),
// 대화가 멈췄을 때의 요약 1개(이름표 `AI 응대`). 멘션은 가예약과 직원 확인 필요에만 붙는다 — 호출자가 최상위 text 에 둔다(막대 안에는 넣지 않는다).

export interface AiReplyArgs {
  /** 손님에게 나간 답 (손님 언어) */
  sentText: string;
  /** 그 답의 한국어 번역. null = 번역 실패 → 나간 글을 그대로 올리고 표시한다 */
  koreanText: string | null;
  /** 이 답에 쓰인 가격 줄 — `써마지 FLX · 600샷 2,400,000원~` 꼴. 번역이 금액을 빠뜨렸거나 번역이 실패했을 때만 붙인다 */
  quoted: string[];
}

export const AI_TRANSLATION_FAILED_NOTE = '_(번역 실패 — 손님에게 나간 글 그대로)_';

/** 손님에게 나간 글의 금액(`KRW 1,234,000`) 가운데 번역문에 없는 것. 쉼표는 무시하고, 앞뒤에 다른 숫자가 붙은 것은 없는 것으로 본다. */
export function missingAmounts(sentText: string, koreanText: string): string[] {
  const korean = koreanText.replace(/,/g, '');
  const amounts = [...sentText.matchAll(/KRW\s*(\d[\d,]*)/g)].map((m) => m[1].replace(/,/g, ''));
  return [...new Set(amounts)].filter((a) => !new RegExp(`(?<!\\d)${a}(?!\\d)`).test(korean));
}

/**
 * `AI 응대` 글의 본문 — 손님에게 나간 답의 한국어 번역 전문 (스펙 2026-10-22 chat-ai-slack-transcript §1).
 * 번역이 금액을 빠뜨렸거나 번역이 실패했으면 프로그램이 만든 정확한 금액 줄을 붙인다. 실패면 나간 글 그대로 + 표시.
 */
export function buildAiReplyBody(args: AiReplyArgs): string {
  const failed = args.koreanText === null;
  const shown = (args.koreanText ?? args.sentText).trim();
  const lines = [escapeSlackText(shown || '손님에게 답했습니다.')];
  if (args.quoted.length > 0 && (failed || missingAmounts(args.sentText, args.koreanText ?? '').length > 0)) {
    lines.push(`> 안내한 금액: ${args.quoted.map(escapeSlackText).join(' / ')}`);
  }
  if (failed) lines.push(AI_TRANSLATION_FAILED_NOTE);
  return lines.join('\n');
}

/** `AI 응대` 글을 글자만으로 — 스레드 방식이거나 꾸민 글을 못 올릴 때. */
export function buildAiReplyText(args: AiReplyArgs): string {
  return `💬 _AI 응대_\n${buildAiReplyBody(args)}`;
}

export interface AiSummaryArgs {
  /** 요약한 구간의 첫 글 · 마지막 글 시각 */
  from: string;
  until: string;
  /** 그 구간의 손님 글 수 */
  visitorMessages: number;
  /** AI가 쓴 요약. null = 요약 실패 → notes 를 대신 올린다 */
  summary: { asked: string; answered: string; todo: string } | null;
  /** 그 구간 AI 차례들의 요지 (요약 실패 때만 쓴다) */
  notes: string[];
}

const hm = (iso: string): string => formatKstTime(iso).replace(' KST', '');

/** 대화가 멈췄을 때의 `AI 응대 요약` 본문 (스펙 2026-10-22 chat-ai-slack-transcript §2). 멘션 없음. */
export function buildAiSummaryBody(args: AiSummaryArgs): string {
  const range = hm(args.from) === hm(args.until) ? hm(args.from) : `${hm(args.from)}~${hm(args.until)}`;
  const head = ['📝 *AI 응대 요약*', range, `손님 글 ${args.visitorMessages}개`];
  if (!args.summary) head.push('자동 요약 실패 — 차례별 요지');
  const lines = [head.join(' · ')];
  if (args.summary) {
    lines.push(`• 물은 것: ${escapeSlackText(args.summary.asked)}`);
    lines.push(`• 답한 것: ${escapeSlackText(args.summary.answered)}`);
    if (args.summary.todo.trim()) lines.push(`• 직원이 할 일: ${escapeSlackText(args.summary.todo.trim())}`);
  } else {
    for (const note of args.notes) if (note.trim()) lines.push(`• ${escapeSlackText(note.trim())}`);
  }
  return lines.join('\n');
}

export interface BookingNoticeArgs {
  /** 찬 뒤에 날짜·시각·인원·연락처가 바뀐 것이면 true */
  changed: boolean;
  /** booking.bookingSummaryKo — `10/14(수) 14:00 · 2명 · 울쎄라피 프라임 · WhatsApp +65… · Emma` */
  summary: string;
  /** 손님에게 안내한 채팅 예약 혜택 (offers.benefitKo — `혜택: 5% + …`). 제안형 응대가 꺼진 대화는 없다 */
  benefit?: string | null;
}

const withBenefit = (args: BookingNoticeArgs): string =>
  args.benefit ? `${escapeSlackText(args.summary)} · ${escapeSlackText(args.benefit)}` : escapeSlackText(args.summary);

const bookingTitle = (changed: boolean): string => (changed ? '가예약 변경' : '가예약');

/** 가예약 알림의 큰 줄 — 손님 방의 파란 막대. */
export function bookingNoticeHeadline(args: BookingNoticeArgs): string {
  return `🗓 *${bookingTitle(args.changed)}* · ${withBenefit(args)}`;
}

/** 가예약 알림을 글자만으로. */
export function buildBookingNoticeText(args: BookingNoticeArgs & { mention: string }): string {
  return joinHead([[`🗓 *${bookingTitle(args.changed)}*`, args.mention].filter(Boolean).join(' '), withBenefit(args)]);
}

// ── 리브 CRM 의 결과 (049 · 리브 CRM 저장소 docs/crm-inbox.md §2) ─────────────────────

export type CrmState = 'waiting' | 'held' | 'confirmed' | 'visited' | 'no_show' | 'canceled';

export interface CrmResultNoticeArgs {
  state: CrmState;
  /** 지금까지 옮겨 둔 상태 — 처음이면 null */
  prevState: CrmState | null;
  /** 'YYYY-MM-DD HH:MM'(한국 시각) */
  visitAt: string | null;
  holdUntil: string | null;
}

const CRM_WEEKDAY_KO = ['일', '월', '화', '수', '목', '금', '토'] as const;
const CRM_MINUTE_RE = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}:\d{2})$/;

/** 'YYYY-MM-DD HH:MM' → `12/5(금) 14:00`. 꼴이 틀리면 null */
export function crmWhenKo(v: string | null): string | null {
  const m = v ? CRM_MINUTE_RE.exec(v) : null;
  if (!m) return null;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  if (Number.isNaN(d.getTime()) || d.getUTCDate() !== Number(m[3])) return null;
  return `${d.getUTCMonth() + 1}/${d.getUTCDate()}(${CRM_WEEKDAY_KO[d.getUTCDay()]}) ${m[4]}`;
}

/** CRM 결과 알림의 큰 줄 — 손님 방의 막대(가예약 · 확정은 파랑, 그 밖은 회색). 직원 멘션은 하지 않는다 */
export function crmResultHeadline(args: CrmResultNoticeArgs): string {
  const when = crmWhenKo(args.visitAt);
  switch (args.state) {
    case 'waiting':
      if (args.prevState === 'held') return '🏥 *CRM · 가예약이 풀렸습니다* · 기한 안에 확정하지 않아 다시 대기';
      if (args.prevState) return '🏥 *CRM · 다시 대기*';
      return '🏥 *CRM 통합예약관리에 들어갔습니다* · 대기';
    case 'held': {
      const until = crmWhenKo(args.holdUntil);
      return joinHead(['🏥 *CRM · 가예약을 잡았습니다*', when, until ? `${until}까지 확정하지 않으면 풀림` : null]);
    }
    case 'confirmed':
      return joinHead(['✅ *CRM · 예약 확정*', when, '손님에게 확정을 알려 주세요']);
    case 'visited':
      return joinHead(['🏥 *CRM · 내원*', when]);
    case 'no_show':
      return joinHead(['🏥 *CRM · 노쇼*', when]);
    case 'canceled':
      return '🏥 *CRM · 예약 취소*';
  }
}

/** CRM 결과 알림을 글자만으로(스레드 방식 · 꾸민 글 실패). */
export function buildCrmResultText(args: CrmResultNoticeArgs): string {
  return crmResultHeadline(args);
}

/** 관리자 채팅 화면의 가예약 줄 끝 — `CRM: 가예약 12/5(금) 14:00` */
export function crmResultShortKo(args: Pick<CrmResultNoticeArgs, 'state' | 'visitAt'>): string {
  const when = crmWhenKo(args.visitAt);
  const label: Record<CrmState, string> = {
    waiting: '대기',
    held: '가예약',
    confirmed: '예약 확정',
    visited: '내원',
    no_show: '노쇼',
    canceled: '취소',
  };
  return `CRM: ${label[args.state]}${when && args.state !== 'waiting' && args.state !== 'canceled' ? ` ${when}` : ''}`;
}

/** AI가 답을 내지 못했을 때의 사유 (접수 안내가 대신 나갔다) */
export const AI_FALLBACK_REASON = '자동 응대가 답하지 못했습니다';
/** 대화 하나에서 AI가 낼 수 있는 답의 한도에 닿았을 때의 사유 */
export const AI_SESSION_CAP_REASON = 'AI 응답 한도에 닿았습니다';

export interface StaffNeededArgs {
  /** 짧은 사유 — 목록이 없을 때(자동 응대 실패 · 한도 · 예전 답)의 한 줄에 쓴다 */
  reason: string | null;
  mention: string;
  /** 직원이 확인하거나 답해야 할 것 — 질문 하나에 항목 하나 (스펙 2026-12-18 §3). 있으면 목록으로 올린다 */
  checks?: readonly string[];
  /** AI가 손님에게 이미 답한 것(요지) — 확인할 것과 가르려고 목록 아래에 한 줄 */
  answered?: string | null;
}

/**
 * 직원 확인 필요 알림의 큰 줄 — 손님 방의 빨간 막대.
 * 확인할 항목이 있으면 `🙋 [직원 확인 필요] 6건`(목록은 그 아래), 없으면 지금까지의 `🙋 직원 확인 필요 · 사유`.
 */
export function staffNeededHeadline(reason: string | null, checkCount = 0): string {
  if (checkCount > 0) return `🙋 *[직원 확인 필요]* ${checkCount}건`;
  return joinHead(['🙋 *직원 확인 필요*', reason ? escapeSlackText(reason) : null]);
}

/** 확인할 항목의 목록 — 한 줄에 하나 */
export function staffChecksBody(checks: readonly string[]): string {
  return checks.map((c) => `• ${escapeSlackText(c)}`).join('\n');
}

/** 목록 아래 한 줄 — 확인할 것과 이미 답한 것을 가른다 */
export function staffAnsweredNote(answered: string): string {
  return `AI가 이미 답한 것: ${escapeSlackText(answered)}`;
}

/** 알림 미리보기 한 줄 — 첫 항목과 나머지 건수 */
export function staffNeededFallback(checks: readonly string[]): string {
  const rest = checks.length > 1 ? ` 외 ${checks.length - 1}건` : '';
  return `🙋 [직원 확인 필요] ${checks.length}건 — ${escapeSlackText(checks[0] ?? '')}${rest}`;
}

/** 직원 확인 필요 알림을 글자만으로. */
export function buildStaffNeededText(args: StaffNeededArgs): string {
  const checks = args.checks ?? [];
  if (checks.length === 0) {
    return joinHead([['🙋 *직원 확인 필요*', args.mention].filter(Boolean).join(' '), args.reason ? escapeSlackText(args.reason) : null]);
  }
  const lines = [[staffNeededHeadline(args.reason, checks.length), args.mention].filter(Boolean).join(' '), staffChecksBody(checks)];
  if (args.answered?.trim()) lines.push(italic(staffAnsweredNote(args.answered.trim())));
  return lines.join('\n');
}

export function buildEscalationText(args: {
  level: 1 | 2 | 3;
  minutes: number;
  mention: string;
  assigneeMention: string | null;
}): string {
  if (args.level === 3) return `🚨 ${args.mention} ${args.minutes}분째 미응답입니다.`;
  if (args.level === 2 && args.assigneeMention) {
    return `⏰ ${args.mention} ${args.minutes}분째 답이 없습니다 · 담당 ${args.assigneeMention} 님이 응답하지 않아 전원에게 알립니다.`;
  }
  return `⏰ ${args.mention} ${args.minutes}분째 답이 없습니다.`;
}

/**
 * 재촉 알림의 큰 줄 — 손님 방의 빨간 막대에는 이 한 줄만 올린다. 멘션은 넣지 않는다:
 * 막대 안의 멘션이 알림을 만드는지 확인하지 못했으므로 호출자가 최상위 text에 따로 둔다 (slack-room-look §3.3).
 */
export function escalationNoticeHeadline(args: { level: 1 | 2 | 3; minutes: number }): string {
  return args.level === 3 ? `🚨 *${args.minutes}분째 미응답입니다.*` : `⏰ *${args.minutes}분째 답이 없습니다.*`;
}

const FAILURE_REASON_KO: Record<string, string> = {
  session_not_found: '이 스레드는 상담과 연결돼 있지 않습니다. 사이드바의 손님 방(날짜-이름으로 된 방) 본문에 답해 주세요',
  empty_text: '내용이 비어 있습니다',
  error: '서버 오류가 났습니다. 관리자 화면에서 다시 보내 주세요',
};

const failureReason = (reason: string): string => FAILURE_REASON_KO[reason] ?? escapeSlackText(reason);

export function buildDeliveryFailureText(reason: string): string {
  return `⚠️ 방금 답글이 손님에게 전달되지 않았습니다 · 사유: ${failureReason(reason)}`;
}

/** 전달 실패 알림의 조각 — 손님 방의 빨간 막대에 넣는다. */
export function deliveryFailureParts(reason: string): NoticeParts {
  return { headline: '⚠️ *방금 답글이 손님에게 전달되지 않았습니다*', notes: [`사유: ${failureReason(reason)}`] };
}

// ── "오늘 연락할 손님" 하루 두 번 요약 (스펙 2026-10-01 §4.5 c) ────────────────

export interface FollowupDigestItem {
  visitorName: string | null;
  visitorLocale: string;
  /** 'WeChat', '이메일' 등. 여러 개면 ', '로 이은 것 */
  contactLabel: string;
  /** 손님이 답을 기다리기 시작한 시각 (chat_sessions.awaiting_since) */
  awaitingSince: string;
  /** 방 채널 ID. 방이 없으면(스레드 방식) null */
  channelId: string | null;
  /** 방이 없을 때 대신 붙이는 관리자 화면 주소 */
  adminUrl: string | null;
  /** AI 응대가 받은 가예약의 날짜·시각 — `10/14(수) 14:00`. 없으면 덧붙이지 않는다 */
  bookingWhen?: string | null;
  /** 🙋 직원 확인 필요가 걸려 있는가 */
  needsStaff?: boolean;
}

/** 요약 한 번에 이름을 적는 최대 인원 — 넘으면 "외 N명". */
export const FOLLOWUP_DIGEST_MAX_LINES = 20;

export function buildFollowupDigestText(args: { mentionAll: string; items: FollowupDigestItem[] }): string {
  const head = [`📋 *오늘 연락할 손님 ${args.items.length}명*`, args.mentionAll].filter(Boolean).join(' ');
  const lines = args.items.slice(0, FOLLOWUP_DIGEST_MAX_LINES).map((it) => {
    const where = it.channelId ? `<#${it.channelId}>` : it.adminUrl ? `<${it.adminUrl}|관리자 화면>` : null;
    const when = `${formatKst(it.awaitingSince).replace(/ KST$/, '')} 문의`;
    const who = `${localeFlag(it.visitorLocale)} ${escapeSlackText(it.visitorName || '익명')}`;
    const booking = it.bookingWhen ? `🗓 ${it.bookingWhen}` : null;
    return `• ${joinHead([who, it.contactLabel, when, booking, it.needsStaff ? '🙋' : null, where])}`;
  });
  const rest = args.items.length - lines.length;
  if (rest > 0) lines.push(`• 외 ${rest}명`);
  return [head, ...lines, '_방에 답을 쓰거나 방을 보관(완료)하면 목록에서 빠집니다._'].join('\n');
}

// ── 피드 줄 스레드 답장 (2026-09-10) ─────────────────────────────────────────

/** 피드 줄 본문의 첫 채널 링크 `<#C…>` 또는 `<#C…|이름>` → 채널 ID. 없으면 null. */
export function extractRoomChannelFromFeedText(text: string): string | null {
  const m = /<#([CG][A-Z0-9]+)(?:\|[^>]*)?>/.exec(text);
  return m ? m[1] : null;
}

/** 피드 스레드에 달린 직원 답장을 손님 방에 남기는 복사본. */
export function buildFeedReplyMirrorText(args: { senderLabel: string | null; text: string }): string {
  const who = args.senderLabel ? ` · ${escapeSlackText(args.senderLabel)}` : '';
  return [`↩️ _피드에서 답함${who}_`, escapeSlackText(args.text)].join('\n');
}
