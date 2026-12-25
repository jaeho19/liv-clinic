'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslations } from 'next-intl';
import { motion } from 'framer-motion';
import Image from 'next/image';
import { SectionHeading, TreatmentCta, TreatmentHero } from '@/components/treatment';
import InternationalNotice from './InternationalNotice';
import TreatmentSummary from './TreatmentSummary';
import RelatedColumns from './RelatedColumns';

type Photo = { src: string; alt: string; width: number; height: number };

/** 번역 제목에 옛 강조색 <span> 이 섞여 있다. 제목은 한 색으로 쓰므로 태그를 걷어 낸다. */
const plain = (html: string) => html.replace(/<[^>]+>/g, '');

/** 번역 문구 안의 <strong> 을 살린다 */
const Rich = ({ html }: { html: string }) => <span dangerouslySetInnerHTML={{ __html: html }} />;

// 돌기가 있는 실 위에 크기가 다른 세 가지 히알루론산 캡슐이 붙어 있고, 둘레로 조금씩 풀려나오는 모습.
// 좌표는 서버와 브라우저의 끝자리가 갈리지 않게 반올림한다.
const threadY = (x: number) => 112 - 16 * Math.sin((x / 400) * 2 * Math.PI);
const THREAD_PATH = `M${Array.from({ length: 41 }, (_, i) => `${i * 10} ${threadY(i * 10).toFixed(1)}`).join('L')}`;
const COG_PATH = Array.from({ length: 15 }, (_, i) => 18 + i * 26)
  .map((x) => `M${x + 9} ${(threadY(x) - 11).toFixed(1)}L${x} ${threadY(x).toFixed(1)}L${x + 9} ${(threadY(x) + 11).toFixed(1)}`)
  .join('');
const CAPSULES = [
  { label: 'MICRO', x: 82, r: 32, at: [82], dots: 12 },
  { label: 'SUB', x: 214, r: 19, at: [190, 238], dots: 8 },
  { label: 'NANO', x: 331, r: 10, at: [300, 331, 362], dots: 6 },
].map((group) => ({
  ...group,
  capsules: group.at.map((x) => ({ x, y: Number(threadY(x).toFixed(1)) })),
  released: group.at.flatMap((x) =>
    Array.from({ length: group.dots }, (_, i) => {
      const angle = ((i + 0.5) / group.dots) * 2 * Math.PI;
      const distance = group.r + (i % 2 ? 9 : 16);
      return { x: (x + distance * Math.cos(angle)).toFixed(1), y: (threadY(x) + distance * Math.sin(angle)).toFixed(1) };
    })
  ),
}));

const NamicaDiagram = () => (
  <svg viewBox="0 0 400 230" className="h-auto w-full max-w-xl" direction="ltr" aria-hidden="true">
    <rect width="400" height="230" fill="#f5e6df" />
    <rect y="176" width="400" height="54" fill="#e8d4c8" />
    <g fill="none" stroke="#a8641c" strokeLinecap="round" strokeLinejoin="round">
      <motion.path
        d={THREAD_PATH}
        strokeWidth="4"
        initial={{ pathLength: 0 }}
        whileInView={{ pathLength: 1 }}
        viewport={{ once: true }}
        transition={{ duration: 1, ease: 'easeOut' }}
      />
      <motion.path
        d={COG_PATH}
        strokeWidth="2"
        initial={{ opacity: 0 }}
        whileInView={{ opacity: 1 }}
        viewport={{ once: true }}
        transition={{ duration: 0.4, delay: 0.7 }}
      />
    </g>
    {CAPSULES.map((group, i) => (
      <g key={group.label}>
        {group.capsules.map((capsule) => (
          <circle key={capsule.x} cx={capsule.x} cy={capsule.y} r={group.r} fill="#f3b562" stroke="#a8641c" strokeWidth="1.5" />
        ))}
        {/* 큰 입자부터 차례로 풀려나온다 */}
        <motion.g
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6, delay: 0.9 + i * 0.5 }}
        >
          {group.released.map((dot) => (
            <circle key={`${dot.x} ${dot.y}`} cx={dot.x} cy={dot.y} r="2" fill="#a8641c" />
          ))}
        </motion.g>
        <text x={group.x} y="207" className="text-xs font-medium" fill="#3b2a23" textAnchor="middle">{group.label}</text>
      </g>
    ))}
  </svg>
);

