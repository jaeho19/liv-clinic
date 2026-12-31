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

/**
 * 번역 파일에 없는 홈 제목: 얼굴 지도의 첫 문장, 프로그램 이름, 다섯 부위 이름(src/lib/faceMap/copy.ts 의 한국어).
 * 문구를 바꾸면 여기도 고치고 글꼴 스크립트를 다시 돌린다. 빠진 글자는 faceMap 의 copy.test.ts 가 알려 준다.
 */
export const HOME_HEADING_LITERALS = '얼굴을 과학으로 읽습니다 페이스 스튜디오 이마와 미간 눈가 앞볼과 팔자 턱선 피부결과 모공';

/** 제목들에 나오는 글자(중복 없이) */
export function headingChars(messages: object): string[] {
  const text = HOME_HEADING_KEYS.map((key) => {
    const value = key.split('.').reduce<unknown>((node, part) => (node as Record<string, unknown>)?.[part], messages);
    if (typeof value !== 'string') throw new Error(`제목 문구가 없다: ${key}`);
    return value;
  }).join('');
  return [...new Set(text)].filter((c) => c.trim());
}
