import { describe, it, expect } from 'vitest';
import { buildVisitorInfoLine, contactSummaryKo, describeUserAgent, visitorInfoParts } from '../visitorInfo';

// 새 문의 알림의 손님 정보 (스펙 2026-12-18 §4.1) — 홈페이지가 스스로 아는 것만 적는다.

const IPHONE_SAFARI =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/27.0.1 Mobile/15E148 Safari/604.1';
const IPHONE_WECHAT =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 MicroMessenger/8.0.56(0x18003830) NetType/WIFI Language/zh_CN';
const ANDROID_LINE =
  'Mozilla/5.0 (Linux; Android 15; SM-S928N Build/AP3A) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/157.0.0.0 Mobile Safari/537.36 Line/15.9.1/IAB';
const MAC_CHROME = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/157.0.0.0 Safari/537.36';
const WIN_EDGE = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/157.0.0.0 Safari/537.36 Edg/157.0.0.0';
const DOUBAO =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 doubao_16.1.1 JsSdk/2.0 NetType/MOBILE Channel/App';

describe('describeUserAgent — 기기와 접속 앱', () => {
  it('보통 브라우저: 기기 · 브라우저', () => {
    expect(describeUserAgent(IPHONE_SAFARI)).toBe('iPhone · Safari');
    expect(describeUserAgent(MAC_CHROME)).toBe('Mac · Chrome');
    expect(describeUserAgent(WIN_EDGE)).toBe('Windows · Edge');
  });

  it('메신저 안에서 열었으면 그 메신저 이름을 적는다 — 위챗 손님을 알아보는 단서', () => {
    expect(describeUserAgent(IPHONE_WECHAT)).toBe('iPhone · WeChat 안에서 열람');
    expect(describeUserAgent(ANDROID_LINE)).toBe('Android · LINE 안에서 열람');
    expect(describeUserAgent(`${IPHONE_SAFARI} KAKAOTALK 25.1.0`)).toBe('iPhone · KakaoTalk 안에서 열람');
    expect(describeUserAgent(`${IPHONE_SAFARI} Instagram 350.0`)).toBe('iPhone · Instagram 안에서 열람');
  });

  it('모르는 앱 안의 브라우저는 기기만. 값이 없으면 null', () => {
    expect(describeUserAgent(DOUBAO)).toBe('iPhone');
    expect(describeUserAgent('curl/8.0')).toBeNull();
    expect(describeUserAgent(null)).toBeNull();
    expect(describeUserAgent('')).toBeNull();
  });
});

describe('contactSummaryKo — 직원에게 보이는 연락처 한 조각', () => {
  it('메신저가 먼저, 이메일은 뒤에. 위챗은 아이디 꼴이면 ID, 아니면 이름', () => {
    expect(contactSummaryKo({ email: null, messengerChannel: 'wechat', messengerHandle: 'emma_0328' })).toBe('WeChat ID emma_0328');
    expect(contactSummaryKo({ email: null, messengerChannel: 'wechat', messengerHandle: '小美 Emma' })).toBe('WeChat 이름 小美 Emma');
    expect(contactSummaryKo({ email: 'emma@example.com', messengerChannel: 'whatsapp', messengerHandle: '+65 9123 4567' })).toBe(
      'WhatsApp +65 9123 4567 · 이메일 emma@example.com'
    );
    expect(contactSummaryKo({ email: 'emma@example.com', messengerChannel: null, messengerHandle: null })).toBe('이메일 emma@example.com');
    expect(contactSummaryKo({ email: null, messengerChannel: 'line', messengerHandle: 'sakura_0328' })).toBe('LINE ID sakura_0328');
  });

  it('없으면 null', () => {
    expect(contactSummaryKo({ email: null, messengerChannel: null, messengerHandle: null })).toBeNull();
    expect(contactSummaryKo({ email: null, messengerChannel: 'wechat', messengerHandle: null })).toBeNull();
  });
});

describe('visitorInfoParts — 손님 정보 줄의 조각', () => {
  const base = {
    visitorName: 'Emma',
    visitorLocale: 'en',
    userAgent: IPHONE_SAFARI,
    email: null,
    messengerChannel: null,
    messengerHandle: null,
    messengerClicked: null,
    aiAsksContact: false,
    previous: [],
  };

  it('별명 · 사이트 언어 · 접속 앱 · 연락처 · 이전 상담 순서', () => {
    expect(visitorInfoParts(base)).toEqual(['별명 Emma', '영어 사이트', 'iPhone · Safari', '연락처 없음', '이전 상담 없음']);
  });

  it('별명이 없으면 그 조각을 뺀다. AI가 맡은 대화의 연락처 없음에는 AI가 묻는다고 적는다', () => {
    expect(visitorInfoParts({ ...base, visitorName: null, visitorLocale: 'zh-TW', userAgent: null, aiAsksContact: true })).toEqual([
      '중국어(번체) 사이트',
      '연락처 없음(AI가 요청)',
      '이전 상담 없음',
    ]);
  });

  it('손님이 병원 WeChat 을 열어 봤으면 연락처 자리에 적는다', () => {
    expect(visitorInfoParts({ ...base, messengerClicked: 'wechat' })[3]).toBe('연락처 없음 · 병원 WeChat 을 열어 봄');
  });

  it('연락처가 있으면 그 연락처, 이전 상담이 있으면 건수와 최근 날짜', () => {
    const parts = visitorInfoParts({
      ...base,
      messengerChannel: 'wechat',
      messengerHandle: 'emma_0328',
      previous: [
        { id: 'a', createdAt: '2026-10-01T07:40:00Z', slackChannelId: 'C0OLD1', by: 'browser' },
        { id: 'b', createdAt: '2026-09-14T02:00:00Z', slackChannelId: null, by: 'contact' },
      ],
    });
    expect(parts[3]).toBe('WeChat ID emma_0328');
    expect(parts[4]).toBe('이전 상담 2건(최근 10/01)');
  });
});

describe('buildVisitorInfoLine — Slack 에 올리는 손님 정보 한 줄', () => {
  const base = {
    visitorName: 'Emma',
    visitorLocale: 'en',
    userAgent: IPHONE_SAFARI,
    email: null,
    messengerChannel: null,
    messengerHandle: null,
    messengerClicked: null,
    aiAsksContact: true,
    previous: [],
  };

  it('조각을 · 로 잇는다', () => {
    expect(buildVisitorInfoLine(base)).toBe('손님 정보 · 별명 Emma · 영어 사이트 · iPhone · Safari · 연락처 없음(AI가 요청) · 이전 상담 없음');
  });

  it('이전 상담의 방이 있으면 그 방으로 가는 링크를 붙인다', () => {
    const line = buildVisitorInfoLine({
      ...base,
      previous: [
        { id: 'a', createdAt: '2026-10-01T07:40:00Z', slackChannelId: 'C0OLD1', by: 'browser' },
        { id: 'b', createdAt: '2026-09-14T02:00:00Z', slackChannelId: 'C0OLD0', by: 'contact' },
      ],
    });
    expect(line.endsWith('이전 상담 2건(최근 10/01 <#C0OLD1>)')).toBe(true);
  });

  it('손님이 적은 글자는 Slack 문법으로 읽히지 않게 바꾼다', () => {
    const line = buildVisitorInfoLine({ ...base, visitorName: '<!channel>', messengerChannel: 'wechat', messengerHandle: '<@U1>' });
    expect(line).toContain('별명 &lt;!channel&gt;');
    expect(line).not.toContain('<@U1>');
  });
});
