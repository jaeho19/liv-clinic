/**
 * 「어디서 보셨나요」의 선택지 (손님이 본 곳).
 *
 * 유입 경로 대분류(ChannelCategory)보다 잘게 나눈 목록이다. 손님이 본 곳을 본 순서대로
 * 여러 개 누르고, 맨 처음 누른 곳이 「처음 본 곳」이 되어 channel_category 와 channel_detail 로
 * 옮겨진다(그래서 기존 통계는 그대로 돈다). 누른 순서 전체는 inflow_leads.touch_path 에 key 로 남는다.
 *
 * key 는 DB 에 저장되므로 한 번 쓴 key 는 이름을 바꾸지 않는다. 화면 글자는 label 만 고친다.
 */
import type { ChannelCategory } from './taxonomy';

export interface SeenPlace {
  key: string;
  label: string;
  category: ChannelCategory;
  detail: string | null;
}

export const SEEN_PLACES: SeenPlace[] = [
  { key: 'instagram', label: '인스타그램', category: 'instagram', detail: null },
  { key: 'youtube', label: '유튜브', category: 'youtube', detail: null },
  { key: 'xiaohongshu', label: '샤오홍슈', category: 'foreign_sns', detail: '샤오홍슈' },
  { key: 'douyin', label: '더우인', category: 'foreign_sns', detail: '더우인' },
  { key: 'wechat_post', label: '위챗 게시물', category: 'foreign_sns', detail: '위챗' },
  { key: 'naver_search', label: '네이버 검색', category: 'naver_search', detail: null },
  { key: 'naver_map', label: '네이버 지도', category: 'naver_place', detail: null },
  { key: 'google_search', label: '구글 검색', category: 'google_search', detail: null },
  { key: 'ai_search', label: 'AI 검색', category: 'ai_search', detail: null },
  { key: 'gangnamunni', label: '강남언니', category: 'app', detail: '강남언니' },
  { key: 'babitalk', label: '바비톡', category: 'app', detail: '바비톡' },
  { key: 'homepage', label: '홈페이지', category: 'homepage', detail: null },
  { key: 'referral', label: '지인 소개', category: 'referral', detail: null },
  { key: 'signboard', label: '간판을 보고', category: 'walk_in', detail: null },
  { key: 'other', label: '그 밖의 곳', category: 'etc', detail: null },
];

const BY_KEY = new Map(SEEN_PLACES.map((p) => [p.key, p]));

export function getSeenPlace(key: string): SeenPlace | null {
  return BY_KEY.get(key) ?? null;
}

export function getSeenPlaceLabel(key: string): string {
  return BY_KEY.get(key)?.label ?? key;
}

/** known = 경로가 적힘 / not_asked = 아직 못 물어봄 / unknown = 손님이 모름 */
export type PathStatus = 'known' | 'not_asked' | 'unknown';

export const PATH_STATUS_LABELS: Record<PathStatus, string> = {
  known: '경로 적음',
  not_asked: '아직 못 물어봄',
  unknown: '손님이 모름',
};

/**
 * 홈페이지로 넘어올 때 붙어 있던 출처(utm_source) → 본 곳 key.
 * 표시를 붙여 둔 링크(utm_source=instagram 등)와 AI 답변 화면(src/lib/utm.ts 의 parseAiReferrer)만 알 수 있다.
 * 모르는 값은 null 을 돌려 처음 본 곳을 지어내지 않는다.
 */
export function seenKeyFromUtmSource(source: string | null | undefined): string | null {
  if (!source) return null;
  const s = source.trim().toLowerCase();
  if (!s) return null;
  if (/chatgpt|openai|perplexity|gemini|copilot|claude/.test(s)) return 'ai_search';
  if (/instagram|^ig$/.test(s)) return 'instagram';
  if (/youtube|youtu\.be/.test(s)) return 'youtube';
  if (/xiaohongshu|^xhs$|rednote/.test(s)) return 'xiaohongshu';
  if (/douyin|tiktok/.test(s)) return 'douyin';
  if (/wechat|weixin/.test(s)) return 'wechat_post';
  if (/gangnamunni/.test(s)) return 'gangnamunni';
  if (/babitalk/.test(s)) return 'babitalk';
  if (/naver/.test(s)) return /place|map/.test(s) ? 'naver_map' : 'naver_search';
  if (/google/.test(s)) return 'google_search';
  return null;
}
