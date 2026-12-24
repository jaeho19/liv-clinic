'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase-browser';
import EventPriceRows, {
  draftProblems,
  draftsFromInputs,
  draftsToPayload,
  newPriceRowDraft,
  type PosterNotice,
  type PriceRowDraft,
} from './EventPriceRows';
import { canAutoSavePosterRows, posterImageUrls, readPostersForEvent, shouldAutoReadPosters } from '@/lib/events/posterClient';
import { refreshPublicEventPages } from '@/lib/events/refreshPublicEventPages';
import ImageUploader from './ImageUploader';
import { finalizeTempImages } from '@/lib/finalizeTempImages';
import { EVENT_CATEGORY_LABELS, RELATED_TREATMENT_OPTIONS } from '@/types/admin';
import type { EventCategory, EventRow } from '@/types/admin';
import type { MonthlyPromotionDraft } from '@/lib/monthlyPromotionTemplate';

interface EventFormProps {
  event?: EventRow;
  /** 신규 등록 시 미리 채울 값 (매달 프로모션 템플릿 등) — 수정 모드에서는 무시된다. */
  defaults?: Partial<MonthlyPromotionDraft>;
}

const GALLERY_FIELDS = [
  { key: 'gallery_images', label: '갤러리 이미지 (한국어·기본)' },
  { key: 'gallery_images_en', label: '갤러리 이미지 (English)' },
  { key: 'gallery_images_ja', label: '갤러리 이미지 (日本語)' },
  { key: 'gallery_images_zh', label: '갤러리 이미지 (中文)' },
] as const;

type GalleryFieldKey = (typeof GALLERY_FIELDS)[number]['key'];

/** 새 이벤트를 등록하며 포스터에서 읽은 결과를 수정 화면으로 넘기는 자리 */
const posterNoticeKey = (eventId: string): string => `liv-event-poster-notice:${eventId}`;

