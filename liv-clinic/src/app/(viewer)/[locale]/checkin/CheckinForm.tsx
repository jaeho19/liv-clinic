'use client';

import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import type { CheckinCopy } from '@/lib/crm/checkinCopy';
import { INTAKE_MESSENGERS, INTAKE_NOTE_CHOICES, type IntakeChoice, type IntakeMessenger } from '@/lib/crm/intakeChoices';

/**
 * 접수 양식 화면(리브 CRM 7번 묶음). 문구는 page.tsx 가 언어에 맞춰 넘긴다((viewer) 트리에는 NextIntlClientProvider 가 없다).
 * ?desk=1 이면 접수대 태블릿 모드: 다 쓰면 20초 뒤 빈 양식으로 돌아간다(다음 분이 이어서 쓴다).
 * 서버(/api/checkin)가 같은 규칙으로 다시 확인한다 — 여기의 확인은 바로 알려 주기 위한 것이다.
 */

type FieldError = keyof CheckinCopy['errors'];

interface Form {
  name: string;
  phone: string;
  email: string;
  messenger: IntakeMessenger | '';
  messengerId: string;
  year: string;
  month: string;
  day: string;
  gender: 'F' | 'M' | '';
  choice: IntakeChoice | '';
  note: string;
  adConsent: boolean | null;
  agreePrivacy: boolean;
  website: string;
}

const EMPTY: Form = {
  name: '', phone: '', email: '', messenger: '', messengerId: '', year: '', month: '', day: '', gender: '', choice: '', note: '', adConsent: null, agreePrivacy: false, website: '',
};
const DESK_RESET_SECONDS = 20;
const pad = (n: string) => n.padStart(2, '0');
const digits = (s: string) => s.replace(/\D/g, '');

function check(f: Form, ko: boolean): FieldError | null {
  if (!f.name.trim()) return 'name';
  const phone = f.phone.trim();
  if (phone && (!/^\+?[\d\s().-]{7,25}$/.test(phone) || digits(phone).length < 7)) return 'phone';
  if (ko && digits(phone).length < 9) return 'phone';
  if (f.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim())) return 'email';
  if (!phone && !f.email.trim() && !(f.messenger && f.messengerId.trim())) return 'contact';
  if (!f.year || !f.month || !f.day) return 'birth';
  const iso = `${f.year}-${pad(f.month)}-${pad(f.day)}`;
  const d = new Date(`${iso}T00:00:00Z`);
  if (Number.isNaN(d.getTime()) || !d.toISOString().startsWith(iso)) return 'birth';
  if (!f.gender) return 'gender';
  if (!f.choice) return 'inflow';
  if (!f.agreePrivacy) return 'privacy';
  return null;
}

