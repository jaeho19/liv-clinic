'use client';

// Design Ref: §2 — Option C(실용 균형). 1회성 통이미지 페이지이므로 공유 모듈 없이
// 이 파일 안에 이미지 manifest 상수 + 작은 FadeUpImage 블록으로 구성.
// 첫 화면과 맨 아래 상담 구역만 다른 시술 페이지와 같은 틀을 쓴다(가운데 통이미지는 그대로).
import Image from 'next/image';
import { motion } from 'framer-motion';
import { useLocale, useTranslations } from 'next-intl';
import TreatmentSummary from '@/components/sections/TreatmentSummary';
import { TreatmentCta, TreatmentHero } from '@/components/treatment';

const IMG_DIR = '/images/antiaging/hilowave';

// 통이미지 위에 % 절대좌표로 얹는 영상 오버레이 (피부 단면 다이어그램 → 애니메이션)
interface VideoOverlay {
  src: string;
  poster: string;
  topPct: number;
  leftPct: number;
  widthPct: number;
  heightPct: number;
}

interface StackImage {
  src: string;
  width: number;
  height: number;
  alt: string;
  videoOverlay?: VideoOverlay;
}

const KAKAO_CHANNEL = 'https://pf.kakao.com/_hgFwn';

// 2~9번 이미지 (실측 치수 — CLS 방지)
// Design Ref: §3.1 — IMAGES manifest
const IMAGES: StackImage[] = [
  { src: `${IMG_DIR}/hilowave-2.jpg`, width: 1920, height: 1071, alt: '지금 이런 변화가 느껴지시나요' },
  {
    src: `${IMG_DIR}/hilowave-3b.jpg`,
    width: 1920,
    height: 988,
    alt: '힐로웨이브란 — 피부 단면 다이어그램',
    // 우측 피부 단면 다이어그램 자리를 동일 디자인의 애니메이션 영상으로 대체.
    // 왼쪽 글("퍼져", "만들어냅니다")이 803px 에서 끝난다 — 영상은 800px 에서 시작하고 가장자리를 풀어 글을 가리지 않는다
    videoOverlay: {
      src: '/videos/hilowave-skin.mp4',
      poster: '/videos/hilowave-skin-poster.jpg',
      topPct: 28.34,
      leftPct: 41.67,
      widthPct: 57.29,
      heightPct: 58.81,
    },
  },
  { src: `${IMG_DIR}/hilowave-4.jpg`, width: 1920, height: 1145, alt: '이런 분께 추천합니다' },
  { src: `${IMG_DIR}/hilowave-5.jpg`, width: 1920, height: 1128, alt: '자연스러운 변화의 무드' },
  { src: `${IMG_DIR}/hilowave-6.jpg`, width: 1920, height: 972, alt: 'HILO WAVE PROGRAM 가격 안내' },
  { src: `${IMG_DIR}/hilowave-7.jpg`, width: 1920, height: 1004, alt: '과하지 않게, 하지만 확실하게' },
  { src: `${IMG_DIR}/hilowave-8-doctor.jpg`, width: 1920, height: 1355, alt: '의료진 소개 — 김수영 대표원장' },
  { src: `${IMG_DIR}/hilowave-9.jpg`, width: 1920, height: 2189, alt: 'LIV EXPERIENCE 공간' },
];

// 영상 네 변을 투명하게 풀어 준다 — 네모난 경계가 보이거나 옆의 글을 덮지 않게
const OVERLAY_MASK =
  'linear-gradient(to right, transparent 0.4%, #000 2.2%, #000 98.8%, transparent), linear-gradient(to bottom, transparent, #000 5%, #000 95%, transparent)';

