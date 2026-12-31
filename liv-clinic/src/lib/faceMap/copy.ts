import type { Locale } from '@/i18n/routing';
import { FACE_MAP_TRANSLATIONS } from './copyTranslations';
import type { FaceZoneId } from './zones';

export interface FaceMapCopy {
  /** 첫 문장 위의 작은 표시: 원내 상담 프로그램의 이름과, 그것이 무엇인지 */
  badge?: string;
  badgeNote?: string;
  /** 첫 문장. 두 줄로 나눠 보인다 */
  title: readonly [string, string];
  lead: string;
  /** 누가 만든 프로그램인지 밝히는 한 줄 */
  credit?: string;
  /** 영상의 네 단계 이름: 기준점, 여러 방향, 시뮬레이션, 비교 */
  steps?: readonly [string, string, string, string];
  /** 3D 얼굴을 돌려 보는 버튼의 글과, 낭독기에 읽어 줄 설명 */
  turn?: string;
  turnHelp?: string;
  pickLabel: string;
  /** short 는 휴대폰 한 줄 버튼에 쓴다 */
  zones: Record<FaceZoneId, { name: string; short: string; ask: string }>;
  /** 첫 화면 바로 아래의 프로그램 소개. 원본과 시뮬레이션을 좌우로 밀어 견준다 */
  studio?: { title: string; subtitle: string; lead: string; original: string; simulation: string; hint: string; image: string; note: string };
  /** 상담 준비 카드가 있는 언어에만 */
  prepLink?: string;
  next: string;
  toDoctor: string;
  skip: string;
  /** 3D 모형 시절의 안내문. 화면에 쓰지 않는다(2026-12-30 결정). 번역을 다시 옮길 때 지운다 */
  note?: string;
  /** 화면 낭독기용. {name} 자리에 부위 이름이 들어간다 */
  selected: string;
}

/**
 * 얼굴 지도를 쓰는 언어. 여기서 빼면 그 언어의 홈은 예전 첫 화면(Hero)으로 돌아간다.
 * 지금은 한국어만 쓴다(2026-12-30 결정: 한국어를 먼저 올린다).
 * 언어를 더할 때는 copyTranslations.ts 의 첫 문장과 안내문을 한국어 새 글에 맞춰 다시 옮기고(지금 번역은 3D 모형 시절의 글이다),
 * data/face-zone-translations.csv 의 시술 이름을 그 언어의 메뉴 이름과 맞춘 뒤에 넣는다.
 */
export const FACE_MAP_LOCALES: readonly Locale[] = ['ko'];

export const FACE_MAP_COPY: Partial<Record<Locale, FaceMapCopy>> = {
  ko: {
    // 원내 프로그램에 없는 기능(AI 분석, 비율 측정)은 적지 않는다. 이름과 문구는 2026-12-31 에 정했다
    badge: '페이스 스튜디오',
    badgeNote: '얼굴 변화 시뮬레이션',
    title: ['얼굴을 과학으로', '읽습니다'],
    lead: '사진에 기준점을 잡아 달라지는 모습을 시뮬레이션으로 먼저 봅니다. 시술은 성형외과 전문의가 직접 권합니다.',
    credit: '리브성형외과가 직접 개발한 상담 프로그램을 씁니다.',
    steps: ['기준점', '여러 방향', '시뮬레이션', '비교'],
    studio: {
      title: '페이스 스튜디오',
      subtitle: '얼굴 변화 시뮬레이션',
      lead: '시술 전에 기술과 과학으로 얼굴을 먼저 살핍니다. 부위마다 달라지는 모습을 화면에서 함께 보고, 성형외과 전문의가 필요한 시술을 권해 드립니다.',
      original: '원본',
      simulation: '시뮬레이션',
      hint: '좌우로 밀어 보세요',
      image: '가상 인물의 원본 얼굴과 시뮬레이션 얼굴을 좌우로 견주는 화면',
      note: '시뮬레이션 화면이며 실제 시술 결과와 다를 수 있습니다.',
    },
    turn: '끌어서 돌려 보기',
    turnHelp: '얼굴을 좌우로 돌려 봅니다. 왼쪽과 오른쪽 화살표 키로도 돌릴 수 있습니다.',
    pickLabel: '어디가 신경 쓰이세요?',
    zones: {
      forehead: { name: '이마와 미간', short: '이마', ask: '표정을 지을 때 생기는 주름이 자리를 잡아 갈 때.' },
      eyes: { name: '눈가', short: '눈가', ask: '눈꺼풀이 무겁고 눈 밑과 눈꼬리에 잔주름이 보일 때.' },
      cheeks: { name: '앞볼과 팔자', short: '볼·팔자', ask: '볼륨이 줄어 그늘이 지고 팔자 선이 깊어 보일 때.' },
      jawline: { name: '턱선', short: '턱선', ask: '얼굴선이 흐려지고 턱 주변이 늘어져 보일 때.' },
      texture: { name: '피부결과 모공', short: '피부결', ask: '윤곽보다 결, 모공, 건조함이 먼저 보일 때.' },
    },
    prepLink: '상담 준비하기',
    next: '다음: {name}',
    toDoctor: '진료하는 의사',
    skip: '다음 내용으로',
    selected: '{name}, 분석 화면이 이 부위로 바뀌었습니다',
  },
  ...FACE_MAP_TRANSLATIONS,
};

export function faceMapCopyFor(locale: string): FaceMapCopy | null {
  if (!(FACE_MAP_LOCALES as readonly string[]).includes(locale)) return null;
  return FACE_MAP_COPY[locale as Locale] ?? null;
}
