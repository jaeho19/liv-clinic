// 메신저에서 찾은 손님 이름 적어 두기 (2027-01, 손님 번호 작업) — 순수 함수, 서버 · 브라우저 공용.
//
// 직원이 위챗 · 라인 · 카카오톡에서 손님을 찾은 뒤, 그 손님의 Slack 방에 `연결 위챗 小雨` 라고 쓰면
// 그 글은 손님에게 보내지 않고 메신저 이름으로 적어 둔다(chat_sessions.linked_messenger_* — 059).
// 나중에 메신저 화면의 이름(小雨)으로 관리자 화면에서 이 대화를 거꾸로 찾는다.
//
// 손님에게 갈 답이 잘못 걸러지면 안 된다 — `연결` 다음 낱말이 메신저 이름일 때만 메모로 본다.
// "연결 상태가 좋지 않아…" 같은 답은 그대로 손님에게 간다.

export type LinkedChannel = 'wechat' | 'line' | 'kakao' | 'whatsapp' | 'instagram' | 'email';

/** 직원에게 보이는 메신저 이름 */
export const LINKED_CHANNEL_LABEL: Record<LinkedChannel, string> = {
  wechat: 'WeChat',
  line: 'LINE',
  kakao: '카카오톡',
  whatsapp: 'WhatsApp',
  instagram: '인스타그램',
  email: '이메일',
};

/** 직원이 쓰는 말 → 메신저. 흔한 오타(위쳇 · 와츠앱)도 받는다 — 오타 때문에 메모가 손님에게 가면 안 된다 */
const CHANNEL_WORDS: Record<string, LinkedChannel> = {
  위챗: 'wechat',
  위쳇: 'wechat',
  웨이신: 'wechat',
  wechat: 'wechat',
  weixin: 'wechat',
  微信: 'wechat',
  라인: 'line',
  line: 'line',
  카카오톡: 'kakao',
  카톡: 'kakao',
  카카오: 'kakao',
  kakao: 'kakao',
  kakaotalk: 'kakao',
  왓츠앱: 'whatsapp',
  와츠앱: 'whatsapp',
  왓츠업: 'whatsapp',
  와츠업: 'whatsapp',
  왓챕: 'whatsapp',
  whatsapp: 'whatsapp',
  인스타: 'instagram',
  인스타그램: 'instagram',
  insta: 'instagram',
  instagram: 'instagram',
  메일: 'email',
  이메일: 'email',
  mail: 'email',
  email: 'email',
};

export const LINKED_NAME_MAX = 60;

export interface MessengerLink {
  channel: LinkedChannel;
  /** 그 메신저에 보이는 손님 이름(표시 이름 · 아이디) — 직원이 쓴 그대로 */
  name: string;
}

/**
 * `연결 위챗 小雨` · `연결: 라인 Yuki Tanaka` → 메신저와 이름. 그런 꼴이 아니면 null(보통 답글로 다룬다).
 * 한 줄이어야 하고, `연결` 바로 다음 낱말이 메신저 이름이어야 하며, 이름은 60글자까지다.
 */
export function parseLinkCommand(text: string | null | undefined): MessengerLink | null {
  const flat = (text ?? '').normalize('NFKC').trim();
  if (!flat || /[\r\n]/.test(flat)) return null;
  const m = /^연결[\s:]+(\S+?)[\s:]+(.+)$/.exec(flat);
  if (!m) return null;
  const channel = CHANNEL_WORDS[m[1].toLowerCase()];
  if (!channel) return null;
  const name = m[2].replace(/\s+/g, ' ').trim();
  if (!name || Array.from(name).length > LINKED_NAME_MAX) return null;
  return { channel, name };
}

/** `WeChat 小雨` — 관리자 화면과 알림에 쓰는 한 조각. 이름이 없으면 null. 모르는 메신저 값은 그대로 적는다 */
export function linkedMessengerLabel(channel: string | null | undefined, name: string | null | undefined): string | null {
  const n = (name ?? '').trim();
  if (!n) return null;
  const label = channel ? (LINKED_CHANNEL_LABEL[channel as LinkedChannel] ?? channel) : '';
  return label ? `${label} ${n}` : n;
}
