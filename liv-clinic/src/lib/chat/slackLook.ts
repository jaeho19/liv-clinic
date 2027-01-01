import 'server-only';
import { escapeSlackText, type SlackAttachment, type SlackBlock, type SlackLook } from '@/lib/chat/slack';
import {
  bookingNoticeHeadline,
  buildAiReplyBody,
  buildAiReplyText,
  buildAiSummaryBody,
  buildBodyLines,
  buildBookingNoticeText,
  buildContactText,
  buildCrmResultText,
  buildDeliveryFailureText,
  buildEscalationText,
  buildEventHintNote,
  buildFeedReplyMirrorText,
  buildMessengerClickText,
  buildReplyText,
  buildRoomFirstNoticeText,
  buildRoomFirstText,
  buildRoomVisitorText,
  buildStaffNeededText,
  buildTranslationCopyText,
  contactNoticeHeadline,
  crmResultHeadline,
  deliveryFailureParts,
  escalationNoticeHeadline,
  EVENT_HINT_SHORT,
  localeKoName,
  messengerClickParts,
  MESSENGER_LINK_FAILED,
  messengerLinkedHeadline,
  ROOM_REOPENED_LEAD,
  roomFirstNoticeHeadline,
  staffAnsweredNote,
  staffChannelLabel,
  staffChecksBody,
  staffNeededFallback,
  staffNeededHeadline,
  type AiReplyArgs,
  type AiSummaryArgs,
  type BookingNoticeArgs,
  type ContactNoticeArgs,
  type CrmResultNoticeArgs,
  type MessengerClickArgs,
  type NoticeParts,
  type RoomFirstNoticeArgs,
  type StaffNeededArgs,
} from '@/lib/chat/slackText';

// 손님 방 안의 글 모양 (스펙 2026-10-01 slack-room-look §3.2~§3.4). 순수 함수 — I/O 없음.
// 문구는 slackText.ts가 만든다. 여기서는 보낸 사람 이름표·아이콘·색 막대만 정하고,
// 꾸민 글을 못 올릴 때 대신 올릴 글자만의 문구(plainText = 지금까지 운영하던 문구)를 함께 묶는다.
//
// 멘션은 색 막대 안에 넣지 않는다 — 막대 안의 멘션이 알림을 만드는지 확인하지 못했다. 항상 최상위 text에 둔다.
// 손님 글에는 막대를 붙이지 않는다 — 막대 안의 긴 글은 "더 보기"로 접힌다.
// 알림(LIV 알림)의 색 막대에는 큰 줄만 넣는다 (스펙 2026-10-02 slack-room-notice-trim) — 설명 줄은 방에서 뺐다.
// 예외는 답글 전달 실패의 사유 한 줄. 글자만 문구(plainText)는 예전 문구 그대로라 설명이 남아 있다.

export interface StyledMessage extends SlackLook {
  /** 최상위 text — 화면에 그대로 보이고 멘션 알림에 쓰인다. 색 막대만 있는 알림은 '' */
  text: string;
  /** 꾸민 글을 못 올렸을 때(또는 SLACK_ROOM_LOOK=off) 대신 올리는 글자만의 문구 */
  plainText: string;
}

export const BAR_COLOR = {
  /** 자동 안내 — 새 문의 접수, 이벤트 링크 발송, 다시 말을 걸었음 */
  info: '#a8a6a8',
  /** 손님 쪽 연락 — 연락처 남김, 병원 연락 단추 누름 */
  contact: '#2e9e6b',
  /** 재촉, 전달 실패, 직원 확인 필요 */
  alert: '#d8452f',
  /** AI 응대가 받은 가예약 */
  booking: '#2f6fde',
} as const;
export type BarKind = keyof typeof BAR_COLOR;

export const NOTICE_LOOK: SlackLook = { username: 'LIV 알림', iconEmoji: ':bell:' };
export const COPY_LOOK: SlackLook = { username: '번역본 · 복사용', iconEmoji: ':clipboard:' };
/** 메신저(위챗 · 라인 · 카카오톡)에 손님을 저장할 때 쓰는 이름 — 본문은 그 이름 한 줄뿐이다 */
export const NICKNAME_LOOK: SlackLook = { username: '메신저 저장 이름 · 복사용', iconEmoji: ':bookmark_tabs:' };
/** AI 응대 글(손님에게 나간 답의 번역 전문)과 대화 요약의 이름표 (스펙 2026-10-22 chat-ai-slack-transcript) — 직원만 본다 */
export const AI_LOOK: SlackLook = { username: 'AI 응대', iconEmoji: ':speech_balloon:' };