/** 연수 사진. 폭의 비를 사진 비율에 맞춰, 자르지 않고도 높이가 나란하다. EXIF 로 돌아간 사진은 바로 선 크기를 적는다. */
const GALLERY = [
  { src: '/images/aptos/certification-ceremony.jpg', width: 900, height: 1200, frame: 'aspect-[3/4]', cell: '', sizes: '(min-width: 768px) 27vw, 50vw' },
  { src: '/images/aptos/presentation-mips.jpg', width: 1200, height: 900, frame: 'aspect-[4/3]', cell: 'order-first col-span-2 md:order-none md:col-span-1', sizes: '(min-width: 768px) 46vw, 100vw' },
  { src: '/images/aptos/consultation.jpg', width: 3024, height: 4032, frame: 'aspect-[3/4]', cell: '', sizes: '(min-width: 768px) 27vw, 50vw' },
];

const CERTIFICATE: Photo = {
  src: '/images/aptos/certificate.jpg',
  alt: 'APTOS Professional Course Certificate – Kim Sooyoung',
  width: 1214,
  height: 1707,
};

const PRODUCT_IMAGES = [
  '/images/aptos/Gemini_Generated_Image_8ht5zd8ht5zd8ht5.png',
  '/images/aptos/Gemini_Generated_Image_1kxewx1kxewx1kxe.png',
  '/images/aptos/Gemini_Generated_Image_8ht5zd8ht5zd8ht5.png',
];

/**
 * 사진을 크게 보는 창. 바깥이나 닫기 단추를 누르거나 ESC 로 닫고, 닫으면 눌렀던 사진으로 돌아간다.
 * main 의 등장 효과(page-enter)에 transform 이 남아 있어 그 안의 fixed 는 화면이 아니라 페이지 전체를 채운다. 그래서 body 에 단다.
 */
const Lightbox = ({ photo, closeLabel, onClose }: { photo: Photo; closeLabel: string; onClose: () => void }) => {
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      opener?.focus({ preventScroll: true });
    };
  }, [onClose]);

  return createPortal(
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.2 }}
      className="fixed inset-0 z-[70] flex items-center justify-center bg-walnut/95 p-4 md:p-10"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={photo.alt}
    >
      <Image
        src={photo.src}
        alt={photo.alt}
        width={photo.width}
        height={photo.height}
        sizes="(max-width: 1024px) 100vw, 1024px"
        className="h-auto max-h-full w-auto max-w-full rounded-lg object-contain lg:max-w-[1024px]"
        onClick={(e) => e.stopPropagation()}
      />
      <button
        ref={closeRef}
        type="button"
        onClick={onClose}
        aria-label={closeLabel}
        className="absolute end-4 top-4 flex h-12 w-12 items-center justify-center rounded-full border border-linen/50 bg-walnut text-linen transition-colors hover:border-linen focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-lamp"
      >
        <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
        </svg>
      </button>
    </motion.div>,
    document.body
  );
};

