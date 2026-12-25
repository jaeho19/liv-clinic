import Image from 'next/image';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/routing';
import Breadcrumb, { type BreadcrumbItem } from '@/components/ui/Breadcrumb';
import DeviceStage from './DeviceStage';

export type HeroMedia =
  /** 병원에서 찍은 사진. focus 는 화면 비율이 바뀌어도 남아야 할 곳(object-[x_y]). */
  | { kind: 'photo'; src: string; alt: string; focus?: string }
  /** 장비 사진 */
  | { kind: 'device'; src: string; alt: string; whiteBackground?: boolean };

type Props = {
  breadcrumb: BreadcrumbItem[];
  title: string;
  /** 시술의 영문 이름. 제목과 같으면 내지 않는다. */
  nameEn?: string;
  tagline?: string;
  description: string;
  media: HeroMedia;
  /** 사진 아래 한 줄로 까는 값(시술 시간·마취·회복 기간 등). 넷까지. */
  facts?: { label: string; value: string }[];
};

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/**
 * 시술 페이지가 함께 쓰는 첫 화면. 왼쪽 호두색에 글, 오른쪽에 화면 끝까지 닿는 사진, 아래에 시술 정보 한 줄.
 * 색·글자 크기·단추는 여기서만 정한다. 페이지는 글과 사진만 넘긴다.
 */
export default function TreatmentHero({ breadcrumb, title, nameEn, tagline, description, media, facts = [] }: Props) {
  const t = useTranslations('treatments.common');
  const shown = facts.filter((f) => f.label && f.value);

  return (
    <section className="bg-walnut pt-20 text-linen">
      <div className="grid lg:grid-cols-2">
        <div className="relative aspect-[4/3] overflow-hidden sm:aspect-[16/9] lg:order-2 lg:aspect-auto lg:min-h-[580px]">
          {media.kind === 'photo' ? (
            <Image
              src={media.src}
              alt={media.alt}
              fill
              preload
              // 칸 높이(580px)를 채우느라 3:2 사진이 칸보다 넓게 그려진다 — 50vw 로 적으면 작은 파일을 받아 흐려진다
              sizes="(min-width: 1024px) max(50vw, 870px), 100vw"
              className={`object-cover ${media.focus ?? ''}`}
            />
          ) : (
            <DeviceStage src={media.src} alt={media.alt} whiteBackground={media.whiteBackground} preload className="h-full" />
          )}
        </div>

        <div className="flex flex-col px-[var(--container-padding)] pb-10 pt-5 lg:pb-14 lg:pe-14 lg:ps-[max(var(--container-padding),calc((100vw_-_var(--container-max))/2_+_var(--container-padding)))] lg:pt-8">
          <Breadcrumb items={breadcrumb} onDark />
          <div className="my-auto pt-6 lg:py-10">
            {nameEn && !same(nameEn, title) && <p className="mb-2 font-serif text-xl text-lamp md:text-2xl">{nameEn}</p>}
            <h1 className="font-heading break-words text-[clamp(2.125rem,4vw,3.5rem)] leading-[1.2] text-white">{title}</h1>
            {tagline && <p className="mt-3 text-lg text-linen/80">{tagline}</p>}
            <p className="mt-5 max-w-lg whitespace-pre-line text-base leading-relaxed text-linen md:mt-6 md:text-lg">{description}</p>
            <Link
              href="/contact"
              className="mt-7 inline-flex min-h-[52px] items-center justify-center rounded-full bg-linen px-8 py-3 font-bold text-secondary transition-colors duration-300 hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-lamp md:mt-9"
            >
              {t('bookConsultation')}
            </Link>
          </div>
        </div>
      </div>

      {shown.length > 0 && (
        <div className="border-t border-linen/20">
          <dl className="container-custom grid grid-cols-2 gap-x-6 gap-y-5 py-6 lg:grid-cols-4 lg:gap-x-10 lg:py-7">
            {shown.map((fact) => (
              <div key={fact.label}>
                <dt className="text-small text-linen/70">{fact.label}</dt>
                <dd className="mt-1 text-body font-bold text-white">{fact.value}</dd>
              </div>
            ))}
          </dl>
        </div>
      )}
    </section>
  );
}
