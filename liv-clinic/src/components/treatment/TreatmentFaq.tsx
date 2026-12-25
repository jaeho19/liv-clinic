'use client';

import { useState, type ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { ExpandableList } from '@/components/ui';
import CollapsibleContent from '@/components/ui/CollapsibleContent';
import SectionHeading from './SectionHeading';

type Props = {
  title: string;
  eyebrow?: string;
  items: readonly { q: string; a: string }[];
  /** 답 칸의 id 앞머리(페이지에서 하나뿐이어야 한다) */
  idPrefix: string;
  /** '더 보기' 단추 글. 없으면 모두 펼쳐 둔다. */
  moreText?: string;
  initialCount?: number;
  children?: ReactNode;
};

/** 자주 묻는 질문 — 왼쪽 제목, 오른쪽 목록. 접힌 답도 서버 HTML 에 들어 있다. */
export default function TreatmentFaq({ title, eyebrow, items, idPrefix, moreText, initialCount = 3, children }: Props) {
  const t = useTranslations('treatments.common');
  const [open, setOpen] = useState<ReadonlySet<number>>(new Set());

  const toggle = (index: number) =>
    setOpen((prev) => {
      const next = new Set(prev);
      if (!next.delete(index)) next.add(index);
      return next;
    });

  return (
    <section className="section-gap-lg bg-white">
      <div className="container-custom grid gap-8 lg:grid-cols-[4fr_8fr] lg:gap-16">
        <SectionHeading title={title} eyebrow={eyebrow} size="h2" />
        <div>
          <ExpandableList
            items={[...items]}
            initialCount={moreText ? initialCount : items.length}
            expandText={moreText}
            collapseText={t('collapse')}
            className="border-t border-border"
            renderItem={(faq, index) => {
              const isOpen = open.has(index);
              return (
                <div id={`faq-${index}`} className="border-b border-border">
                  <h3>
                    <button
                      type="button"
                      onClick={() => toggle(index)}
                      aria-expanded={isOpen}
                      aria-controls={`${idPrefix}-faq-${index}-answer`}
                      className="flex w-full items-start justify-between gap-4 py-5 text-start text-base font-bold text-secondary transition-colors hover:text-primary-ink md:text-lg"
                    >
                      <span>{faq.q}</span>
                      <svg
                        className={`mt-1.5 h-4 w-4 shrink-0 text-primary-ink transition-transform duration-200 motion-reduce:transition-none ${isOpen ? 'rotate-180' : ''}`}
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                        aria-hidden="true"
                      >
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                      </svg>
                    </button>
                  </h3>
                  <CollapsibleContent open={isOpen} id={`${idPrefix}-faq-${index}-answer`}>
                    <p className="pb-6 pe-8 text-body leading-relaxed text-mono">{faq.a}</p>
                  </CollapsibleContent>
                </div>
              );
            }}
          />
          {children}
        </div>
      </div>
    </section>
  );
}
