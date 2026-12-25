// 한국어 「병원 기본 정보」(/ko/about/facts)의 본문.
// 새 사실을 지어 쓰지 않는다. 주소·전화·진료시간은 constants.ts, 의료진 약력은 메시지(ko.json)의
// 의료진 소개 값, 시술 시간·마취·회복은 TREATMENTS 에서 가져온다. 금액은 옮겨 적지 않고 가격 안내로 보낸다.
// 원본: content/guides/en/liv-clinic-facts.md (외국인 환자 구역은 뺐다)
import ko from '@/messages/ko.json';
import { BUSINESS_HOURS, SITE_INFO, TREATMENTS } from '@/lib/constants';
import { SITE_URL as BASE_URL } from '@/lib/siteEnvironment';
import { KIM_JOURNAL_PUBLICATIONS, KIM_PRESENTATIONS } from '@/lib/doctors/kimAcademic';

export type ClinicFactsSection = {
  id: string;
  heading: string;
  rows?: [string, string][];
  /** 여러 칸짜리 표. 첫 칸이 줄 이름이다. */
  table?: { head: string[]; body: string[][] };
  /** 줄 이름 → 사이트 안 경로(로케일 접두사 없이). 표의 첫 칸을 링크로 만든다. */
  rowHrefs?: Record<string, string>;
  paragraphs?: string[];
  /** 구역 끝에 붙는 링크. */
  links?: { label: string; href: string }[];
};

export type ClinicFacts = {
  title: string;
  description: string;
  lead: string;
  sections: ClinicFactsSection[];
  faqs: { q: string; a: string }[];
};

const kim = ko.sections.doctors.kim;
const weekday = `${BUSINESS_HOURS.weekday.open}~${BUSINESS_HOURS.weekday.close}`;
const saturday = `${BUSINESS_HOURS.saturday.open}~${BUSINESS_HOURS.saturday.close}`;
const STATION = '지하철 3호선·신분당선 신사역 4번 출구에서 걸어서 1분';
const PARKING = '지하 시설물 주차 가능. 1층 주차장이 있어 전기차와 SUV 등 큰 차량은 지상에 주차할 수 있습니다.';

/** 시술 표에 올리는 시술과 그 페이지. 시간·마취·회복은 시술 안내에 나가는 값 그대로다. */
const TREATMENT_ROWS = [
  [TREATMENTS.lifting.ulthera, '/lifting/ulthera'],
  [TREATMENTS.lifting.thermage, '/lifting/thermage'],
  [TREATMENTS.lifting.density, '/lifting/density'],
  [TREATMENTS.lifting.onda, '/lifting/onda'],
  [TREATMENTS.lifting.shurink, '/lifting/shurink'],
  [TREATMENTS.lifting.thread, '/lifting/thread'],
  [TREATMENTS.lifting.aptos, '/lifting/aptos'],
  [TREATMENTS.antiaging.botox, '/antiaging/botox'],
  [TREATMENTS.antiaging.filler, '/antiaging/filler'],
  [TREATMENTS.antiaging.skinbooster, '/antiaging/skinbooster'],
  [TREATMENTS.antiaging.skincare, '/antiaging/skincare'],
] as const;

