/**
 * 홈 구역 제목(h2) 여덟 개의 번역 키. 한국어 제목은 고운바탕으로 나온다(globals.css 의 .font-heading).
 * 글꼴 파일에는 여기 적힌 문장의 글자만 들어 있어, 제목을 바꾸면 scripts/subset-heading-font.py 를 다시 돌려야 한다.
 * 그 스크립트가 이 배열을 읽으므로 한 줄에 키 하나씩 적는다.
 */
export const HOME_HEADING_KEYS = [
  'sections.values.subtitle',
  'sections.concerns.subtitle',
  'sections.signature.subtitle',
  'sections.doctor.subtitle',
  'reviews.hero.title',
  'mediaNews.title',
  'sections.equipment.subtitle',
  'sections.location.subtitle',
] as const;

/** 제목들에 나오는 글자(중복 없이) */
export function headingChars(messages: object): string[] {
  const text = HOME_HEADING_KEYS.map((key) => {
    const value = key.split('.').reduce<unknown>((node, part) => (node as Record<string, unknown>)?.[part], messages);
    if (typeof value !== 'string') throw new Error(`제목 문구가 없다: ${key}`);
    return value;
  }).join('');
  return [...new Set(text)].filter((c) => c.trim());
}
