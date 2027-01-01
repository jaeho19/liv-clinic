import { describe, it, expect } from 'vitest';
import { linkedMessengerLabel, LINKED_NAME_MAX, parseLinkCommand } from '../messengerLink';

describe('parseLinkCommand — 「연결 위챗 小雨」', () => {
  it('연결 + 메신저 + 이름', () => {
    expect(parseLinkCommand('연결 위챗 小雨')).toEqual({ channel: 'wechat', name: '小雨' });
    expect(parseLinkCommand('연결 라인 Yuki Tanaka')).toEqual({ channel: 'line', name: 'Yuki Tanaka' });
    expect(parseLinkCommand('연결 카톡 에마')).toEqual({ channel: 'kakao', name: '에마' });
    expect(parseLinkCommand('연결 왓츠앱 +65 9123 4567')).toEqual({ channel: 'whatsapp', name: '+65 9123 4567' });
    expect(parseLinkCommand('연결 인스타 emma.w')).toEqual({ channel: 'instagram', name: 'emma.w' });
    expect(parseLinkCommand('연결 메일 emma@example.com')).toEqual({ channel: 'email', name: 'emma@example.com' });
  });

  it('영어 · 중국어 이름, 흔한 오타, 쌍점, 여러 칸 띄어쓰기도 받는다', () => {
    expect(parseLinkCommand('연결 WeChat 小雨')).toEqual({ channel: 'wechat', name: '小雨' });
    expect(parseLinkCommand('연결 微信 小雨')).toEqual({ channel: 'wechat', name: '小雨' });
    expect(parseLinkCommand('연결 위쳇 小雨')).toEqual({ channel: 'wechat', name: '小雨' });
    expect(parseLinkCommand('연결 와츠앱 Emma')).toEqual({ channel: 'whatsapp', name: 'Emma' });
    expect(parseLinkCommand('연결: 위챗: 小雨')).toEqual({ channel: 'wechat', name: '小雨' });
    expect(parseLinkCommand('연결：위챗　小雨')).toEqual({ channel: 'wechat', name: '小雨' });
    expect(parseLinkCommand('  연결   위챗   小雨   Emma  ')).toEqual({ channel: 'wechat', name: '小雨 Emma' });
  });

  it('손님에게 갈 보통 답은 메모로 보지 않는다', () => {
    for (const text of [
      '안녕하세요, 리브성형외과입니다.',
      // 「연결」로 시작하지만 다음 낱말이 메신저가 아니다
      '연결 상태가 좋지 않아 다시 보내 드립니다.',
      '연결해 드리겠습니다',
      // 메신저 이름만 있고 손님 이름이 없다
      '연결 위챗',
      // 「연결」이 맨 앞이 아니다
      '위챗으로 연결 小雨',
      '위챗 小雨',
      // 여러 줄
      '연결 위챗 小雨\n내일 오전에 다시 연락드리겠습니다',
      '',
    ]) {
      expect(parseLinkCommand(text), text).toBeNull();
    }
    expect(parseLinkCommand(null)).toBeNull();
    expect(parseLinkCommand(`연결 위챗 ${'가'.repeat(LINKED_NAME_MAX + 1)}`)).toBeNull();
  });
});

describe('linkedMessengerLabel — 화면에 쓰는 한 조각', () => {
  it('메신저 이름 + 손님 이름', () => {
    expect(linkedMessengerLabel('wechat', '小雨')).toBe('WeChat 小雨');
    expect(linkedMessengerLabel('kakao', '에마')).toBe('카카오톡 에마');
  });
  it('이름이 없으면 null, 모르는 메신저 값은 그대로', () => {
    expect(linkedMessengerLabel('wechat', null)).toBeNull();
    expect(linkedMessengerLabel('wechat', '  ')).toBeNull();
    expect(linkedMessengerLabel('telegram', 'emma')).toBe('telegram emma');
    expect(linkedMessengerLabel(null, 'emma')).toBe('emma');
  });
});