export default function EventForm({ event, defaults }: EventFormProps) {
  const router = useRouter();
  const supabase = createClient();
  const isEdit = !!event;

  const [form, setForm] = useState({
    slug: event?.slug ?? defaults?.slug ?? '',
    title_ko: event?.title_ko ?? defaults?.title_ko ?? '',
    title_en: event?.title_en ?? defaults?.title_en ?? '',
    title_ja: event?.title_ja ?? defaults?.title_ja ?? '',
    title_zh: event?.title_zh ?? defaults?.title_zh ?? '',
    description_ko: event?.description_ko ?? defaults?.description_ko ?? '',
    description_en: event?.description_en ?? defaults?.description_en ?? '',
    description_ja: event?.description_ja ?? defaults?.description_ja ?? '',
    description_zh: event?.description_zh ?? defaults?.description_zh ?? '',
    poster_image: event?.poster_image ?? null,
    poster_image_en: event?.poster_image_en ?? null,
    poster_image_ja: event?.poster_image_ja ?? null,
    poster_image_zh: event?.poster_image_zh ?? null,
    thumbnail_image: event?.thumbnail_image ?? null,
    gallery_images: event?.gallery_images ?? [],
    gallery_images_en: event?.gallery_images_en ?? [],
    gallery_images_ja: event?.gallery_images_ja ?? [],
    gallery_images_zh: event?.gallery_images_zh ?? [],
    start_date: event?.start_date ?? defaults?.start_date ?? '',
    end_date: event?.end_date ?? defaults?.end_date ?? '',
    category: event?.category ?? defaults?.category ?? 'all',
    featured: event?.featured ?? defaults?.featured ?? false,
    related_treatments: event?.related_treatments ?? defaults?.related_treatments ?? [],
    is_published: event?.is_published ?? false,
    auto_popup: event?.auto_popup ?? true, // 새 이벤트는 기본 체크, 기존 이벤트는 저장된 값
    sort_order: event?.sort_order ?? defaults?.sort_order ?? 0,
  });

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  // AI 상담 안내용 가격 (스펙 2026-12-18 §5.3) — 이벤트와 따로 저장된다(event_price_rows). 수정 화면에서는 저장해 둔 줄을 읽어 온다.
  const [priceRows, setPriceRows] = useState<PriceRowDraft[]>([]);
  const [priceRowsLoading, setPriceRowsLoading] = useState(isEdit);
  /** 저장해 둔 줄을 읽지 못했다 — 그 상태로 저장하면 있던 줄이 지워지므로 가격 줄은 건드리지 않는다 */
  const [priceRowsUnavailable, setPriceRowsUnavailable] = useState(false);
  // 포스터에서 가격 읽기 (스펙 2026-12-18 §11) — 그림을 올리고 저장하면 가격 줄이 비어 있을 때 자동으로 읽어 채운다
  const [initialPosterUrls, setInitialPosterUrls] = useState(() => posterImageUrls(event ?? {}));
  const [posterNotice, setPosterNotice] = useState<PosterNotice | null>(null);
  const [readingPosters, setReadingPosters] = useState(false);
  const [savingNote, setSavingNote] = useState('');
  const eventId = event?.id;
  // 새 이벤트를 등록하며 읽은 결과는 수정 화면으로 넘어온 뒤에 보여 준다
  useEffect(() => {
    if (!eventId) return;
    try {
      const raw = window.sessionStorage.getItem(posterNoticeKey(eventId));
      if (!raw) return;
      window.sessionStorage.removeItem(posterNoticeKey(eventId));
      const notice = JSON.parse(raw) as PosterNotice;
      setPosterNotice(notice);
      // 저장하지 못한 줄(부가세 포함 표기 · 저장 실패)은 표에 다시 올려 둔다 — 직원이 고쳐서 저장한다
      if (!notice.saved && notice.summary.rows.length > 0) setPriceRows(draftsFromInputs(notice.summary.rows));
    } catch {
      // 저장소를 쓸 수 없으면 알림 없이 표만 보인다
    }
  }, [eventId]);
  useEffect(() => {
    if (!eventId) return;
    let alive = true;
    fetch(`/api/admin/events/${eventId}/price-rows`)
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(String(res.status)))))
      .then((json: { rows?: Array<{ labelKo: string; amount: number; unit: string; benefitStack: string; includes: string[]; noteKo: string | null }> }) => {
        if (!alive) return;
        const fetched = (json.rows ?? []).map((r) =>
            newPriceRowDraft({
              labelKo: r.labelKo,
              amountText: String(r.amount),
              unit: r.unit === 'starting' ? 'starting' : 'fixed',
              benefitStack: r.benefitStack === 'no' || r.benefitStack === 'ask' ? r.benefitStack : 'yes',
              includes: r.includes ?? [],
              noteKo: r.noteKo ?? '',
            })
        );
        // 저장된 줄이 없을 때는 표에 올려 둔 줄(포스터에서 읽었지만 아직 저장하지 않은 줄)을 그대로 둔다
        setPriceRows((prev) => (fetched.length > 0 || prev.length === 0 ? fetched : prev));
      })
      .catch(() => {
        if (alive) setPriceRowsUnavailable(true);
      })
      .finally(() => {
        if (alive) setPriceRowsLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [eventId]);

  /** 가격 줄 저장. 문제가 있으면 직원에게 보일 글자를, 없으면 null 을 돌려준다 */
  const savePriceRows = async (id: string, drafts: PriceRowDraft[] = priceRows): Promise<string | null> => {
    // 저장해 둔 줄을 아직 읽는 중이거나 읽지 못했으면 가격 줄은 건드리지 않는다 — 빈 표로 덮어쓰면 있던 줄이 지워진다
    if (priceRowsUnavailable || priceRowsLoading) return null;
    try {
      const res = await fetch(`/api/admin/events/${id}/price-rows`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rows: draftsToPayload(drafts) }),
      });
      const json = (await res.json().catch(() => null)) as { errors?: string[]; untranslated?: number } | null;
      if (!res.ok) return json?.errors?.length ? `AI 안내용 가격을 저장하지 못했습니다: ${json.errors.join(' / ')}` : 'AI 안내용 가격을 저장하지 못했습니다. 잠시 뒤 다시 저장해 주세요.';
      if (json?.untranslated) {
        window.alert(
          `이벤트와 가격은 저장했습니다. 다만 ${json.untranslated}줄은 외국어 이름을 아직 만들지 못했습니다(그 줄은 한국어 이름으로 안내됩니다). 잠시 뒤 이 이벤트를 다시 저장하면 다시 시도합니다.`
        );
      }
      return null;
    } catch {
      return 'AI 안내용 가격을 저장하지 못했습니다. 잠시 뒤 다시 저장해 주세요.';
    }
  };

  const updateField = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  /**
   * 포스터를 읽어 가격 줄을 채우고 저장한다 — 이벤트를 저장한 직후에 부른다. 읽은 결과의 알림을 돌려준다.
   * 부가세 포함이라고 적힌 포스터와 대상이 정해진 이벤트(수험생 등)는 저장하지 않는다 — 직원이 보고 저장한다(canAutoSavePosterRows).
   */
  const autoReadPosters = async (id: string, urls: string[]): Promise<{ notice: PosterNotice; drafts: PriceRowDraft[]; error: string | null }> => {
    setSavingNote('포스터에서 가격을 읽는 중입니다… (그림 한 장에 10초쯤)');
    const summary = await readPostersForEvent(id, urls);
    const drafts = draftsFromInputs(summary.rows);
    if (!canAutoSavePosterRows(summary)) return { notice: { summary, saved: false }, drafts, error: null };
    setSavingNote('읽은 가격을 저장하는 중입니다… (외국어 이름을 만드는 데 30초쯤)');
    const error = await savePriceRows(id, drafts);
    return { notice: { summary, saved: error === null }, drafts, error };
  };

  /** 「포스터에서 가격 읽어 오기」 — 표에 불러오기만 한다. 저장은 직원이 [수정하기]로 한다 */
  const handleReadPosters = async () => {
    if (!eventId || readingPosters) return;
    const urls = posterImageUrls(form);
    if (urls.length === 0) {
      setError('읽을 포스터 그림이 없습니다. 포스터 이미지나 갤러리 이미지(한국어)를 먼저 올려 주세요.');
      return;
    }
    if (priceRows.length > 0 && !window.confirm('지금 표에 있는 줄을 포스터에서 읽은 줄로 바꿉니다. 계속할까요?')) return;
    setReadingPosters(true);
    setError('');
    try {
      const summary = await readPostersForEvent(eventId, urls);
      if (summary.rows.length > 0) setPriceRows(draftsFromInputs(summary.rows));
      setPosterNotice({ summary, saved: false });
    } finally {
      setReadingPosters(false);
    }
  };

  const generateSlug = (title: string) => {
    return title
      .toLowerCase()
      .replace(/[^a-z0-9가-힣\s-]/g, '')
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-')
      .slice(0, 60);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!form.slug || !form.title_ko || !form.start_date || !form.end_date) {
      setError('슬러그, 제목(한국어), 시작일, 종료일은 필수입니다.');
      return;
    }
    const rowProblems = draftProblems(priceRows);
    if (rowProblems.length > 0) {
      setError(rowProblems.join(' '));
      return;
    }

    setSaving(true);
    setSavingNote('');

    // 슬러그 입력 전에 올린 이미지는 temp/ 에 있다. 저장이 확정된 지금 정식 폴더로 옮긴다.
    const payload = await finalizeTempImages(form, { bucket: 'events', folder: form.slug });
    // 그림이 새로 올라왔고 가격 줄이 비어 있으면, 이벤트를 저장한 뒤 포스터에서 가격을 읽어 채운다
    const posterUrls = posterImageUrls(payload);
    const autoRead =
      !priceRowsUnavailable && !priceRowsLoading && shouldAutoReadPosters({ isNew: !isEdit, rowCount: priceRows.length, urls: posterUrls, initialUrls: initialPosterUrls });

    if (isEdit) {
      const { error: updateError } = await supabase
        .from('events')
        .update({ ...payload, updated_at: new Date().toISOString() })
        .eq('id', event.id);

      if (updateError) {
        setError(updateError.message);
        setSaving(false);
        return;
      }
      await refreshPublicEventPages();
      if (autoRead) {
        // 수정 화면에 그대로 머문다 — 읽은 표를 바로 확인할 수 있게
        const read = await autoReadPosters(event.id, posterUrls);
        setPriceRows(read.drafts);
        setPosterNotice(read.notice);
        setForm((prev) => ({ ...prev, ...payload }));
        setInitialPosterUrls(posterUrls);
        if (read.error) setError(`이벤트는 저장했습니다. ${read.error}`);
        setSaving(false);
        setSavingNote('');
        router.refresh();
        return;
      }
      const rowsError = await savePriceRows(event.id);
      if (rowsError) {
        setError(`이벤트는 저장했습니다. ${rowsError}`);
        setSaving(false);
        return;
      }
    } else {
      const { data: created, error: insertError } = await supabase.from('events').insert(payload).select('id').single();

      if (insertError || !created) {
        setError(insertError?.message ?? '이벤트를 저장하지 못했습니다.');
        setSaving(false);
        return;
      }
      await refreshPublicEventPages();
      if (autoRead) {
        // 읽은 결과는 수정 화면에서 보여 준다(같은 화면에서 다시 저장하면 이벤트가 하나 더 생긴다)
        const read = await autoReadPosters(created.id, posterUrls);
        try {
          window.sessionStorage.setItem(posterNoticeKey(created.id), JSON.stringify(read.notice));
        } catch {
          // 저장소를 쓸 수 없으면 알림 없이 수정 화면으로 간다
        }
        if (read.error) window.alert(`이벤트는 등록했습니다. ${read.error}`);
        router.push(`/admin/events/${created.id}/edit`);
        router.refresh();
        return;
      }
      if (priceRows.length > 0) {
        const rowsError = await savePriceRows(created.id);
        if (rowsError) {
          // 이벤트는 이미 만들어졌다 — 같은 화면에서 다시 저장하면 이벤트가 하나 더 생기므로 수정 화면으로 보낸다
          window.alert(`이벤트는 등록했습니다. ${rowsError}\n수정 화면에서 가격을 다시 넣어 주세요.`);
          router.push(`/admin/events/${created.id}/edit`);
          router.refresh();
          return;
        }
      }
    }

    router.push('/admin/events');
    router.refresh();
  };

  // 여러 장을 동시에 올리므로 함수형 setState — 업로드가 끝나기 전 값을 읽으면 마지막 장만 남는다.
  const appendGalleryImages = (key: GalleryFieldKey, urls: string[]) => {
    setForm((prev) => ({ ...prev, [key]: [...prev[key], ...urls] }));
  };

  const removeGalleryImage = (key: GalleryFieldKey, index: number) => {
    updateField(key, form[key].filter((_, i) => i !== index));
  };

  const toggleTreatment = (value: string) => {
    const current = form.related_treatments;
    if (current.includes(value)) {
      updateField('related_treatments', current.filter((t) => t !== value));
    } else {
      updateField('related_treatments', [...current, value]);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6 max-w-3xl">
      {/* Slug */}
      <div>
        <label className="block text-sm font-medium text-[#575756] mb-1.5">
          슬러그 (URL) <span className="text-red-400">*</span>
        </label>
        <div className="flex gap-2">
          <input
            type="text"
            value={form.slug}
            onChange={(e) => updateField('slug', e.target.value)}
            className="flex-1 px-3 py-2 border border-[#e5e5e5] rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#b4988d]"
            placeholder="event-url-slug"
          />
          <button
            type="button"
            onClick={() => updateField('slug', generateSlug(form.title_ko))}
            className="px-3 py-2 text-sm border border-[#e5e5e5] rounded-lg hover:bg-[#f6f6f6] cursor-pointer whitespace-nowrap"
          >
            자동생성
          </button>
        </div>
      </div>

      {/* Titles */}
      <fieldset className="border border-[#e5e5e5] rounded-lg p-4">
        <legend className="text-sm font-medium text-[#575756] px-2">제목</legend>
        <div className="grid gap-3">
          <div>
            <label className="block text-xs text-[#8a8a8a] mb-1">한국어 <span className="text-red-400">*</span></label>
            <input
              type="text"
              value={form.title_ko}
              onChange={(e) => updateField('title_ko', e.target.value)}
              className="w-full px-3 py-2 border border-[#e5e5e5] rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#b4988d]"
              required
            />
          </div>
          <div>
            <label className="block text-xs text-[#8a8a8a] mb-1">English</label>
            <input
              type="text"
              value={form.title_en}
              onChange={(e) => updateField('title_en', e.target.value)}
              className="w-full px-3 py-2 border border-[#e5e5e5] rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#b4988d]"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-[#8a8a8a] mb-1">日本語</label>
              <input
                type="text"
                value={form.title_ja}
                onChange={(e) => updateField('title_ja', e.target.value)}
                className="w-full px-3 py-2 border border-[#e5e5e5] rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#b4988d]"
              />
            </div>
            <div>
              <label className="block text-xs text-[#8a8a8a] mb-1">中文</label>
              <input
                type="text"
                value={form.title_zh}
                onChange={(e) => updateField('title_zh', e.target.value)}
                className="w-full px-3 py-2 border border-[#e5e5e5] rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#b4988d]"
              />
            </div>
          </div>
        </div>
      </fieldset>

      {/* Descriptions */}
      <fieldset className="border border-[#e5e5e5] rounded-lg p-4">
        <legend className="text-sm font-medium text-[#575756] px-2">설명</legend>
        <div className="grid gap-3">
          <div>
            <label className="block text-xs text-[#8a8a8a] mb-1">한국어 <span className="text-red-400">*</span></label>
            <textarea
              value={form.description_ko}
              onChange={(e) => updateField('description_ko', e.target.value)}
              rows={3}
              className="w-full px-3 py-2 border border-[#e5e5e5] rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#b4988d] resize-y"
              required
            />
          </div>
          <div>
            <label className="block text-xs text-[#8a8a8a] mb-1">English</label>
            <textarea
              value={form.description_en}
              onChange={(e) => updateField('description_en', e.target.value)}
              rows={2}
              className="w-full px-3 py-2 border border-[#e5e5e5] rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#b4988d] resize-y"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-[#8a8a8a] mb-1">日本語</label>
              <textarea
                value={form.description_ja}
                onChange={(e) => updateField('description_ja', e.target.value)}
                rows={2}
                className="w-full px-3 py-2 border border-[#e5e5e5] rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#b4988d] resize-y"
              />
            </div>
            <div>
              <label className="block text-xs text-[#8a8a8a] mb-1">中文</label>
              <textarea
                value={form.description_zh}
                onChange={(e) => updateField('description_zh', e.target.value)}
                rows={2}
                className="w-full px-3 py-2 border border-[#e5e5e5] rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#b4988d] resize-y"
              />
            </div>
          </div>
        </div>
      </fieldset>

      {/* Images */}
      <fieldset className="border border-[#e5e5e5] rounded-lg p-4">
        <legend className="text-sm font-medium text-[#575756] px-2">이미지</legend>
        <p className="text-xs text-[#b4b4b4] mb-4">
          외국어 이미지를 등록하지 않으면 해당 언어 페이지에는 한국어 이미지가 표시됩니다.
          <br />
          포스터는 언어별로 대표 1장만 등록됩니다. 여러 장을 한 번에 올리려면 아래 <span className="font-medium">갤러리 이미지</span>를 이용하세요.
        </p>
        <div className="grid gap-4">
          <ImageUploader
            bucket="events"
            folder={form.slug || 'temp'}
            preset="poster"
            value={form.poster_image}
            onChange={(url) => updateField('poster_image', url)}
            label="포스터 이미지 (한국어·기본)"
            maxSizeMb={10}
          />
          <ImageUploader
            bucket="events"
            folder={form.slug || 'temp'}
            preset="poster"
            value={form.poster_image_en}
            onChange={(url) => updateField('poster_image_en', url)}
            label="포스터 이미지 (English)"
            maxSizeMb={10}
          />
          <ImageUploader
            bucket="events"
            folder={form.slug || 'temp'}
            preset="poster"
            value={form.poster_image_ja}
            onChange={(url) => updateField('poster_image_ja', url)}
            label="포스터 이미지 (日本語)"
            maxSizeMb={10}
          />
          <ImageUploader
            bucket="events"
            folder={form.slug || 'temp'}
            preset="poster"
            value={form.poster_image_zh}
            onChange={(url) => updateField('poster_image_zh', url)}
            label="포스터 이미지 (中文)"
            maxSizeMb={10}
          />
          <ImageUploader
            bucket="events"
            folder={form.slug || 'temp'}
            preset="thumbnail"
            value={form.thumbnail_image}
            onChange={(url) => updateField('thumbnail_image', url)}
            label="썸네일 이미지"
            maxSizeMb={10}
          />
          {GALLERY_FIELDS.map((field) => (
            <div key={field.key}>
              <label className="block text-sm font-medium text-[#575756] mb-1.5">{field.label}</label>
              <div className="flex flex-wrap gap-2 mb-2">
                {form[field.key].map((img, i) => (
                  <div key={i} className="relative">
                    <img src={img} alt="" className="w-20 h-20 rounded-lg object-cover border border-[#e5e5e5]" />
                    <button
                      type="button"
                      onClick={() => removeGalleryImage(field.key, i)}
                      className="absolute -top-1 -right-1 w-5 h-5 bg-red-500 text-white rounded-full text-xs flex items-center justify-center cursor-pointer"
                    >
                      ✕
                    </button>
                  </div>
                ))}
              </div>
              <ImageUploader
                bucket="events"
                folder={form.slug || 'temp'}
                multiple
                maxSizeMb={10}
                onUploadMany={(urls) => appendGalleryImages(field.key, urls)}
              />
            </div>
          ))}
        </div>
      </fieldset>

      {/* Dates & Category */}
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-[#575756] mb-1.5">
            시작일 <span className="text-red-400">*</span>
          </label>
          <input
            type="date"
            value={form.start_date}
            onChange={(e) => updateField('start_date', e.target.value)}
            className="w-full px-3 py-2 border border-[#e5e5e5] rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#b4988d]"
            required
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-[#575756] mb-1.5">
            종료일 <span className="text-red-400">*</span>
          </label>
          <input
            type="date"
            value={form.end_date}
            onChange={(e) => updateField('end_date', e.target.value)}
            className="w-full px-3 py-2 border border-[#e5e5e5] rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#b4988d]"
            required
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-[#575756] mb-1.5">카테고리</label>
          <select
            value={form.category}
            onChange={(e) => updateField('category', e.target.value)}
            className="w-full px-3 py-2 border border-[#e5e5e5] rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#b4988d]"
          >
            {Object.entries(EVENT_CATEGORY_LABELS).map(([key, label]) => (
              <option key={key} value={key}>{label}</option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-sm font-medium text-[#575756] mb-1.5">정렬 순서</label>
          <input
            type="number"
            value={form.sort_order}
            onChange={(e) => updateField('sort_order', parseInt(e.target.value) || 0)}
            className="w-full px-3 py-2 border border-[#e5e5e5] rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-[#b4988d]"
          />
          <p className="mt-1 text-xs text-[#b4b4b4]">
            숫자가 작을수록 앞에 보입니다. 끝난 이벤트는 숫자와 상관없이 맨 뒤로 갑니다.
          </p>
        </div>
      </div>

      {/* Related Treatments */}
      <div>
        <label className="block text-sm font-medium text-[#575756] mb-2">관련 시술</label>
        <div className="flex flex-wrap gap-2">
          {RELATED_TREATMENT_OPTIONS.map((opt) => (
            <label key={opt.value} className="flex items-center gap-1.5 text-sm cursor-pointer">
              <input
                type="checkbox"
                checked={form.related_treatments.includes(opt.value)}
                onChange={() => toggleTreatment(opt.value)}
                className="rounded border-[#e5e5e5]"
              />
              {opt.label}
            </label>
          ))}
        </div>
      </div>

      {/* AI 상담 안내용 가격 */}
      {priceRowsUnavailable ? (
        <p className="text-xs text-amber-700 bg-amber-50 rounded-lg px-4 py-2">
          AI 상담 안내용 가격을 불러오지 못했습니다. 이 화면에서는 가격을 바꾸지 않고 이벤트만 저장합니다. 새로 고친 뒤 다시 열어 주세요.
        </p>
      ) : (
        <EventPriceRows
          rows={priceRows}
          onChange={setPriceRows}
          loading={priceRowsLoading}
          onReadPosters={isEdit ? () => void handleReadPosters() : undefined}
          reading={readingPosters}
          notice={posterNotice}
        />
      )}

      {/* Toggles */}
      <div className="flex gap-6">
        <label className="flex items-center gap-2 text-sm cursor-pointer">
          <input
            type="checkbox"
            checked={form.featured}
            onChange={(e) => updateField('featured', e.target.checked)}
            className="rounded border-[#e5e5e5]"
          />
          추천 이벤트
        </label>
        <label className="flex items-center gap-2 text-sm cursor-pointer">
          <input
            type="checkbox"
            checked={form.is_published}
            onChange={(e) => updateField('is_published', e.target.checked)}
            className="rounded border-[#e5e5e5]"
          />
          발행 (체크하면 사이트에 공개)
        </label>
        <label className="flex items-center gap-2 text-sm cursor-pointer">
          <input
            type="checkbox"
            checked={form.auto_popup}
            onChange={(e) => updateField('auto_popup', e.target.checked)}
            className="rounded border-[#e5e5e5]"
          />
          팝업도 함께 띄우기
        </label>
      </div>
      <p className="text-xs text-[#b4b4b4]">
        팝업도 함께 띄우기: 발행하면 포스터 4장·이벤트 기간·이벤트 주소로 첫 화면 팝업이 자동으로 만들어집니다.
        발행 전에는 팝업이 꺼진 채 준비만 되고, 체크를 풀면 팝업이 꺼집니다. 창 폭이나 순서는 팝업 관리에서 바꿀 수 있습니다.
      </p>

      {error && <p className="text-sm text-red-500 bg-red-50 px-4 py-2 rounded-lg">{error}</p>}

      <div className="flex gap-3">
        <button
          type="submit"
          disabled={saving}
          className="px-6 py-2.5 bg-[#b4988d] text-white rounded-lg hover:bg-[#a08474] disabled:bg-[#d4c4bb] text-sm font-medium transition-colors cursor-pointer"
        >
          {saving ? savingNote || '저장 중...' : isEdit ? '수정하기' : '등록하기'}
        </button>
        <button
          type="button"
          onClick={() => router.back()}
          className="px-6 py-2.5 border border-[#e5e5e5] rounded-lg hover:bg-[#f6f6f6] text-sm transition-colors cursor-pointer"
        >
          취소
        </button>
      </div>
    </form>
  );
}