// 스크롤 진입 시 fade-up + 미세 hover 효과 블록
// Plan SC7 — fade-up / Design Ref: §5.1 D4 — 미세 hover
function FadeUpImage({ img }: { img: StackImage }) {
  const v = img.videoOverlay;
  return (
    <motion.div
      className="relative w-full max-w-[1920px] mx-auto transition-transform transition-shadow duration-500 hover:scale-[1.005] hover:shadow-[0_8px_40px_rgba(0,0,0,0.06)]"
      initial={{ opacity: 0, y: 32 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-10% 0px' }}
      transition={{ duration: 0.7, ease: 'easeOut' }}
    >
      <Image
        src={img.src}
        width={img.width}
        height={img.height}
        alt={img.alt}
        quality={95}
        sizes="100vw"
        className="block w-full h-auto"
      />
      {v && (
        <video
          src={v.src}
          poster={v.poster}
          autoPlay
          loop
          muted
          playsInline
          preload="metadata"
          aria-hidden="true"
          className="absolute z-[1] object-cover pointer-events-none"
          style={{
            top: `${v.topPct}%`,
            left: `${v.leftPct}%`,
            width: `${v.widthPct}%`,
            height: `${v.heightPct}%`,
            maskImage: OVERLAY_MASK,
            WebkitMaskImage: OVERLAY_MASK,
            maskComposite: 'intersect',
            WebkitMaskComposite: 'source-in',
          }}
        />
      )}
    </motion.div>
  );
}

type EnKo = { en: string; ko: string };
type ProgramItem = { name: string; desc: string; price: string };

export default function HiloWavePage() {
  // 글자 본문 — 글자판(hilowave-v2)과 같은 번역 키. 이미지에만 있던 내용을 서버 HTML 에도 글자로 낸다.
  const t = useTranslations('treatments');
  const tPricing = useTranslations('pricing');
  // 금액은 부가세 별도 정상가다 — 가격 안내에 이미 있는 부가세 문구를 금액 옆에 같이 낸다
  const tGuide = useTranslations('pricingGuide');
  const tUi = useTranslations('ui');
  const locale = useLocale();
  const k = 'antiaging.hilowave';
  const points = t.raw(`${k}.about.points`) as EnKo[];
  const ideal = t.raw(`${k}.idealFor.items`) as string[];
  const programs = t.raw(`${k}.program.items`) as ProgramItem[];

  return (
    // 가로 스크롤 원천 차단 — Plan SC5
    <div className="overflow-x-hidden bg-white">
      {/* 사진은 hilowave-1.jpg 에서 박힌 글자를 지운 것 — 글자는 번역 키로 낸다 */}
      <TreatmentHero
        breadcrumb={[{ navKey: 'antiaging', href: '/antiaging' }, { navKey: 'hilowave' }]}
        // 외국어의 name 은 「힐로웨이브란?」 꼴이라 시술 이름 자리에는 fullName 을 쓴다
        title={locale === 'ko' ? t(`${k}.name`) : t(`${k}.fullName`)}
        nameEn={t(`${k}.fullName`)}
        tagline={t(`${k}.heroTitle`)}
        description={t(`${k}.heroDesc`)}
        media={{
          kind: 'photo',
          src: '/images/treatments/hilowave-hero.webp',
          alt: `${t(`${k}.fullName`)} ${t(`${k}.heroTitle`)}`,
          focus: 'object-right',
        }}
      />

      {/* 2~9번 이미지 — 풀폭 세로 스택 + fade-up */}
      {IMAGES.map((img) => (
        <FadeUpImage key={img.src} img={img} />
      ))}

      {/* 글자 본문 — 위 이미지의 내용을 글자로(검색·AI 로봇·화면 낭독기가 읽는다) */}
      <TreatmentSummary
        name={t(`${k}.name`)}
        intro={[t(`${k}.about.body`), t(`${k}.heroDesc`)]}
        facts={programs.map((program) => ({ label: `${program.name} ${tPricing('header.price')}`, value: `${program.price}(부가세 별도)` }))}
      />
      <section className="bg-background py-12 md:py-16">
        <div className="container-custom">
          <div className="mx-auto max-w-4xl">
            <p className="mb-2 font-serif text-h4 text-primary">
              {`${t(`${k}.name`)} · ${t(`${k}.fullName`)}`}
            </p>
            <h2 className="mb-4 text-h2 text-secondary">{t(`${k}.heroTitle`)}</h2>
            <p className="mb-10 text-body leading-relaxed text-mono">{t(`${k}.heroDesc`)}</p>

            <h2 className="mb-3 text-h3 text-secondary">{t(`${k}.about.title`)}</h2>
            <p className="mb-4 text-body leading-relaxed text-mono">{t(`${k}.about.body`)}</p>
            <ul className="mb-10 list-disc space-y-1 pl-6 text-body text-mono">
              {points.map((point) => (
                <li key={point.en}>{point.ko}</li>
              ))}
            </ul>

            <h2 className="mb-3 text-h3 text-secondary">{t(`${k}.idealFor.title`)}</h2>
            <p className="mb-4 text-body leading-relaxed text-mono">{t(`${k}.idealFor.subtitle`)}</p>
            <ul className="mb-10 list-disc space-y-1 pl-6 text-body text-mono">
              {ideal.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>

            <h2 className="mb-3 text-h3 text-secondary">{t(`${k}.program.title`)}</h2>
            <ul className="mb-4 space-y-3 text-body text-mono">
              {programs.map((program) => (
                <li key={program.name}>
                  <span className="font-medium text-secondary">{`${program.name} · ${program.price}`}</span>
                  <span className="block text-small text-mono-light">{program.desc}</span>
                </li>
              ))}
            </ul>
            <p className="text-small text-mono-light">{t(`${k}.program.note`)}</p>
            <p className="mt-1 text-small text-mono-light">{tGuide('notes.vat')}</p>
          </div>
        </div>
      </section>

      <TreatmentCta title={t(`${k}.cta.title`)} description={t(`${k}.cta.description`)} bookLabel={t(`${k}.cta.button`)}>
        {/* 첫 화면 그림에 있던 카카오 상담 단추 */}
        <a href={KAKAO_CHANNEL} target="_blank" rel="noopener noreferrer" className="inline-flex items-center underline underline-offset-4 hover:text-linen">
          {tUi('stickyCta.kakao')}
        </a>
      </TreatmentCta>
    </div>
  );
}
