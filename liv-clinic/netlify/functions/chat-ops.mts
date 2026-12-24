// 채팅 운영 작업 (Netlify Scheduled Function, 매일 24시간 15분 간격) — AI 응대 요약(밤 · 주말 포함), '오늘 연락할 손님' 요약, 처리 기록 정리.
// 미응답 확대 알림은 2026-10-02부터 기본이 꺼져 있다(CHAT_ESCALATION=on 일 때만). 이 함수와 CHAT_OPS_SECRET 은 요약에 계속 필요하다.
// 예약 함수 한도가 30초라 여기서는 fetch 1발만 하고 실제 처리는 POST /api/chat/ops 가 한다.
// 스케줄은 UTC 매일 15분마다(밤 · 주말 포함 — AI 응대 요약이 그때도 돌아야 한다). 영업시간 판정은 라우트가 한다.
// 3분 → 15분(2026-12-24, 서버 실행 비용). 간격을 바꾸면 '오늘 연락할 손님' 창(DIGEST_WINDOW_MIN)도 간격의 두 배 이상으로 맞춘다.
// 라우트를 거치지 않고 여기서 바로 실행할 수는 없다 — src/lib 가 Next 전용 모듈(server-only)을 불러 예약 함수로 묶이지 않는다.
// 타입 주의: tsconfig가 **/*.mts를 타입체크하므로 @netlify/functions 타입 import를 쓰지 않는다 (패키지 미설치 — schedule은 config export만으로 인식된다).

const SITE_URL = process.env.URL ?? 'https://liv-clinic.net';

const chatOps = async () => {
  const secret = process.env.CHAT_OPS_SECRET;
  if (!secret) {
    console.warn('[chat-ops] CHAT_OPS_SECRET not set — skipping');
    return;
  }
  try {
    const res = await fetch(`${SITE_URL}/api/chat/ops`, {
      method: 'POST',
      headers: { authorization: `Bearer ${secret}`, 'user-agent': 'liv-chat-ops/1.0' },
      signal: AbortSignal.timeout(25_000),
    });
    console.log(`[chat-ops] -> ${res.status} ${await res.text()}`);
  } catch (e) {
    console.warn('[chat-ops] failed:', e instanceof Error ? e.message : e);
  }
};

export default chatOps;

export const config = { schedule: '*/15 * * * *' };
