import { Fragment } from 'react';

type Props = {
  title: string;
  /** 제목 위의 영문 한 줄. 외국어 페이지에서 제목과 같으면 내지 않는다. */
  eyebrow?: string;
  lead?: string;
  /** 호두색 구역 위 */
  onDark?: boolean;
  size?: 'h1' | 'h2';
  id?: string;
  className?: string;
};

/** 시술 페이지의 구역 제목 — 홈과 같은 모양(왼쪽 맞춤, 영문 한 줄, 한국어는 고운바탕). */
export default function SectionHeading({ title, eyebrow, lead, onDark = false, size = 'h1', id, className = '' }: Props) {
  const showEyebrow = eyebrow && eyebrow.trim().toLowerCase() !== title.trim().toLowerCase();
  return (
    <div className={className}>
      {showEyebrow && (
        <p className={`mb-1 font-serif text-lg md:mb-2 md:text-xl ${onDark ? 'text-lamp' : 'text-primary-ink'}`}>{eyebrow}</p>
      )}
      <h2 id={id} className={`font-heading ${size === 'h1' ? 'text-h1' : 'text-h2'} ${onDark ? 'text-linen' : 'text-secondary'}`}>
        {/* 'Melasma/Pigmentation' 처럼 이어 쓴 긴 말은 빗금 뒤에서 줄을 바꿀 수 있게 한다 */}
        {title.split('/').map((part, i) => (i === 0 ? part : <Fragment key={i}>/<wbr />{part}</Fragment>))}
      </h2>
      {lead && <p className={`mt-4 max-w-2xl text-body ${onDark ? 'text-linen/80' : 'text-mono'}`}>{lead}</p>}
    </div>
  );
}
