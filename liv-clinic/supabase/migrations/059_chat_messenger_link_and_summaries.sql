-- 059: 라이브채팅 — 메신저에서 찾은 손님 이름과 AI 응대 요약을 남긴다 (2027-01 손님 번호 작업)
-- 추가형 · 멱등이다(다시 돌려도 된다). 코드 배포보다 먼저 적용해도, 나중에 적용해도 된다 —
-- 칸이 없으면 "연결" 기록과 요약 저장만 건너뛰고(직원에게는 기록하지 못했다고 알린다) 채팅 · Slack 전달은 그대로다.
ALTER TABLE public.chat_sessions
  ADD COLUMN IF NOT EXISTS linked_messenger_channel TEXT NULL,
  ADD COLUMN IF NOT EXISTS linked_messenger_name TEXT NULL,
  ADD COLUMN IF NOT EXISTS linked_messenger_at TIMESTAMPTZ NULL,
  ADD COLUMN IF NOT EXISTS ai_summaries JSONB NOT NULL DEFAULT '[]'::jsonb;

COMMENT ON COLUMN public.chat_sessions.linked_messenger_channel IS
  '직원이 메신저에서 이 손님을 찾은 곳 — wechat · line · kakao · whatsapp · instagram · email (Slack 방에 "연결 위챗 小雨"라고 쓰면 적힌다)';
COMMENT ON COLUMN public.chat_sessions.linked_messenger_name IS
  '그 메신저에 보이는 손님 이름(표시 이름 · 아이디) — 손님이 남긴 연락처(visitor_messenger_handle)와 따로 둔다. 관리자 화면의 손님 찾기가 이 이름으로도 찾는다';
COMMENT ON COLUMN public.chat_sessions.linked_messenger_at IS
  '메신저 이름을 마지막으로 적은 시각';
COMMENT ON COLUMN public.chat_sessions.ai_summaries IS
  'AI 응대 요약(대화가 멈출 때마다 1개)의 목록 — [{at, from, asked, answered, todo} | {at, from, notes[]}] 시간 순, 최근 20개. Slack 방에 올린 것과 같은 내용이다';
