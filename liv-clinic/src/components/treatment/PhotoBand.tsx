import Image from 'next/image';
import RowList, { type Row } from './RowList';
import SectionHeading from './SectionHeading';

type Props = {
  title: string;
  eyebrow?: string;
  lead?: string;
  rows: Row[];
  /** 병원에서 찍은 사진 */
  image: string;
  /** 화면 비율이 바뀌어도 남아야 할 곳(object-[x_y]) */
  focus?: string;
};

/** '리브성형외과의 …' 구역 — 호두색 바탕, 왼쪽 사진은 화면 끝까지 닿는다. 한 페이지에 한 번만 쓴다. */
export default function PhotoBand({ title, eyebrow, lead, rows, image, focus = 'object-[50%_40%]' }: Props) {
  return (
    <section className="bg-walnut text-linen">
      <div className="grid lg:grid-cols-2">
        <div className="relative aspect-[4/3] overflow-hidden lg:aspect-auto lg:min-h-[600px]">
          <Image src={image} alt="" fill sizes="(min-width: 1024px) max(50vw, 900px), 100vw" className={`object-cover ${focus}`} />
        </div>
        <div className="flex flex-col justify-center px-[var(--container-padding)] py-12 lg:py-20 lg:ps-16 lg:pe-[max(var(--container-padding),calc((100vw_-_var(--container-max))/2_+_var(--container-padding)))]">
          <SectionHeading title={title} eyebrow={eyebrow} lead={lead} onDark className="mb-6 md:mb-10" />
          <RowList onDark rows={rows} />
        </div>
      </div>
    </section>
  );
}
