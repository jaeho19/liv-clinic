// 김수영 대표원장의 논문·학회 발표 목록 — 단일 원본.
// 의료진 소개 화면(about/staff/page.tsx)과 구조화 데이터(about/staff/layout.tsx)가 같은 목록을 쓴다.
// 항목을 더하거나 고칠 때는 이 파일만 고친다.

export type JournalPublication = {
  type: 'journal';
  authors: string;
  title: string;
  journal: string;
  year: number;
  details: string;
  doi: string;
};

export type ThesisPublication = {
  type: 'thesis';
  title: string;
  year: number;
  institution: string;
  degree: string;
};

// 저널 논문 4편. 색인 등재 여부와 전체 학술 자료 수는 별도로 구분한다.
export const KIM_JOURNAL_PUBLICATIONS: JournalPublication[] = [
  {
    type: 'journal',
    authors: 'Rho NK, Kim HS, Kim SY, Lee W.',
    title: 'Injectable \'Skin Boosters\' in Aging Skin Rejuvenation: A Current Overview',
    journal: 'Arch Plast Surg.',
    year: 2024,
    details: '2024 Nov 13;51(6):528-541.',
    doi: '10.1055/a-2366-3436',
  },
  {
    type: 'journal',
    authors: 'Jang JU, Kim SY, Yoon ES, Kim WK, Park SH, Lee BI, Kim DW.',
    title: 'Comparison of the Effectiveness of Ablative and Non-Ablative Fractional Laser Treatments for Early Stage Thyroidectomy Scars',
    journal: 'Arch Plast Surg.',
    year: 2016,
    details: '2016 Nov;43(6):575-581.',
    doi: '10.5999/aps.2016.43.6.575',
  },
  {
    type: 'journal',
    authors: 'Han SK, Kim SY, Choi RJ, Jeong SH, Kim WK.',
    title: 'Comparison of tissue-engineered and artificial dermis grafts after removal of basal cell carcinoma on face – a pilot study',
    journal: 'Dermatol Surg.',
    year: 2014,
    details: '2014 Apr;40(4):460-7.',
    doi: '10.1111/dsu.12446',
  },
  {
    type: 'journal',
    authors: 'Han SK, Kim SY, Gu JH, Jeong SH, Kim WK.',
    title: 'Influence of the pedicle orientation and length on viability of unipedicled venous island flaps',
    journal: 'Microsurgery.',
    year: 2014,
    details: '2014 Mar;34(3):197-202.',
    doi: '10.1002/micr.22161',
  },
];

// 석사학위 논문 1편 (기관명·학위명은 번역)
export const KIM_THESIS: Omit<ThesisPublication, 'institution' | 'degree'> = {
  type: 'thesis',
  title: 'Comparison of the Effectiveness of Ablative and Nonablative Fractional Laser Treatment for Thyroidectomy Scar',
  year: 2015,
};

// 구두 발표 4건 (학회명은 번역)
export const KIM_PRESENTATIONS = [
  {
    title: 'Winning Patients\' Hearts with Skin Boosters: Practical Tips for Effective Use and Maximizing Satisfaction',
    conferenceKey: 'mips37',
    year: 2024,
    type: 'oral',
  },
  {
    title: 'Types and Efficacy of Skin Boosters',
    conferenceKey: 'mips36',
    year: 2024,
    type: 'oral',
  },
  {
    title: 'Comparison of the effectiveness of nonablative versus ablative fractional laser in thyroidectomy scar',
    conferenceKey: 'aesthetic',
    year: 2014,
    type: 'oral',
  },
  {
    title: 'Tissue engineered dermis graft for fingertip reconstruction',
    conferenceKey: 'plastic',
    year: 2012,
    type: 'oral',
  },
] as const;