const STAFF_COPY_ICON = ':leftwards_arrow_with_hook:';
const UNKNOWN_LOCALE_ICON = ':globe_with_meridians:';
const USERNAME_MAX = 70;

// slackText.ts의 LOCALE_FLAG와 같은 나라 (영어 = 영국기 관례). Slack 아이콘은 단축 이름으로 준다.
const LOCALE_ICON: Record<string, string> = {
  en: ':flag-gb:',
  ja: ':flag-jp:',
  zh: ':flag-cn:',
  'zh-TW': ':flag-tw:',
  vi: ':flag-vn:',
  th: ':flag-th:',
  ru: ':flag-ru:',
  fr: ':flag-fr:',
  mn: ':flag-mn:',
  ar: ':flag-sa:',
};

/** 이름표에 쓸 글자: 줄바꿈·탭·제어 문자를 공백 하나로 줄이고 70글자에서 자른다. */
export function cleanUsername(raw: string): string {
  const flat = Array.from(raw)
    .map((ch) => (ch.charCodeAt(0) < 32 || ch.charCodeAt(0) === 127 ? ' ' : ch))
    .join('')
    .replace(/\s+/g, ' ')
    .trim();
  return Array.from(flat).slice(0, USERNAME_MAX).join('').trim();
}

interface VisitorIdentity {
  visitorName: string | null;
  visitorLocale: string;
}

/** 손님 글의 이름표: `{이름} 손님` + 로케일의 국기. 이름이 없으면 `{언어 이름} 손님`. */
export function visitorLook(s: VisitorIdentity): SlackLook {
  const name = cleanUsername(s.visitorName ?? '');
  return {
    username: cleanUsername(`${name || localeKoName(s.visitorLocale)} 손님`),
    iconEmoji: LOCALE_ICON[s.visitorLocale] ?? UNKNOWN_LOCALE_ICON,
  };
}

function staffCopyLook(senderLabel: string | null, where: string): SlackLook {
  const who = cleanUsername(senderLabel ?? '');
  return { username: cleanUsername(who ? `${who} · ${where}` : where), iconEmoji: STAFF_COPY_ICON };
}