export const CLINIC_FACTS_KO: ClinicFacts = {
  title: `${SITE_INFO.name} 기본 정보`,
  description: `${SITE_INFO.name}의 주소, 진료시간, 의료진, 장비와 인증, 시술별 소요 시간, 가격 기준, 예약 방법을 한곳에 정리했습니다.`,
  lead: `${SITE_INFO.name}는 서울 신사역 4번 출구 앞에 있는 비수술 안티에이징 클리닉입니다. ${SITE_INFO.foundedYear}년에 문을 열었고 ${kim.name} ${kim.title}(${kim.specialty})이 직접 진료하고 시술합니다.`,
  sections: [
    {
      id: 'basic',
      heading: '기본 정보',
      rows: [
        ['이름', `${SITE_INFO.name}(영문 ${SITE_INFO.nameEn}). 이름이 비슷한 다른 의료기관과는 관계가 없습니다.`],
        ['개원', `${SITE_INFO.foundedYear}년`],
        ['의료진', `${kim.name} ${kim.title}(${kim.specialty}) 1명`],
        ['주소', `${SITE_INFO.address.ko} (우편번호 ${SITE_INFO.postalCode})`],
        ['가까운 역', STATION],
        ['진료시간', `월요일~금요일 ${weekday}, 토요일 ${saturday}`],
        ['휴진', '매주 일요일과 공휴일'],
        ['전화', SITE_INFO.phone],
        ['이메일', SITE_INFO.email],
        ['홈페이지', BASE_URL],
        ['상담 언어', '한국어, 영어, 일본어, 중국어'],
        ['주차', PARKING],
      ],
    },
    {
      id: 'doctor',
      heading: '의료진',
      rows: [
        ['이름', `${kim.name} ${kim.title}`],
        ['전문과목', kim.specialty],
        ['학력과 수련', kim.education.join(', ')],
        ['학회와 자격', kim.certifications.join(', ')],
        ['학술 활동', `학술지 논문 ${KIM_JOURNAL_PUBLICATIONS.length}편, 석사학위논문 1편, 학회 구두 발표 ${KIM_PRESENTATIONS.length}건`],
        ['주요 시술', kim.specialties.join(', ')],
      ],
      paragraphs: [`${SITE_INFO.name}의 시술은 성형외과 전문의가 직접 계획하고 시술합니다. 약력과 논문 목록은 의료진 소개에 있습니다.`],
      links: [{ label: '의료진 소개', href: '/about/staff' }],
    },
    {
      id: 'devices',
      heading: '장비와 인증',
      paragraphs: [
        `${SITE_INFO.name}는 울쎄라피 프라임 정품 인증 병원이자 써마지 FLX 파트너 병원입니다.`,
        '정품 인증 핸드피스(팁)만 사용하며 정품인지는 시술 전에 직접 확인하실 수 있습니다.',
        '리프팅 장비로 울쎄라피 프라임, 써마지 FLX, 덴서티, 슈링크, 온다를 갖췄습니다. 레이저와 피부 진단 장비까지 담은 목록은 보유 장비 안내에 있습니다.',
      ],
      links: [{ label: '보유 장비', href: '/about/equipment' }],
    },
    {
      id: 'treatments',
      heading: '시술',
      table: {
        head: ['시술', '시술 시간', '마취', '회복 기간'],
        body: TREATMENT_ROWS.map(([t]) => [t.name, t.duration, t.anesthesia, t.recovery]),
      },
      rowHrefs: Object.fromEntries(TREATMENT_ROWS.map(([t, href]) => [t.name, href])),
      paragraphs: [
        '시술 시간과 마취, 회복 기간은 시술 안내에 적은 일반적인 기준이고 상담에서 다시 확인합니다.',
        '레이저 시술은 색소, 혈관, 피부결, 제모로 나누어 안내합니다.',
      ],
      links: [
        { label: '색소 레이저', href: '/laser/pigmentation' },
        { label: '혈관 레이저', href: '/laser/vascular' },
        { label: '피부결 레이저', href: '/laser/skintone' },
        { label: '레이저 제모', href: '/laser/hair-removal' },
      ],
    },
    {
      id: 'price',
      heading: '가격과 결제',
      paragraphs: [
        '시술 가격은 가격 안내에 공개되어 있습니다. 1회 기준, 부가세 별도이며 정확한 가격은 상담 후 결정됩니다.',
        '원장 상담비는 1만 원이고 당일에 시술하면 시술 금액에서 전액 차감됩니다. 상담 실장과의 상담에는 비용이 없습니다.',
        '카드 할부로 결제하실 수 있습니다. 무이자 할부는 카드사와 결제 금액에 따라 다릅니다.',
      ],
      links: [{ label: '가격 안내', href: '/pricing' }],
    },
    {
      id: 'booking',
      heading: '상담과 예약',
      rows: [
        ['전화', SITE_INFO.phone],
        ['카카오톡', '카카오톡 채널에서 상담 예약'],
        ['온라인', '홈페이지 상담 예약'],
        ['답변', '상담 신청 후 1영업일 안에 연락드립니다.'],
        ['변경과 취소', '방문 하루 전까지 가능합니다.'],
      ],
      paragraphs: ['방문하시면 성형외과 전문의가 피부 상태를 직접 진단하고 시술 계획을 제안합니다. 상담을 받은 뒤에 시술 여부를 정하셔도 됩니다.'],
      links: [
        { label: '상담 예약', href: '/contact' },
        { label: '오시는 길', href: '/about/location' },
      ],
    },
  ],
  faqs: [
    {
      q: `${SITE_INFO.name}는 어디에 있나요?`,
      a: `${SITE_INFO.address.ko}에 있습니다. ${STATION} 거리입니다.`,
    },
    {
      q: `${SITE_INFO.name} 진료시간은 어떻게 되나요?`,
      a: `월요일부터 금요일은 ${weekday}, 토요일은 ${saturday}에 진료합니다. 일요일과 공휴일은 쉽니다.`,
    },
    {
      q: `${SITE_INFO.name}에 주차할 수 있나요?`,
      a: '네, 지하 시설물에 주차하실 수 있습니다. 1층 주차장도 있어 전기차와 SUV 등 큰 차량은 지상에 주차하실 수 있습니다.',
    },
    {
      q: `${SITE_INFO.name}에서는 누가 진료하나요?`,
      a: `${kim.name} ${kim.title}(${kim.specialty})이 직접 진료하고 시술합니다. 의료진은 ${kim.name} ${kim.title} 한 명입니다.`,
    },
    {
      q: `${SITE_INFO.name} 예약은 어떻게 하나요?`,
      a: `전화(${SITE_INFO.phone})나 카카오톡 채널, 홈페이지 상담 예약으로 신청하실 수 있습니다. 상담 신청 후 1영업일 안에 연락드립니다.`,
    },
  ],
};
