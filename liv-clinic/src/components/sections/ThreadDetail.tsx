'use client';

import { useLocale, useTranslations } from 'next-intl';
import { motion } from 'framer-motion';
import { Link } from '@/i18n/routing';
import { PriceTable } from '@/components/ui';
import {
  ComparisonTable, DeviceStage, EffectTimeline, InfoColumns, ProcessSteps, RelatedTreatments, RowList, SectionHeading,
  TreatmentCta, TreatmentFaq, TreatmentHero,
} from '@/components/treatment';
import { TREATMENTS } from '@/lib/constants';
import { getLocalizedTreatment } from '@/lib/treatmentsI18n';
import { useLocalizedMedicalQA } from '@/hooks/useLocalizedMedicalQA';
import InternationalNotice from './InternationalNotice';
import TreatmentGuideLinks from './TreatmentGuideLinks';
import TreatmentReferences from './TreatmentReferences';
import TreatmentSummary from './TreatmentSummary';
import RelatedColumns from './RelatedColumns';

type ThreadKey = 'pdo' | 'plla' | 'pcl';
type ThreadType = { name: string; fullName: string; absorptionPeriod: string; note: string };
type ThreadCard = { subtitle: string; features: string[] };
type CollagenMoment = { phase: string; title: string; desc: string };
type ComparisonRow = Record<'item' | 'laser' | 'thread', string>;

/** 번역 제목에 옛 강조색 <span> 이 섞여 있다. 제목은 한 색으로 쓰므로 태그를 걷어 낸다. */
const plain = (html: string) => html.replace(/<[^>]+>/g, '');

// 실 세 가닥. 피부 겉의 점(삽입점)에서 피하지방을 지나 SMAS 위까지 내려간다. 오른쪽은 층 이름 자리로 비운다.
const SKIN_TOP = 36;
const THREADS = [46, 106, 166].map((x) => {
  const [p0, p1, p2] = [[x, SKIN_TOP], [x + 44, 130], [x + 8, 216]];
  const point = (t: number, axis: 0 | 1) => (1 - t) ** 2 * p0[axis] + 2 * (1 - t) * t * p1[axis] + t ** 2 * p2[axis];
  const slope = (t: number, axis: 0 | 1) => 2 * (1 - t) * (p1[axis] - p0[axis]) + 2 * t * (p2[axis] - p1[axis]);
  // 돌기(코그)는 실에서 삽입점 쪽으로 비스듬히 선다. 서버와 브라우저의 끝자리가 갈리지 않게 반올림한다.
  const cogs = [0.4, 0.52, 0.64, 0.76, 0.88].map((t) => {
    const [cx, cy, back] = [point(t, 0), point(t, 1), Math.atan2(slope(t, 1), slope(t, 0)) + Math.PI];
    return [-0.65, 0.65]
      .map((turn) => `M${cx.toFixed(1)} ${cy.toFixed(1)}L${(cx + 13 * Math.cos(back + turn)).toFixed(1)} ${(cy + 13 * Math.sin(back + turn)).toFixed(1)}`)
      .join('');
  });
  return { x, d: `M${p0} Q${p1} ${p2}`, cogs: cogs.join('') };
});

const ThreadDiagram = ({ labels }: { labels: Record<'epidermis' | 'dermis' | 'subcutaneous' | 'smas', string> }) => (
  /* 아랍어 페이지에서도 textAnchor 가 같은 쪽을 가리키게 방향을 고정한다 */
  <svg viewBox="0 0 340 262" className="h-auto w-full max-w-xl" direction="ltr">
    <rect y={SKIN_TOP} width="340" height="28" fill="#f5e6df" />
    <rect y="64" width="340" height="56" fill="#e8d4c8" />
    <rect y="120" width="340" height="88" fill="#d4b8a8" />
    <rect y="208" width="340" height="54" fill="#b4988d" />

    {[
      { y: 54, text: labels.epidermis },
      { y: 96, text: labels.dermis },
      { y: 168, text: labels.subcutaneous },
      { y: 239, text: labels.smas },
    ].map((layer) => (
      <text key={layer.y} x="328" y={layer.y} className="text-xs font-medium" fill="#3b2a23" textAnchor="end">{layer.text}</text>
    ))}

    {THREADS.map((thread, i) => (
      <g key={thread.x} fill="none" stroke="#a8641c" strokeLinecap="round" strokeLinejoin="round">
        <motion.path
          d={thread.d}
          strokeWidth="3"
          initial={{ pathLength: 0 }}
          whileInView={{ pathLength: 1 }}
          viewport={{ once: true }}
          transition={{ duration: 0.9, delay: i * 0.25, ease: 'easeOut' }}
        />
        <motion.path
          d={thread.cogs}
          strokeWidth="2"
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={{ once: true }}
          transition={{ duration: 0.4, delay: 0.8 + i * 0.25 }}
        />
        {/* 당겨 올리는 방향 */}
        <motion.path
          d={`M${thread.x} 23V5M${thread.x - 6} 11L${thread.x} 5L${thread.x + 6} 11`}
          strokeWidth="2"
          initial={{ opacity: 0, y: 6 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5, delay: 1.4 }}
        />
        <circle cx={thread.x} cy={SKIN_TOP} r="5.5" fill="#f3b562" strokeWidth="1.5" />
      </g>
    ))}
  </svg>
);