/** 색 막대 하나: 큰 줄(section) + 설명 줄(context — 작은 회색 글씨). fallback은 알림 미리보기용 글자. */
export function bar(kind: BarKind, parts: NoticeParts): SlackAttachment {
  const blocks: SlackBlock[] = [{ type: 'section', text: { type: 'mrkdwn', text: parts.headline } }];
  if (parts.notes.length > 0) {
    blocks.push({ type: 'context', elements: parts.notes.map((n) => ({ type: 'mrkdwn', text: n })) });
  }
  return { color: BAR_COLOR[kind], fallback: parts.headline.replace(/[*`]/g, ''), blocks };
}

/** LIV 알림 하나 = 색 막대 하나에 큰 줄 하나. notes(작은 회색 설명)는 전달 실패의 사유만 넘긴다. */
function notice(
  kind: BarKind,
  headline: string,
  plainText: string,
  opts: { text?: string; notes?: string[] } = {}
): StyledMessage {
  return {
    ...NOTICE_LOOK,
    text: opts.text ?? '',
    attachments: [bar(kind, { headline, notes: opts.notes ?? [] })],
    plainText,
  };
}

const joinLines = (lines: string[]): string => lines.filter((l) => l.length > 0).join('\n');

interface VisitorBody {
  originalText: string;
  translatedText: string | null;
}

// ── 손님 글 ─────────────────────────────────────────────────────────────

/** 방의 첫 손님 글. 글자만 문구는 지금까지의 첫 글 전체다(새 문의 머리말·꼬리말 포함) — 그때는 첫 알림을 따로 올리지 않는다. */
export function styledRoomFirstVisitor(
  args: VisitorBody & {
    session: VisitorIdentity;
    mentionAll: string;
    receivedAt: string;
    /** 연락처가 이미 있는 손님이면 ROOM_EMAIL_CONTACT_NOTE — 꾸민 글에서는 첫 알림에 초록 막대(연락처)로 붙는다 */
    contactNote?: string | null;
  }
): StyledMessage {
  const body = {
    visitorLocale: args.session.visitorLocale,
    originalText: args.originalText,
    translatedText: args.translatedText,
  };
  return {
    ...visitorLook(args.session),
    text: joinLines([args.mentionAll, ...buildBodyLines({ sender: 'visitor', ...body })]),
    plainText: buildRoomFirstText({
      mentionAll: args.mentionAll,
      receivedAt: args.receivedAt,
      contactNote: args.contactNote,
      ...body,
    }),
  };
}

/**
 * 첫 손님 글 바로 뒤의 새 문의 알림 — 접수 시각과 손님 번호 한 줄.
 * contactEmail(시작 화면에서 이메일을 넣은 손님)이 있으면 같은 글에 초록 막대 한 줄을 더 단다 — 연락처는 언제나 초록 한 줄로 보인다.
 */
export function styledRoomFirstNotice(args: RoomFirstNoticeArgs & { contactEmail?: string | null }): StyledMessage {
  const msg = notice('info', roomFirstNoticeHeadline(args), buildRoomFirstNoticeText(args), { notes: args.infoLine ? [args.infoLine] : [] });
  if (!args.contactEmail) return msg;
  const contact = bar('contact', {
    headline: contactNoticeHeadline(staffChannelLabel('email'), args.contactEmail),
    notes: [],
  });
  return { ...msg, attachments: [...(msg.attachments ?? []), contact] };
}

/** 손님 후속 글. 시각 글자는 넣지 않는다(Slack이 글마다 보여 준다). reopened의 🔔 머리말은 글자만 문구에만 들어간다. */
export function styledRoomVisitor(
  args: VisitorBody & { session: VisitorIdentity; mention: string; receivedAt: string; reopened: boolean }
): StyledMessage {
  const body = {
    visitorLocale: args.session.visitorLocale,
    originalText: args.originalText,
    translatedText: args.translatedText,
  };
  return {
    ...visitorLook(args.session),
    text: joinLines([args.mention, ...buildBodyLines({ sender: 'visitor', ...body })]),
    plainText: buildRoomVisitorText({
      mention: args.mention,
      receivedAt: args.receivedAt,
      reopened: args.reopened,
      ...body,
    }),
  };
}

/** 완료(보관)했던 방에 손님이 다시 썼을 때, 손님 글 뒤에 붙는 알림. */
export function styledReopenedNotice(): StyledMessage {
  return notice('info', ROOM_REOPENED_LEAD, ROOM_REOPENED_LEAD);
}

// ── 직원 답의 사본, 번역본 ─────────────────────────────────────────────────

/** 관리자 화면에서 쓴 직원 답의 사본. */
export function styledAdminReply(
  args: VisitorBody & { senderLabel: string | null; visitorLocale: string }
): StyledMessage {
  const body = {
    visitorLocale: args.visitorLocale,
    originalText: args.originalText,
    translatedText: args.translatedText,
  };
  return {
    ...staffCopyLook(args.senderLabel, '관리자 화면에서 답함'),
    text: joinLines(buildBodyLines({ sender: 'operator', ...body })),
    plainText: buildReplyText({ sender: 'operator', senderLabel: args.senderLabel, ...body }),
  };
}

/** #해외문의 피드 스레드에 쓴 직원 답을 손님 방에 남기는 사본. */
export function styledFeedReplyCopy(args: { senderLabel: string | null; text: string }): StyledMessage {
  return {
    ...staffCopyLook(args.senderLabel, '피드에서 답함'),
    text: escapeSlackText(args.text),
    plainText: buildFeedReplyMirrorText(args),
  };
}

/** 직원 답글의 번역본. 본문은 번역문만 — 휴대폰의 "텍스트 복사"가 본문 전체를 복사한다. 이름표는 복사되지 않는다. */
export function styledTranslationCopy(translated: string): StyledMessage {
  const text = buildTranslationCopyText(translated);
  return { ...COPY_LOOK, text, plainText: text };
}

/**
 * 메신저에 손님을 저장할 때 쓰는 이름(roomName.guestNickname — `1218 Emma 4827 울쎄라`).
 * 번역본과 같은 까닭으로 본문은 그 이름만 담는다 — 휴대폰의 "텍스트 복사"가 본문 전체를 복사한다.
 */
export function styledNicknameCopy(nickname: string): StyledMessage {
  const text = escapeSlackText(nickname);
  return { ...NICKNAME_LOOK, text, plainText: text };
}

// ── 알림 ────────────────────────────────────────────────────────────────

export function styledContactNotice(args: ContactNoticeArgs): StyledMessage {
  // 큰 줄만 올린다(slack-room-notice-trim). 같은 손님의 이전 상담이 있을 때만 그 한 줄을 작은 글씨로 단다
  return notice('contact', contactNoticeHeadline(args.channelLabel, args.handle), buildContactText(args), {
    notes: args.priorNote ? [args.priorNote] : [],
  });
}

export function styledMessengerClick(args: MessengerClickArgs): StyledMessage {
  return notice('contact', messengerClickParts(args).headline, buildMessengerClickText(args));
}

/** 직원이 「연결 위챗 小雨」로 메신저 이름을 적어 뒀다 — 초록 막대 한 줄. 손님에게 가지 않았음을 같은 줄에 적는다. */
export function styledMessengerLinked(label: string, name: string): StyledMessage {
  const headline = messengerLinkedHeadline(label, name);
  return notice('contact', headline, headline);
}

/** 메신저 이름을 적어 두지 못했다 — 빨간 막대 한 줄. */
export function styledMessengerLinkFailed(): StyledMessage {
  return notice('alert', MESSENGER_LINK_FAILED, MESSENGER_LINK_FAILED);
}

export function styledEventHint(url: string): StyledMessage {
  return notice('info', `🎁 ${EVENT_HINT_SHORT}\n${url}`, buildEventHintNote(url));
}

/** 재촉: 멘션은 최상위 text에(알림이 가야 한다), 문장은 빨간 막대에. */
export function styledEscalation(args: {
  level: 1 | 2 | 3;
  minutes: number;
  mention: string;
  assigneeMention: string | null;
}): StyledMessage {
  return notice('alert', escalationNoticeHeadline(args), buildEscalationText(args), { text: args.mention });
}

/** 전달 실패: 사유를 알아야 다시 보낼 수 있다 — 설명 줄을 남기는 유일한 알림. */
export function styledDeliveryFailure(reason: string): StyledMessage {
  const parts = deliveryFailureParts(reason);
  return notice('alert', parts.headline, buildDeliveryFailureText(reason), { notes: parts.notes });
}

// ── AI 1차 응대 (스펙 2026-10-02 chat-ai-first-response §4.11) ───────────────

/** AI가 손님에게 한 답의 한국어 번역 전문(스펙 2026-10-22 chat-ai-slack-transcript §1). 멘션도 막대도 없다 — 방에 조용히 쌓인다. */
export function styledAiReply(args: AiReplyArgs): StyledMessage {
  return { ...AI_LOOK, text: buildAiReplyBody(args), plainText: buildAiReplyText(args) };
}

/** 대화가 멈췄을 때의 요약 1개 (스펙 2026-10-22 §2). 멘션도 막대도 없다. 글자만 문구도 같은 본문이다(머리줄이 📝 로 시작한다). */
export function styledAiSummary(args: AiSummaryArgs): StyledMessage {
  const body = buildAiSummaryBody(args);
  return { ...AI_LOOK, text: body, plainText: body };
}

/** 가예약(또는 가예약 변경): 멘션은 최상위 text에, 내용은 파란 막대에. */
export function styledBookingNotice(args: BookingNoticeArgs & { mention: string }): StyledMessage {
  return notice('booking', bookingNoticeHeadline(args), buildBookingNoticeText(args), { text: args.mention });
}

/** 리브 CRM 의 결과: 가예약 · 확정은 파란 막대, 그 밖은 회색. 멘션 없음 — CRM 에서 직원이 한 일이다. */
export function styledCrmResult(args: CrmResultNoticeArgs): StyledMessage {
  const kind: BarKind = args.state === 'held' || args.state === 'confirmed' ? 'booking' : 'info';
  return notice(kind, crmResultHeadline(args), buildCrmResultText(args));
}

/**
 * 직원 확인 필요: 빨간 막대. mention 이 '' 이면(같은 대화에서 이미 알렸다) 막대만 조용히 올라간다.
 * 확인할 항목이 있으면(스펙 2026-12-18 §3.2) 막대 하나에 제목 · 목록 · "AI가 이미 답한 것"을 올린다 —
 * 목록은 section 의 expand 로 "더 보기"에 접히지 않게 한다. 이 알림은 직원이 그 자리에서 움직이는 데 필요한 내용이라 한 줄로 줄이지 않는다.
 */
export function styledStaffNeeded(args: StaffNeededArgs): StyledMessage {
  const checks = args.checks ?? [];
  if (checks.length === 0) {
    return notice('alert', staffNeededHeadline(args.reason), buildStaffNeededText(args), { text: args.mention });
  }
  const blocks: SlackBlock[] = [
    { type: 'section', text: { type: 'mrkdwn', text: staffNeededHeadline(args.reason, checks.length) } },
    { type: 'section', expand: true, text: { type: 'mrkdwn', text: staffChecksBody(checks) } },
  ];
  const answered = args.answered?.trim();
  if (answered) blocks.push({ type: 'context', elements: [{ type: 'mrkdwn', text: staffAnsweredNote(answered) }] });
  return {
    ...NOTICE_LOOK,
    text: args.mention,
    attachments: [{ color: BAR_COLOR.alert, fallback: staffNeededFallback(checks), blocks }],
    plainText: buildStaffNeededText(args),
  };
}
