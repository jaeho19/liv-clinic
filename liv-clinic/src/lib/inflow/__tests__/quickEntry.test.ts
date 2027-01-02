import { describe, expect, test } from 'vitest';
import {
  applyAgencyAutoFill,
  buildQuickLead,
  deriveOrigin,
  derivePathFields,
  looksLikePhone,
  needsPathAsk,
  PATH_REQUIRED_MESSAGE,
  type QuickEntryInput,
} from '../quickEntry';
import { SEEN_PLACES, getSeenPlace, seenKeyFromUtmSource } from '../seenPlaces';
import { CHANNEL_CATEGORIES } from '../taxonomy';

const base: QuickEntryInput = {
  contactDate: '2027-01-02',
  channel: 'kakao',
  ident: '',
  agency: null,
  seen: [],
  orderKnown: true,
  status: null,
  originOverride: null,
  tags: [],
  manager: null,
};

describe('본 곳 선택지', () => {
  test('key 가 겹치지 않고 대분류는 모두 있는 값이다', () => {
    const keys = SEEN_PLACES.map((p) => p.key);
    expect(new Set(keys).size).toBe(keys.length);
    for (const p of SEEN_PLACES) expect(CHANNEL_CATEGORIES).toContain(p.category);
  });

  test('에이전시는 선택지에 없다 (에이전시 칸이 따로 있다)', () => {
    expect(SEEN_PLACES.some((p) => p.category === 'foreign_agency')).toBe(false);
  });
});

describe('derivePathFields', () => {
  test('에이전시가 적히면 해외 대행사로 채우고 본 곳은 묻지 않는다', () => {
    expect(derivePathFields({ agency: ' 바이올렛 ', seen: ['instagram'], orderKnown: true, status: null })).toEqual({
      channel_category: 'foreign_agency',
      channel_detail: '바이올렛',
      touch_path: [],
      touch_order_known: true,
      path_status: 'known',
    });
  });

  test('누른 순서가 남고 맨 처음 누른 곳이 처음 본 곳이 된다', () => {
    expect(derivePathFields({ agency: null, seen: ['instagram', 'homepage'], orderKnown: true, status: null })).toEqual({
      channel_category: 'instagram',
      channel_detail: null,
      touch_path: ['instagram', 'homepage'],
      touch_order_known: true,
      path_status: 'known',
    });
  });

  test('세부 채널이 있는 곳은 세부 채널도 채운다', () => {
    const f = derivePathFields({ agency: null, seen: ['gangnamunni'], orderKnown: true, status: null });
    expect(f).toMatchObject({ channel_category: 'app', channel_detail: '강남언니' });
  });

  test('순서 모름이면 처음 본 곳을 비우고 본 곳만 남긴다', () => {
    expect(derivePathFields({ agency: null, seen: ['instagram', 'homepage'], orderKnown: false, status: null })).toEqual({
      channel_category: null,
      channel_detail: null,
      touch_path: ['instagram', 'homepage'],
      touch_order_known: false,
      path_status: 'known',
    });
  });

  test('하나만 골랐으면 순서 모름을 눌렀어도 그곳이 처음 본 곳이다', () => {
    const f = derivePathFields({ agency: null, seen: ['referral'], orderKnown: false, status: null });
    expect(f).toMatchObject({ channel_category: 'referral', touch_order_known: true });
  });

  test('모르는 key 와 두 번 들어온 key 는 버린다', () => {
    const f = derivePathFields({ agency: null, seen: ['nope', 'youtube', 'youtube'], orderKnown: true, status: null });
    expect(f?.touch_path).toEqual(['youtube']);
  });

  test('아직 못 물어봄과 손님이 모름은 경로를 비운 채 사유만 남긴다', () => {
    expect(derivePathFields({ agency: null, seen: [], orderKnown: true, status: 'not_asked' })).toMatchObject({
      channel_category: null,
      touch_path: [],
      path_status: 'not_asked',
    });
    expect(derivePathFields({ agency: null, seen: [], orderKnown: true, status: 'unknown' })?.path_status).toBe('unknown');
  });

  test('아무것도 고르지 않으면 저장할 값이 없다', () => {
    expect(derivePathFields({ agency: '  ', seen: [], orderKnown: true, status: null })).toBeNull();
  });
});

describe('deriveOrigin', () => {
  test('에이전시와 위챗과 왓츠앱은 해외로 확정한다', () => {
    expect(deriveOrigin('kakao', '바이올렛')).toEqual({ origin: 'foreign', certain: true });
    expect(deriveOrigin('wechat', null)).toEqual({ origin: 'foreign', certain: true });
    expect(deriveOrigin('whatsapp', null)).toEqual({ origin: 'foreign', certain: true });
  });

  test('카카오톡과 전화는 국내로 추정하되 바꿀 수 있다', () => {
    expect(deriveOrigin('kakao', null)).toEqual({ origin: 'domestic', certain: false });
    expect(deriveOrigin('phone', null)).toEqual({ origin: 'domestic', certain: false });
  });

  test('그 밖의 수단은 정하지 않는다', () => {
    expect(deriveOrigin('etc', null)).toEqual({ origin: null, certain: false });
  });
});