export default function CheckinForm({ locale, copy, choices, languages }: {
  locale: string;
  copy: CheckinCopy;
  choices: IntakeChoice[];
  languages: { locale: string; name: string }[];
}) {
  const ko = locale === 'ko';
  const [f, setF] = useState<Form>(EMPTY);
  const [error, setError] = useState<FieldError | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [enabled, setEnabled] = useState(true);
  const [desk, setDesk] = useState(false);
  const [left, setLeft] = useState(DESK_RESET_SECONDS);
  const top = useRef<HTMLDivElement>(null);
  const set = <K extends keyof Form>(k: K, v: Form[K]) => {
    setF((x) => ({ ...x, [k]: v }));
    setError(null);
  };

  useEffect(() => {
    setDesk(new URLSearchParams(window.location.search).get('desk') === '1');
    fetch('/api/checkin', { cache: 'no-store' })
      .then((r) => r.json())
      .then((j: { enabled?: boolean }) => setEnabled(j.enabled !== false))
      .catch(() => setEnabled(true));
  }, []);

  const reset = () => {
    setF(EMPTY);
    setDone(false);
    setError(null);
    setLeft(DESK_RESET_SECONDS);
    top.current?.scrollIntoView();
  };
  useEffect(() => {
    if (!done || !desk) return;
    if (left <= 0) {
      reset();
      return;
    }
    const t = setTimeout(() => setLeft((n) => n - 1), 1000);
    return () => clearTimeout(t);
  }, [done, desk, left]);

  const years = useMemo(() => {
    const now = new Date().getFullYear();
    return Array.from({ length: now - 1919 }, (_, i) => String(now - i));
  }, []);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const bad = check(f, ko);
    if (bad) {
      setError(bad);
      return;
    }
    setBusy(true);
    try {
      const r = await fetch('/api/checkin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: f.name, phone: f.phone, email: f.email, messenger: f.messenger, messengerId: f.messengerId,
          birthDate: `${f.year}-${pad(f.month)}-${pad(f.day)}`, gender: f.gender, locale, choice: f.choice,
          note: INTAKE_NOTE_CHOICES.includes(f.choice as IntakeChoice) ? f.note : '', adConsent: f.adConsent, agreePrivacy: f.agreePrivacy, website: f.website,
        }),
      });
      const j = (await r.json().catch(() => ({}))) as { error?: string };
      if (r.status === 503) {
        setEnabled(false);
      } else if (!r.ok) {
        setError(j.error && j.error in copy.errors ? (j.error as FieldError) : 'network');
      } else {
        setDone(true);
        setLeft(DESK_RESET_SECONDS);
        top.current?.scrollIntoView();
      }
    } catch {
      setError('network');
    } finally {
      setBusy(false);
    }
  };

  const shell = (children: ReactNode) => (
    <main className="min-h-dvh px-4 py-6 sm:py-10" ref={top}>
      <div className="mx-auto w-full max-w-xl">
        <header className="mb-5 flex items-center justify-between gap-3">
          <p className="text-sm font-semibold tracking-wide text-secondary">{copy.brand}</p>
          <label className="flex items-center gap-2 text-sm">
            <span className="sr-only">{copy.languageLabel}</span>
            <select
              aria-label={copy.languageLabel}
              className="checkin-lang rounded-lg border border-border bg-white px-2 py-1.5 text-sm"
              value={locale}
              onChange={(e) => window.location.assign(`/${e.target.value}/checkin${desk ? '?desk=1' : ''}`)}
            >
              {languages.map((l) => <option key={l.locale} value={l.locale}>{l.name}</option>)}
            </select>
          </label>
        </header>
        {children}
      </div>
    </main>
  );

  if (!enabled) {
    return shell(
      <section className="checkin-unavailable rounded-2xl bg-white p-6 shadow-sm">
        <h1 className="mb-3 text-xl font-semibold text-secondary">{copy.unavailable.title}</h1>
        <p className="leading-relaxed">{copy.unavailable.body}</p>
      </section>,
    );
  }

  if (done) {
    return shell(
      <section className="checkin-done rounded-2xl bg-white p-6 text-center shadow-sm" aria-live="polite">
        <h1 className="mb-3 text-2xl font-semibold text-secondary">{copy.done.title}</h1>
        <p className="mb-6 leading-relaxed">{copy.done.body}</p>
        {desk && (
          <>
            <button type="button" onClick={reset} className="checkin-again min-h-12 w-full rounded-xl bg-secondary px-4 text-base font-semibold text-white">
              {copy.done.again}
            </button>
            <p className="mt-3 text-sm text-mono-light">{copy.done.reset.replace('{n}', String(left))}</p>
          </>
        )}
      </section>,
    );
  }

  const label = (text: string, required: boolean, htmlFor?: string) => (
    <label htmlFor={htmlFor} className="mb-1.5 block text-sm font-semibold text-secondary">
      {text} <span className="font-normal text-mono-light">· {required ? copy.required : copy.optional}</span>
    </label>
  );
  const field = 'min-h-12 rounded-xl border border-border bg-white px-3 text-base focus:border-secondary focus:outline-none';
  const input = `w-full ${field}`;
  const chip = (active: boolean) =>
    `min-h-12 rounded-xl border px-3 py-2 text-start text-[15px] leading-snug ${active ? 'border-secondary bg-secondary text-white' : 'border-border bg-white'}`;
  const err = (k: FieldError) => (error === k ? <p className="checkin-error mt-1.5 text-sm text-red-700" role="alert">{copy.errors[k]}</p> : null);

  return shell(
    <form onSubmit={submit} noValidate className="checkin-form rounded-2xl bg-white p-5 shadow-sm sm:p-7">
      <h1 className="mb-2 text-2xl font-semibold text-secondary">{copy.title}</h1>
      <p className="mb-6 leading-relaxed">{copy.intro}</p>

      <div className="mb-5">
        {label(copy.name.label, true, 'checkin-name')}
        <input id="checkin-name" className={input} autoComplete="name" maxLength={60} placeholder={copy.name.placeholder} value={f.name} onChange={(e) => set('name', e.target.value)} />
        {err('name')}
      </div>

      <div className="mb-5">
        {label(copy.phone.label, ko, 'checkin-phone')}
        <input id="checkin-phone" className={input} type="tel" inputMode="tel" autoComplete="tel" maxLength={25} placeholder={copy.phone.placeholder} value={f.phone} onChange={(e) => set('phone', e.target.value)} />
        <p className="mt-1 text-sm text-mono-light">{copy.phone.hint}</p>
        {err('phone')}
      </div>

      <div className="mb-5">
        {label(copy.email.label, false, 'checkin-email')}
        <input id="checkin-email" className={input} type="email" inputMode="email" autoComplete="email" maxLength={254} placeholder={copy.email.placeholder} value={f.email} onChange={(e) => set('email', e.target.value)} />
        {err('email')}
      </div>

      {!ko && (
        <div className="mb-5">
          {label(copy.messenger.label, false, 'checkin-messenger')}
          <div className="flex gap-2">
            <select id="checkin-messenger" className={`${field} w-36 shrink-0 sm:w-44`} value={f.messenger} onChange={(e) => set('messenger', e.target.value as Form['messenger'])}>
              <option value="">{copy.messenger.none}</option>
              {INTAKE_MESSENGERS.map((m) => <option key={m} value={m}>{copy.messenger.items[m]}</option>)}
            </select>
            <input className={`${field} min-w-0 flex-1`} aria-label={copy.messenger.idPlaceholder} maxLength={254} disabled={!f.messenger} placeholder={copy.messenger.idPlaceholder} value={f.messengerId} onChange={(e) => set('messengerId', e.target.value)} />
          </div>
          <p className="mt-1 text-sm text-mono-light">{copy.contactHint}</p>
          {err('contact')}
        </div>
      )}
      {ko && err('contact')}

      <fieldset className="mb-5">
        <legend className="mb-1.5 block text-sm font-semibold text-secondary">{copy.birth.label} <span className="font-normal text-mono-light">· {copy.required}</span></legend>
        <div className="grid grid-cols-[1.4fr_1fr_1fr] gap-2">
          <select className={`${input} checkin-year`} aria-label={copy.birth.year} value={f.year} onChange={(e) => set('year', e.target.value)}>
            <option value="">{copy.birth.year}</option>
            {years.map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
          <select className={`${input} checkin-month`} aria-label={copy.birth.month} value={f.month} onChange={(e) => set('month', e.target.value)}>
            <option value="">{copy.birth.month}</option>
            {Array.from({ length: 12 }, (_, i) => String(i + 1)).map((m) => <option key={m} value={m}>{m}</option>)}
          </select>
          <select className={`${input} checkin-day`} aria-label={copy.birth.day} value={f.day} onChange={(e) => set('day', e.target.value)}>
            <option value="">{copy.birth.day}</option>
            {Array.from({ length: 31 }, (_, i) => String(i + 1)).map((d) => <option key={d} value={d}>{d}</option>)}
          </select>
        </div>
        {err('birth')}
      </fieldset>

      <fieldset className="mb-6">
        <legend className="mb-1.5 block text-sm font-semibold text-secondary">{copy.gender.label} <span className="font-normal text-mono-light">· {copy.required}</span></legend>
        <div className="grid grid-cols-2 gap-2">
          {(['F', 'M'] as const).map((g) => (
            <button key={g} type="button" aria-pressed={f.gender === g} className={`${chip(f.gender === g)} checkin-gender-${g} text-center`} onClick={() => set('gender', g)}>
              {g === 'F' ? copy.gender.female : copy.gender.male}
            </button>
          ))}
        </div>
        {err('gender')}
      </fieldset>

      <fieldset className="mb-6">
        <legend className="mb-1 block text-base font-semibold text-secondary">{copy.inflow.question} <span className="text-sm font-normal text-mono-light">· {copy.required}</span></legend>
        <p className="mb-2.5 text-sm text-mono-light">{copy.inflow.hint}</p>
        <div className="grid grid-cols-2 gap-2">
          {choices.map((c) => (
            <button key={c} type="button" data-choice={c} aria-pressed={f.choice === c} className={`${chip(f.choice === c)} checkin-choice`} onClick={() => set('choice', c)}>
              {copy.inflow.choices[c] ?? c}
            </button>
          ))}
        </div>
        {f.choice && INTAKE_NOTE_CHOICES.includes(f.choice) && (
          <input
            className={`${input} checkin-note mt-2.5`}
            maxLength={60}
            aria-label={copy.inflow.notes[f.choice as 'referral' | 'agency' | 'etc']}
            placeholder={copy.inflow.notes[f.choice as 'referral' | 'agency' | 'etc']}
            value={f.note}
            onChange={(e) => set('note', e.target.value)}
          />
        )}
        {err('inflow')}
      </fieldset>

      <fieldset className="mb-6 rounded-xl bg-background p-4">
        <legend className="sr-only">{copy.ad.question}</legend>
        <p className="mb-1 text-sm font-semibold text-secondary">{copy.ad.question} <span className="font-normal text-mono-light">· {copy.optional}</span></p>
        <p className="mb-3 text-sm leading-relaxed">{copy.ad.body}</p>
        <div className="grid grid-cols-2 gap-2">
          {([true, false] as const).map((v) => (
            <button key={String(v)} type="button" aria-pressed={f.adConsent === v} className={`${chip(f.adConsent === v)} checkin-ad-${v ? 'yes' : 'no'} text-center`} onClick={() => set('adConsent', f.adConsent === v ? null : v)}>
              {v ? copy.ad.yes : copy.ad.no}
            </button>
          ))}
        </div>
      </fieldset>

      <div className="mb-6">
        <label className="flex items-start gap-3">
          <input type="checkbox" className="checkin-privacy mt-1 h-5 w-5 shrink-0 accent-[#6d4e42]" checked={f.agreePrivacy} onChange={(e) => set('agreePrivacy', e.target.checked)} />
          <span className="text-[15px] font-semibold text-secondary">{copy.privacy.label} <span className="font-normal text-mono-light">· {copy.required}</span></span>
        </label>
        <p className="mt-2 text-sm leading-relaxed text-mono-light">{copy.privacy.body}</p>
        {err('privacy')}
      </div>

      {/* 사람이 보지 않는 칸(자동 입력 프로그램 거르기). 화면 밖으로 밀면 아랍어(오른쪽에서 왼쪽) 화면이 가로로 넓어져 sr-only 로 숨긴다 */}
      <div aria-hidden="true" className="sr-only">
        <label>
          website
          <input tabIndex={-1} autoComplete="off" value={f.website} onChange={(e) => set('website', e.target.value)} />
        </label>
      </div>

      {(error === 'network' || error === 'unavailable') && <p className="checkin-error mb-3 text-sm text-red-700" role="alert">{copy.errors[error]}</p>}
      <button type="submit" disabled={busy} className="checkin-submit min-h-14 w-full rounded-xl bg-secondary px-4 text-lg font-semibold text-white disabled:opacity-60">
        {busy ? copy.submitting : copy.submit}
      </button>
    </form>,
  );
}
