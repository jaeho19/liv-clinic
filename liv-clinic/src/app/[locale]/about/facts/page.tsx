import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { setRequestLocale } from 'next-intl/server';
import { Link } from '@/i18n/routing';
import { generatePageMetadata } from '@/lib/seo';
import { CLINIC_FACTS_KO, type ClinicFactsSection } from '@/lib/clinicFactsKo';

// 한국어 전용 페이지. 다른 언어는 404 — notFound()만으로는 프리렌더 결과가 200으로 나간다(가이드 허브와 같은 방식).
const FACTS_LOCALES = ['ko'] as const;
export const dynamicParams = false;

export function generateStaticParams() {
  return FACTS_LOCALES.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  if (locale !== 'ko') return {};
  return generatePageMetadata({
    locale,
    title: '리브성형외과 기본 정보 | 주소·진료시간·의료진·가격 기준',
    description: CLINIC_FACTS_KO.description,
    path: '/about/facts',
    alternateLocales: FACTS_LOCALES,
  });
}

function SectionLinks({ links }: { links: NonNullable<ClinicFactsSection['links']> }) {
  return (
    <p className="mb-4 flex flex-wrap gap-x-5 gap-y-2 text-body">
      {links.map((l) => (
        <Link key={l.href} href={l.href} className="text-primary underline underline-offset-4 hover:text-secondary">
          {l.label}
        </Link>
      ))}
    </p>
  );
}

export default async function ClinicFactsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (locale !== 'ko') notFound();
  setRequestLocale(locale);
  const facts = CLINIC_FACTS_KO;

  return (
    <article className="pb-16">
      <header className="bg-gradient-to-b from-primary/10 to-background pt-28 pb-10 md:pt-32 md:pb-14">
        <div className="container-custom max-w-3xl">
          <h1 className="mb-4 text-h1 text-secondary md:text-display">{facts.title}</h1>
          <p className="text-body leading-relaxed text-mono md:text-h4">{facts.lead}</p>
        </div>
      </header>

      <div className="container-custom max-w-3xl">
        {facts.sections.map((section) => (
          <section key={section.id} aria-labelledby={`facts-${section.id}`}>
            <h2 id={`facts-${section.id}`} className="mt-12 mb-4 scroll-mt-28 text-h2 text-secondary">
              {section.heading}
            </h2>
            {section.rows && (
              <div className="my-6 overflow-x-auto rounded-xl border border-border bg-white">
                <table className="w-full text-small">
                  <tbody>
                    {section.rows.map(([label, value], i) => {
                      const href = section.rowHrefs?.[label];
                      return (
                        <tr key={label} className={i > 0 ? 'border-t border-border' : undefined}>
                          <th scope="row" className="w-28 bg-background px-4 py-3 text-left align-top font-medium text-secondary sm:w-40">
                            {href ? (
                              <Link href={href} className="underline underline-offset-4 hover:text-primary">
                                {label}
                              </Link>
                            ) : (
                              label
                            )}
                          </th>
                          <td className="px-4 py-3 align-top leading-relaxed text-mono">{value}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
            {section.table && (
              <div className="my-6 overflow-x-auto rounded-xl border border-border bg-white">
                <table className="w-full min-w-[560px] text-small">
                  <thead className="bg-background text-left text-secondary">
                    <tr>
                      {section.table.head.map((h) => (
                        <th key={h} scope="col" className="px-4 py-3 font-medium">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {section.table.body.map(([name, ...cells]) => {
                      const href = section.rowHrefs?.[name];
                      return (
                        <tr key={name} className="border-t border-border">
                          <th scope="row" className="px-4 py-3 text-left align-top font-medium text-secondary">
                            {href ? (
                              <Link href={href} className="underline underline-offset-4 hover:text-primary">
                                {name}
                              </Link>
                            ) : (
                              name
                            )}
                          </th>
                          {cells.map((cell, c) => (
                            <td key={c} className="px-4 py-3 align-top leading-relaxed text-mono">
                              {cell}
                            </td>
                          ))}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
            {section.paragraphs?.map((p) => (
              <p key={p} className="mb-4 text-body leading-relaxed text-mono">
                {p}
              </p>
            ))}
            {section.links && <SectionLinks links={section.links} />}
          </section>
        ))}

        <section aria-labelledby="facts-faq">
          <h2 id="facts-faq" className="mt-12 mb-4 scroll-mt-28 text-h2 text-secondary">
            자주 묻는 질문
          </h2>
          {facts.faqs.map((f) => (
            <div key={f.q}>
              <h3 className="mt-8 mb-3 text-h3 text-secondary">{f.q}</h3>
              <p className="mb-4 text-body leading-relaxed text-mono">{f.a}</p>
            </div>
          ))}
        </section>
      </div>
    </article>
  );
}