describe('buildQuickLead', () => {
  test('빈칸으로는 저장되지 않는다', () => {
    expect(buildQuickLead(base)).toEqual({ ok: false, message: PATH_REQUIRED_MESSAGE });
  });

  test('에이전시 문의: 경로와 국내 해외 구분이 자동으로 들어간다', () => {
    const r = buildQuickLead({ ...base, channel: 'wechat', ident: 'liv_guest', agency: '바이올렛', tags: ['ulthera'] });
    expect(r).toEqual({
      ok: true,
      payload: {
        contact_date: '2027-01-02',
        channel: 'wechat',
        agency: '바이올렛',
        is_returning: false,
        name: 'liv_guest',
        phone: null,
        patient_origin: 'foreign',
        treatment_tags: ['ulthera'],
        manager: null,
        channel_category: 'foreign_agency',
        channel_detail: '바이올렛',
        touch_path: [],
        touch_order_known: true,
        path_status: 'known',
      },
    });
  });

  test('본 곳을 여러 개 고른 문의', () => {
    const r = buildQuickLead({ ...base, seen: ['instagram', 'homepage'], manager: ' 김 ' });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.payload).toMatchObject({
        channel_category: 'instagram',
        touch_path: ['instagram', 'homepage'],
        patient_origin: 'domestic',
        manager: '김',
      });
    }
  });

  test('전화번호처럼 생긴 글자는 전화 칸에 넣는다', () => {
    const r = buildQuickLead({ ...base, channel: 'phone', ident: '010-1234-5678', status: 'not_asked' });
    expect(r.ok && r.payload.phone).toBe('010-1234-5678');
    expect(r.ok && r.payload.name).toBeNull();
    expect(looksLikePhone('1234')).toBe(false);
    expect(looksLikePhone('wechat_2027')).toBe(false);
  });

  test('직원이 고른 국내 해외 구분이 자동 값보다 먼저다', () => {
    const r = buildQuickLead({ ...base, status: 'unknown', originOverride: 'foreign' });
    expect(r.ok && r.payload.patient_origin).toBe('foreign');
  });
});

describe('applyAgencyAutoFill', () => {
  test('에이전시가 있고 유입 경로가 비어 있으면 채운다', () => {
    expect(applyAgencyAutoFill({ agency: '바이올렛', channel_category: null, channel_detail: null, patient_origin: null })).toEqual({
      agency: '바이올렛',
      channel_category: 'foreign_agency',
      channel_detail: '바이올렛',
      patient_origin: 'foreign',
      path_status: 'known',
    });
  });

  test('이미 적힌 유입 경로와 국내 해외 구분은 덮어쓰지 않는다', () => {
    const written = { agency: '바이올렛', channel_category: 'etc', channel_detail: null, patient_origin: 'domestic' };
    expect(applyAgencyAutoFill(written)).toBe(written);
    expect(applyAgencyAutoFill({ agency: '바이올렛', channel_category: null, patient_origin: 'domestic' }).patient_origin).toBe('domestic');
  });

  test('에이전시가 없으면 그대로 둔다', () => {
    const p = { agency: '', channel_category: null };
    expect(applyAgencyAutoFill(p)).toBe(p);
  });
});

describe('needsPathAsk', () => {
  test('경로를 알 길이 없는 문의에만 붙는다', () => {
    expect(needsPathAsk({ agency: null, channel_category: null, touch_path: [], path_status: 'not_asked' })).toBe(true);
    expect(needsPathAsk({ agency: null, channel_category: null })).toBe(true);
    expect(needsPathAsk({ agency: '바이올렛', channel_category: null })).toBe(false);
    expect(needsPathAsk({ agency: null, channel_category: 'referral' })).toBe(false);
    expect(needsPathAsk({ agency: null, channel_category: null, touch_path: ['instagram', 'homepage'] })).toBe(false);
    expect(needsPathAsk({ agency: null, channel_category: null, path_status: 'unknown' })).toBe(false);
  });
});

describe('seenKeyFromUtmSource', () => {
  test('표시가 붙은 링크와 AI 답변 화면의 출처를 본 곳으로 옮긴다', () => {
    expect(seenKeyFromUtmSource('instagram')).toBe('instagram');
    expect(seenKeyFromUtmSource('chatgpt.com')).toBe('ai_search');
    expect(seenKeyFromUtmSource('perplexity.ai')).toBe('ai_search');
    expect(seenKeyFromUtmSource('gemini.google.com')).toBe('ai_search');
    expect(seenKeyFromUtmSource('naver')).toBe('naver_search');
    expect(seenKeyFromUtmSource('naver_place')).toBe('naver_map');
    expect(seenKeyFromUtmSource('google')).toBe('google_search');
  });

  test('모르는 출처는 지어내지 않는다', () => {
    expect(seenKeyFromUtmSource('newsletter')).toBeNull();
    expect(seenKeyFromUtmSource('')).toBeNull();
    expect(seenKeyFromUtmSource(null)).toBeNull();
  });

  test('돌려주는 key 는 모두 선택지에 있다', () => {
    for (const s of ['instagram', 'youtube', 'xhs', 'tiktok', 'wechat', 'gangnamunni', 'babitalk', 'naver', 'google', 'claude.ai']) {
      const key = seenKeyFromUtmSource(s);
      expect(key && getSeenPlace(key)).toBeTruthy();
    }
  });
});
