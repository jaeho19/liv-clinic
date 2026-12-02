import 'server-only';
import { createHmac, timingSafeEqual } from 'crypto';

// Slack Web API / Events API 저수준 래퍼.
// - 순수 함수 + fetch만 담당. DB 접근/세션 해석은 slackRelay.ts.
// - throw-free: Slack 장애가 채팅을 막지 않는다.
// - 환경변수는 호출 시점에 읽는다 (빌드 타임 평가 방지 + 테스트에서 주입 가능).
// - 일시 오류(429/5xx/timeout/network)는 1회만 재시도한다. Retry-After를 존중하되 최대 2초.

const SLACK_API_BASE = 'https://slack.com/api/';

// Slack 서명 검증 허용 시간차 (replay 공격 방지). Slack 권장값 5분.
const SIGNATURE_MAX_AGE_SEC = 60 * 5;

const RETRYABLE = new Set([
  'ratelimited',
  'timeout',
  'network_error',
  'http_429',
  'http_500',
  'http_502',
  'http_503',
  'http_504',
]);

let botUserIdCache: string | null = null;
let workspaceUrlCache: string | null = null;

/** 테스트에서 spy 하기 위한 내부 훅. */
export const _internals = {
  sleep: (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)),
  resetCaches() {
    botUserIdCache = null;
    workspaceUrlCache = null;
  },
};

function postTimeoutMs(): number {
  return Number(process.env.SLACK_POST_TIMEOUT_MS ?? 5000);
}

export function getSlackBotToken(): string | null {
  return process.env.SLACK_BOT_TOKEN || null;
}

export function getSlackChannelId(): string | null {
  return process.env.SLACK_CHANNEL_ID || null;
}

export function getSlackSigningSecret(): string | null {
  return process.env.SLACK_SIGNING_SECRET || null;
}

/** 아웃바운드(방문자 → Slack) 릴레이가 가능한 상태인지. */
export function isSlackRelayConfigured(): boolean {
  return Boolean(getSlackBotToken() && getSlackChannelId());
}

export type SlackCallResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: string; retryAfterMs?: number };

export interface SlackCallOptions {
  /** Slack 읽기 메서드(conversations.members·users.info·conversations.replies·auth.test)는 JSON 본문을 거부한다(invalid_arguments) → form-urlencoded로 보낸다 */
  form?: boolean;
}