export default function ThreadDetail() {
  const t = useTranslations('treatments');
  const tCommon = useTranslations('common');
  const locale = useLocale();
  const treatment = getLocalizedTreatment(TREATMENTS.lifting.thread, 'thread', locale);
  const d = (key: string) => t(`lifting.thread.detail.${key}`);
  const raw = <T,>(key: string) => t.raw(`lifting.thread.detail.${key}`) as T;
  const title = (key: string) => plain(raw<string>(key));

  const threadTypes = raw<Record<ThreadKey, ThreadType>>('threadTypes');
  const collagen = raw<Record<'immediate' | 'oneToTwo' | 'threeToSix', CollagenMoment>>('collagenTimeline');
  const comparisonHeaders = raw<ComparisonRow>('comparison.headers');
  const comparisonRows = raw<ComparisonRow[]>('comparison.rows');
  const facts = [
    { label: d('treatmentInfo.labels.duration'), value: treatment.duration },
    { label: d('treatmentInfo.labels.anesthesia'), value: treatment.anesthesia },
    { label: d('treatmentInfo.labels.recovery'), value: treatment.recovery },
    { label: d('treatmentInfo.labels.results'), value: treatment.results },
  ];

  const medicalQA = useLocalizedMedicalQA();
  const relatedQA = medicalQA.filter((qa) => qa.relatedTreatments?.some((id) => (id as string) === 'thread')).slice(0, 3);

  return (
    <>
      <TreatmentHero
        breadcrumb={[{ navKey: 'lifting', href: '/lifting' }, { navKey: 'thread' }]}
        title={treatment.name}
        nameEn={treatment.nameEn}
        tagline={treatment.tagline}
        description={treatment.description}
        media={{ kind: 'photo', src: '/images/treatments/consult-face-design.webp', alt: treatment.name, focus: 'object-[42%_30%]' }}
        facts={facts}
      />

      {/* 한눈에 보기 — 이 페이지가 보여 주는 값을 한 문단으로(한국어만) */}
      <TreatmentSummary name={treatment.name} intro={treatment.description} facts={facts} priceId="thread" />

      <PriceTable treatmentId="thread">
        <TreatmentGuideLinks treatmentId="thread" />
      </PriceTable>

      {/* 실리프팅의 장점 — 실이 들어가는 자리 그림과 네 가지 */}
      <section className="section-gap-lg bg-white">
        <div className="container-custom">
          <SectionHeading title={title('advantages.title')} eyebrow={d('advantages.sectionLabel')} lead={d('advantages.description')} />
          <div className="mt-10 grid items-center gap-8 md:mt-14 lg:grid-cols-2 lg:gap-16">
            <ThreadDiagram labels={raw('skinLayers')} />
            <RowList rows={treatment.benefits.map((benefit) => ({ title: benefit.title, body: benefit.desc }))} />
          </div>
        </div>
      </section>

      {/* 실 종류 — 그림 속 글과 카드로 나뉘어 있던 내용을 한 줄에 */}
      <section className="section-gap-lg bg-background">
        <div className="container-custom">
          <SectionHeading title={title('threadTypesSection.title')} lead={d('threadTypesSection.description')} />
          <ul className="mt-8 md:mt-12">
            {(['pdo', 'plla', 'pcl'] as const).map((key) => {
              const type = threadTypes[key];
              const card = raw<ThreadCard>(`threadTypesSection.${key}Card`);
              return (
                <li key={key} className="grid gap-3 border-t border-secondary/15 py-6 last:border-b md:grid-cols-[4fr_4fr_6fr] md:gap-8 md:py-8 lg:gap-16">
                  <div>
                    <h3 className="text-2xl font-bold text-secondary md:text-3xl">{type.name}</h3>
                    <p className="font-serif text-lg text-primary-ink">{type.fullName}</p>
                  </div>
                  <div>
                    <p className="text-lg font-bold text-secondary">{card.subtitle}</p>
                    <p className="text-body text-mono">{type.note}</p>
                  </div>
                  <div>
                    <p className="text-lg font-bold text-secondary">{type.absorptionPeriod}</p>
                    <p className="text-body text-mono">{card.features.join(' · ')}</p>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      {/* 레이저 리프팅과 비교 */}
      <section className="section-gap-lg bg-white">
        <div className="container-custom">
          <SectionHeading title={title('comparison.title')} lead={d('comparison.description')} className="mb-8 md:mb-12" />
          {/* 세 칸뿐이라 휴대폰에서 첫 칸을 넓힌다. 그러지 않으면 'Combination' 같은 낱말이 잘린다. */}
          <div className="max-md:[&_thead_th:first-child]:w-[31%]">
            <ComparisonTable
              headers={[comparisonHeaders.item, comparisonHeaders.laser, comparisonHeaders.thread]}
              rows={comparisonRows.map((row) => [row.item, row.laser, row.thread])}
              highlight={2}
            />
          </div>
        </div>
      </section>

      {/* 시술 과정과 콜라겐 재생 과정 */}
      <section className="section-gap-lg bg-background">
        <div className="container-custom">
          <SectionHeading title={d('processSection.title')} className="mb-8 md:mb-12" />
          <ProcessSteps steps={treatment.process} />

          <SectionHeading title={title('collagenSection.title')} lead={d('collagenSection.description')} size="h2" className="mb-8 mt-14 md:mb-12 md:mt-20" />
          <EffectTimeline
            items={[collagen.immediate, collagen.oneToTwo, collagen.threeToSix].map((moment) => ({ time: moment.phase, effect: moment.title, desc: moment.desc }))}
          />
        </div>
      </section>

      {/* 시술 부위 — 화살표가 부위마다 당기는 방향을 보여 준다 */}
      <section className="section-gap-lg bg-white">
        <div className="container-custom grid items-center gap-8 lg:grid-cols-2 lg:gap-16">
          <div>
            <SectionHeading title={d('targetAreasSection.title')} lead={d('targetAreasSection.description')} />
            <p className="mt-6 border-y border-border py-5 text-lg font-bold text-secondary md:mt-8 md:text-xl">{treatment.targetAreas.join(' · ')}</p>
          </div>
          <DeviceStage
            src="/images/lifting/Gemini_Generated_Image_h2bh3zh2bh3zh2bh.png"
            alt={t('lifting.thread.ui.diagramAlt')}
            whiteBackground
            floor={false}
            sizes="(min-width: 1024px) 560px, 100vw"
            className="aspect-[4/3] rounded-2xl"
          />
        </div>
      </section>

      {/* 시술 정보 — 추천 대상과 주의사항. 시간·마취·회복·지속은 첫 화면에 있다. */}
      <section className="section-gap-lg bg-background">
        <div className="container-custom">
          <SectionHeading title={title('treatmentInfo.title')} />
          <InfoColumns
            className="mt-8 md:mt-12"
            columns={[
              { title: d('recommended.title'), items: treatment.idealFor },
              { title: title('cautions.title'), items: treatment.cautions },
            ]}
          />
          <TreatmentReferences treatmentId="thread" />
        </div>
      </section>

      {/* 관련 칼럼 — 이 시술을 다룬 원장 칼럼(한국어, 있을 때만) */}
      <RelatedColumns path="/lifting/thread" />

      {/* 외국인 환자 안내 (P1-2) — en·ja·zh·zh-TW에서만 렌더 */}
      <InternationalNotice treatmentId="thread" />

      <TreatmentFaq title={d('faq.title')} items={treatment.faqs} idPrefix="thread">
        {relatedQA.length > 0 && (
          <div className="mt-10 md:mt-14">
            <h3 className="mb-3 text-lg font-bold text-primary-ink">{d('faq.relatedQA')}</h3>
            <ul>
              {relatedQA.map((qa) => (
                <li key={qa.id} className="border-t border-border py-5 last:border-b">
                  <Link
                    href={`/medical#${qa.id}`}
                    className="inline-flex min-h-11 items-center text-body font-bold text-secondary underline decoration-primary/60 underline-offset-4 transition-colors hover:decoration-secondary md:text-lg"
                  >
                    {qa.question}
                  </Link>
                  <p className="mt-1 text-body leading-relaxed text-mono">{qa.answer}</p>
                </li>
              ))}
            </ul>
          </div>
        )}
      </TreatmentFaq>

      <TreatmentCta title={d('cta.title')} description={d('cta.description')} bookLabel={d('cta.consultButton')} />

      <RelatedTreatments title={tCommon('relatedTreatments')} ids={treatment.relatedTreatments ?? []} />
    </>
  );
}