export default function AptosDetail() {
  const t = useTranslations('treatments');
  const tCommon = useTranslations('common');
  const [zoomed, setZoomed] = useState<Photo | null>(null);
  const closeZoom = useCallback(() => setZoomed(null), []);
  const d = (key: string) => t(`lifting.aptos.detail.${key}`);
  const raw = <T,>(key: string) => t.raw(`lifting.aptos.detail.${key}`) as T;

  const namicaDescription = raw<string>('namicaSection.description');
  const namicaFeatures = raw<{ text: string }[]>('namicaSection.features');
  const phaseEffects = raw<{ phase: string; period: string; description: string; detail: string }[]>('phaseEffects');
  const positioning = raw<{ code: string; desc: string }[]>('lineupSection.positioning');
  const products = raw<{ name: string; desc: string }[]>('lineupSection.products');
  const certifications = raw<{ label: string; value: string }[]>('certifications');
  const gallery = raw<{ alt: string; caption: string }[]>('gallery');
  const facts = [{ label: d('hero.durationLabel'), value: d('hero.durationValue') }];

  return (
    <>
      <TreatmentHero
        breadcrumb={[{ navKey: 'lifting', href: '/lifting' }, { navKey: 'aptos' }]}
        title={plain(raw<string>('hero.title'))}
        tagline={d('hero.badge')}
        description={d('hero.description')}
        media={{ kind: 'photo', src: '/images/aptos/procedure-main.jpg', alt: d('hero.imageAlt'), focus: 'object-[50%_52%]' }}
        facts={facts}
      />

      {/* 한눈에 보기 — 이 페이지가 보여 주는 값을 한 문단으로(한국어만) */}
      <TreatmentSummary name={t('lifting.aptos.name')} intro={namicaDescription} facts={facts} />

      {/* NAMICA 기술 — 실에 붙은 캡슐 그림과 네 가지 */}
      <section className="section-gap-lg bg-background">
        <div className="container-custom">
          <SectionHeading title={d('namicaSection.title')} />
          <p className="mt-4 max-w-3xl text-body leading-relaxed text-mono md:text-lg">
            <Rich html={namicaDescription} />
          </p>
          <div className="mt-10 grid items-center gap-8 md:mt-14 lg:grid-cols-2 lg:gap-16">
            <figure>
              <NamicaDiagram />
              <figcaption className="mt-3 text-small text-mono-light">{d('namicaIllustration.subtitle')}</figcaption>
            </figure>
            <ul>
              {namicaFeatures.map((feature) => (
                <li key={feature.text} className="border-t border-secondary/15 py-4 text-lg font-bold text-secondary last:border-b md:py-5 md:text-xl">
                  {feature.text}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* 3단계 효과 — 공용 EffectTimeline 과 같은 모양. 단계마다 설명이 두 줄이라 여기서 그린다. */}
      <section className="section-gap-lg bg-white">
        <div className="container-custom">
          <SectionHeading title={d('phaseSection.title')} lead={d('phaseSection.description')} className="mb-8 md:mb-12" />
          <ol className="relative grid gap-y-6 border-s border-secondary/25 ps-6 lg:grid-cols-3 lg:gap-10 lg:border-s-0 lg:border-t lg:ps-0 lg:pt-6">
            {phaseEffects.map((effect) => (
              <li key={effect.phase} className="relative">
                <span aria-hidden="true" className="absolute -start-[29px] top-2 h-2.5 w-2.5 rounded-full bg-primary-ink lg:-top-[29px] lg:start-0" />
                <span className="block text-small text-mono-light">{effect.period}</span>
                <h3 className="mt-0.5 text-lg font-bold text-secondary md:text-xl">{effect.phase}</h3>
                <p className="mt-2 text-body font-bold text-mono">{effect.description}</p>
                <p className="mt-0.5 text-body text-mono">{effect.detail}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* 실의 종류 — 쓰임과 제품 설명을 한 줄에, 아래에 인증 */}
      <section className="section-gap-lg bg-background">
        <div className="container-custom">
          <SectionHeading title={d('lineupSection.title')} className="mb-8 md:mb-12" />
          <ul>
            {products.map((product, i) => (
              <li key={product.name} className="grid gap-4 border-t border-secondary/15 py-6 last:border-b sm:grid-cols-[200px_1fr] sm:gap-x-8 sm:gap-y-3 md:py-8 lg:grid-cols-[300px_3fr_5fr] lg:items-center lg:gap-x-12">
                {/* 사진의 흰 바탕을 무대 색에 스며들게 한다 */}
                <div className="relative isolate aspect-[2/1] overflow-hidden rounded-xl bg-linen sm:row-span-2 sm:self-start lg:row-span-1 lg:self-auto">
                  <Image src={PRODUCT_IMAGES[i]} alt={product.name} fill sizes="(min-width: 1024px) 300px, (min-width: 640px) 200px, 100vw" className="object-cover mix-blend-multiply" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-secondary md:text-xl">{product.name}</h3>
                  <p className="font-serif text-lg text-primary-ink lining-nums">{positioning[i].code}</p>
                </div>
                <div className="sm:col-start-2 lg:col-start-3">
                  <p className="text-body font-bold text-secondary">{positioning[i].desc}</p>
                  <p className="mt-1 text-body text-mono">{product.desc}</p>
                </div>
              </li>
            ))}
          </ul>

          <h3 className="mb-4 mt-10 text-lg font-bold text-primary-ink md:mt-14">{d('certificationsSection.title')}</h3>
          <dl className="grid grid-cols-2 gap-x-6 border-t border-secondary/25 md:grid-cols-4">
            {certifications.map((cert) => (
              <div key={cert.label} className="border-b border-secondary/10 py-4 md:border-b-0 md:py-6">
                <dt className="text-2xl text-secondary md:text-4xl">{cert.label}</dt>
                <dd className="text-small text-mono">{cert.value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* 본사 연수 — 수료증과 사진. 누르면 크게 본다. */}
      <section className="section-gap-lg bg-white">
        <div className="container-custom">
          <div className="grid gap-8 lg:grid-cols-[1fr_260px] lg:items-end lg:gap-16">
            <div>
              <SectionHeading title={d('trainingSection.title')} lead={d('trainingSection.description')} />
              <div className="mt-8 border-t border-border pt-5 md:mt-12 md:pt-6">
                <h3 className="text-lg font-bold text-secondary md:text-xl">
                  <button
                    type="button"
                    onClick={() => setZoomed(CERTIFICATE)}
                    className="cursor-pointer text-start underline decoration-primary/60 underline-offset-4 transition-colors hover:decoration-secondary"
                  >
                    {d('trainingSection.certificateTitle')}
                  </button>
                </h3>
                <p className="mt-1 text-body text-mono">{d('trainingSection.certificateName')}</p>
                <p className="mt-1 text-small text-mono-light">{d('trainingSection.certificateIssuer')}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setZoomed(CERTIFICATE)}
              className="block w-44 cursor-zoom-in overflow-hidden rounded-xl sm:w-52 lg:w-full"
              aria-label={tCommon('viewLarger', { label: d('trainingSection.certificateTitle') })}
            >
              <Image src={CERTIFICATE.src} alt={CERTIFICATE.alt} width={CERTIFICATE.width} height={CERTIFICATE.height} sizes="260px" className="h-auto w-full" draggable={false} />
            </button>
          </div>

          <div className="mt-10 grid grid-cols-2 gap-4 md:mt-14 md:grid-cols-[9fr_16fr_9fr] md:gap-6">
            {GALLERY.map(({ frame, cell, sizes, ...photo }, i) => (
              <figure key={photo.src} className={cell}>
                <button
                  type="button"
                  onClick={() => setZoomed({ ...photo, alt: gallery[i].alt })}
                  className={`relative block w-full cursor-zoom-in overflow-hidden rounded-xl ${frame}`}
                  aria-label={tCommon('viewLarger', { label: gallery[i].caption })}
                >
                  <Image src={photo.src} alt={gallery[i].alt} fill sizes={sizes} className="object-cover" />
                </button>
                <figcaption className="mt-2 text-small text-mono-light">{gallery[i].caption}</figcaption>
              </figure>
            ))}
          </div>
        </div>
      </section>

      {/* 관련 칼럼 — 이 시술을 다룬 원장 칼럼(한국어, 있을 때만) */}
      <RelatedColumns path="/lifting/aptos" />

      {/* 외국인 환자 안내 (P1-2) — en·ja·zh·zh-TW에서만 렌더 */}
      <InternationalNotice treatmentId="aptos" />

      <TreatmentCta title={d('cta.title')} description={d('cta.description')} bookLabel={d('cta.button')} />

      {zoomed && <Lightbox photo={zoomed} closeLabel={tCommon('close')} onClose={closeZoom} />}
    </>
  );
}