async function callOnce<T>(
  method: string,
  payload: object,
  token: string,
  options: SlackCallOptions = {}
): Promise<SlackCallResult<T>> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), postTimeoutMs());
  try {
    const body = options.form
      ? new URLSearchParams(
          Object.entries(payload)
            .filter(([, v]) => v !== undefined && v !== null)
            .map(([k, v]) => [k, String(v)] as [string, string])
        ).toString()
      : JSON.stringify(payload);
    const contentType = options.form
      ? 'application/x-www-form-urlencoded; charset=utf-8'
      : 'application/json; charset=utf-8';
    const res = await fetch(SLACK_API_BASE + method, {
      method: 'POST',
      signal: controller.signal,
      headers: {
        'Content-Type': contentType,
        Authorization: `Bearer ${token}`,
      },
      body,
    });

    if (!res.ok) {
      const retryAfterSec = Number(res.headers.get('retry-after'));
      return {
        ok: false,
        error: `http_${res.status}`,
        retryAfterMs:
          Number.isFinite(retryAfterSec) && retryAfterSec > 0 ? retryAfterSec * 1000 : undefined,
      };
    }

    const json = (await res.json()) as { ok?: boolean; error?: string } & T;
    if (!json.ok) return { ok: false, error: json.error ?? 'invalid_response' };
    return { ok: true, data: json };
  } catch (e) {
    const aborted = e instanceof Error && e.name === 'AbortError';
    return { ok: false, error: aborted ? 'timeout' : 'network_error' };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Slack Web API 호출. 일시 오류는 1회 재시도. 어떤 경우에도 throw하지 않는다.
 * @param method 'chat.postMessage' 처럼 메서드 이름만.
 */
export async function callSlack<T = Record<string, unknown>>(
  method: string,
  payload: object,
  options: SlackCallOptions = {}
): Promise<SlackCallResult<T>> {
  const token = getSlackBotToken();
  if (!token) return { ok: false, error: 'no_bot_token' };

  let last: SlackCallResult<T> = { ok: false, error: 'not_called' };
  for (let attempt = 0; attempt < 2; attempt++) {
    last = await callOnce<T>(method, payload, token, options);
    if (last.ok || !RETRYABLE.has(last.error)) return last;
    if (attempt === 0) await _internals.sleep(Math.min(last.retryAfterMs ?? 800, 2000));
  }
  return last;
}

export interface PostMessageResult {
  ok: boolean;
  /** 성공 시 Slack 메시지 ts. 루트 메시지면 이 값이 세션의 thread_ts가 된다. */
  ts?: string;
  channel?: string;
  error?: string;
}

/** Block Kit 블록 하나 (색 막대 안에 넣는 section·context). 내용은 slackLook.ts가 만든다. */
export interface SlackBlock {
  type: string;
  [key: string]: unknown;
}

/** 색 막대 하나 = attachments 요소 하나. */
export interface SlackAttachment {
  color: string;
  /** 알림 미리보기처럼 블록을 그리지 못하는 곳에 쓰이는 글자만의 요약 */
  fallback: string;
  blocks: SlackBlock[];
}

/** 글마다 바꾸는 겉모습. username·icon_emoji는 앱에 chat:write.customize 권한이 있어야 적용된다. */
export interface SlackLook {
  username?: string;
  iconEmoji?: string;
  attachments?: SlackAttachment[];
}

/**
 * chat.postMessage 호출.
 * - threadTs가 있으면 해당 스레드에 답글로 붙는다. replyBroadcast는 threadTs가 있을 때만 의미 있다.
 * - channelId 미지정 시 SLACK_CHANNEL_ID(#해외문의).
 * - username·iconEmoji·attachments는 주어졌을 때만 요청에 넣는다(없으면 요청 본문이 예전과 같다).
 */
export async function postSlackMessage(
  args: {
    text: string;
    threadTs?: string | null;
    channelId?: string;
    replyBroadcast?: boolean;
  } & SlackLook
): Promise<PostMessageResult> {
  if (!getSlackBotToken()) return { ok: false, error: 'no_bot_token' };
  const channel = args.channelId ?? getSlackChannelId();
  if (!channel) return { ok: false, error: 'no_channel_id' };

  const r = await callSlack<{ ts?: string; channel?: string }>('chat.postMessage', {
    channel,
    text: args.text,
    reply_broadcast: Boolean(args.replyBroadcast && args.threadTs),
    ...(args.threadTs ? { thread_ts: args.threadTs } : {}),
    ...(args.username ? { username: args.username } : {}),
    ...(args.iconEmoji ? { icon_emoji: args.iconEmoji } : {}),
    ...(args.attachments && args.attachments.length > 0 ? { attachments: args.attachments } : {}),
    unfurl_links: false,
    unfurl_media: false,
  });

  if (!r.ok) return { ok: false, error: r.error };
  if (!r.data.ts) return { ok: false, error: 'invalid_response' };
  return { ok: true, ts: r.data.ts, channel: r.data.channel };
}

// ── 비공개 채널 관리 (groups:write) ─────────────────────────────────────────

export async function createPrivateChannel(
  name: string
): Promise<SlackCallResult<{ channel: { id: string; name: string } }>> {
  return callSlack('conversations.create', { name, is_private: true });
}

export async function inviteToChannel(
  channelId: string,
  userIds: string[]
): Promise<SlackCallResult<unknown>> {
  if (userIds.length === 0) return { ok: true, data: {} };
  const r = await callSlack('conversations.invite', { channel: channelId, users: userIds.join(',') });
  if (!r.ok && r.error === 'already_in_channel') return { ok: true, data: {} };
  return r;
}

export async function setChannelTopic(
  channelId: string,
  topic: string
): Promise<SlackCallResult<unknown>> {
  return callSlack('conversations.setTopic', { channel: channelId, topic: topic.slice(0, 250) });
}

export async function archiveChannel(channelId: string): Promise<SlackCallResult<unknown>> {
  const r = await callSlack('conversations.archive', { channel: channelId });
  if (!r.ok && r.error === 'already_archived') return { ok: true, data: {} };
  return r;
}

export async function unarchiveChannel(channelId: string): Promise<SlackCallResult<unknown>> {
  const r = await callSlack('conversations.unarchive', { channel: channelId });
  if (!r.ok && r.error === 'not_archived') return { ok: true, data: {} };
  return r;
}

// ── 멤버·사용자·스레드 조회 (groups:read / users:read / groups:history) ─────

export interface SlackUserInfo {
  id: string;
  /** profile.display_name ‖ profile.real_name ‖ real_name ‖ name. 전부 비면 null */
  name: string | null;
  isBot: boolean;
  deleted: boolean;
}

const MEMBERS_PAGE_LIMIT = 200;
const MEMBERS_MAX_PAGES = 10;

/** conversations.members 커서 순회. 실패하면 첫 오류를 그대로 돌려준다. */
export async function listChannelMembers(channelId: string): Promise<SlackCallResult<{ members: string[] }>> {
  const members: string[] = [];
  let cursor: string | undefined;
  for (let page = 0; page < MEMBERS_MAX_PAGES; page++) {
    const r = await callSlack<{ members?: string[]; response_metadata?: { next_cursor?: string } }>(
      'conversations.members',
      { channel: channelId, limit: MEMBERS_PAGE_LIMIT, ...(cursor ? { cursor } : {}) },
      { form: true }
    );
    if (!r.ok) return r;
    members.push(...(r.data.members ?? []));
    cursor = r.data.response_metadata?.next_cursor || undefined;
    if (!cursor) break;
  }
  return { ok: true, data: { members } };
}

/** auth.test → 우리 봇의 user_id. 성공 시 인스턴스 수명 동안 캐시(실패는 캐시하지 않는다). */
export async function getBotUserId(): Promise<string | null> {
  if (botUserIdCache) return botUserIdCache;
  const r = await callSlack<{ user_id?: string }>('auth.test', {}, { form: true });
  if (!r.ok || !r.data.user_id) return null;
  botUserIdCache = r.data.user_id;
  return botUserIdCache;
}

/**
 * 워크스페이스 주소 'https://<이름>.slack.com' — 리브 CRM 전달함의 슬랙 방 링크에 쓴다.
 * SLACK_WORKSPACE_URL 이 있으면 그 값, 없으면 auth.test 의 url. 성공하면 인스턴스 수명 동안 캐시(실패는 캐시하지 않는다).
 */
export async function getSlackWorkspaceUrl(): Promise<string | null> {
  if (workspaceUrlCache) return workspaceUrlCache;
  const fromEnv = (process.env.SLACK_WORKSPACE_URL ?? '').trim();
  const raw = fromEnv || (await callSlack<{ url?: string }>('auth.test', {}, { form: true }).then((r) => (r.ok ? r.data.url ?? '' : '')));
  if (!raw) return null;
  try {
    const u = new URL(raw);
    if (u.protocol !== 'https:' || !(u.hostname === 'slack.com' || u.hostname.endsWith('.slack.com'))) return null;
    workspaceUrlCache = u.origin;
    return workspaceUrlCache;
  } catch {
    return null;
  }
}

interface SlackUserPayload {
  id: string;
  name?: string;
  real_name?: string;
  is_bot?: boolean;
  deleted?: boolean;
  profile?: { display_name?: string; real_name?: string };
}

/** users.info (users:read). 권한이 없으면 { ok: false, error: 'missing_scope' }. */
export async function getUserInfo(userId: string): Promise<SlackCallResult<SlackUserInfo>> {
  const r = await callSlack<{ user?: SlackUserPayload }>('users.info', { user: userId }, { form: true });
  if (!r.ok) return r;
  const u = r.data.user;
  if (!u) return { ok: false, error: 'invalid_response' };
  const name = u.profile?.display_name || u.profile?.real_name || u.real_name || u.name || null;
  return { ok: true, data: { id: u.id, name, isBot: Boolean(u.is_bot), deleted: Boolean(u.deleted) } };
}

/** 스레드의 부모(루트) 메시지 1건 — conversations.replies (groups:history). */
export async function fetchThreadParent(
  channelId: string,
  threadTs: string
): Promise<SlackCallResult<{ text: string; botId: string | null; userId: string | null }>> {
  const r = await callSlack<{
    messages?: Array<{ ts?: string; text?: string; bot_id?: string; user?: string }>;
  }>(
    'conversations.replies',
    { channel: channelId, ts: threadTs, limit: 1, inclusive: true },
    { form: true }
  );
  if (!r.ok) return r;
  const messages = r.data.messages ?? [];
  const parent = messages.find((m) => m.ts === threadTs) ?? messages[0];
  if (!parent) return { ok: false, error: 'parent_not_found' };
  return {
    ok: true,
    data: { text: parent.text ?? '', botId: parent.bot_id ?? null, userId: parent.user ?? null },
  };
}

// ── 서명 검증 / 텍스트 유틸 (변경 없음) ───────────────────────────────────

export type SignatureFailure =
  | 'no_signing_secret'
  | 'missing_headers'
  | 'bad_timestamp'
  | 'stale_timestamp'
  | 'mismatch';

export interface SignatureResult {
  valid: boolean;
  reason?: SignatureFailure;
}

/**
 * x-slack-signature 검증.
 * base string = `v0:{timestamp}:{rawBody}` 를 SLACK_SIGNING_SECRET으로 HMAC-SHA256.
 * 반드시 **파싱 전 raw body 문자열**을 넘겨야 한다.
 */
export function verifySlackSignature(args: {
  rawBody: string;
  signature: string | null;
  timestamp: string | null;
  nowSec?: number;
}): SignatureResult {
  const secret = getSlackSigningSecret();
  if (!secret) return { valid: false, reason: 'no_signing_secret' };

  const { rawBody, signature, timestamp } = args;
  if (!signature || !timestamp) return { valid: false, reason: 'missing_headers' };

  const tsNum = Number(timestamp);
  if (!Number.isFinite(tsNum)) return { valid: false, reason: 'bad_timestamp' };

  const now = args.nowSec ?? Math.floor(Date.now() / 1000);
  if (Math.abs(now - tsNum) > SIGNATURE_MAX_AGE_SEC) {
    return { valid: false, reason: 'stale_timestamp' };
  }

  const expected =
    'v0=' + createHmac('sha256', secret).update(`v0:${timestamp}:${rawBody}`).digest('hex');

  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(signature, 'utf8');
  if (a.length !== b.length) return { valid: false, reason: 'mismatch' };
  if (!timingSafeEqual(a, b)) return { valid: false, reason: 'mismatch' };

  return { valid: true };
}

/**
 * Slack mrkdwn을 번역기에 넣기 좋은 평문으로 정리.
 * - <@U123|name> / <@U123>  → 제거
 * - <#C123|general>         → #general
 * - <http://x|label>        → label
 * - <http://x>              → http://x
 * - &amp; &lt; &gt;         → 원문자
 */
export function slackTextToPlain(text: string): string {
  return text
    .replace(/<@[UW][A-Z0-9]*(?:\|[^>]*)?>/g, '')
    .replace(/<#C[A-Z0-9]*(?:\|([^>]*))?>/g, (_m, label) => (label ? `#${label}` : ''))
    .replace(/<(https?:\/\/[^|>]+)\|([^>]*)>/g, '$2')
    .replace(/<(https?:\/\/[^|>]+)>/g, '$1')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .trim();
}

/** Slack mrkdwn 특수문자 이스케이프 (방문자 입력을 Slack으로 보낼 때). */
export function escapeSlackText(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
