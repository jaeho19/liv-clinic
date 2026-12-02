# 리브 CRM 전달함 (홈페이지 쪽) — 2026-12-02

원내 리브 CRM(별도 저장소 `D:\dev\LIV_CRM\clinic-crm`)과 홈페이지가 주고받는 길. 약속(표의 칸 · payload · 머리글)은 **리브 CRM 저장소 `docs/crm-inbox.md`**에 있고, 이 문서는 홈페이지 쪽의 구현과 운영만 적는다.

## 하는 일

| 방향 | 무엇 | 언제 | 코드 |
|---|---|---|---|
| 홈페이지 → CRM | 채팅 가예약(`chat_bookings`가 요청됨) | AI 응대 한 차례 뒤 + 운영 작업(3분마다)의 다시 훑기(최근 2일) | `src/lib/crm/inbox.ts`, `src/lib/chat/ai/aiFollowups.ts` |
| 홈페이지 → CRM | 상담 신청 양식 세 가지(상담 폼 · 문의 페이지 · 빠른 상담) | 저장한 뒤(`after`) + 다시 훑기 | 같은 곳, `src/app/api/{consultation,contact,quick-consult}/route.ts` |
| CRM → 홈페이지 | 채팅 가예약의 상태 · 예약 일시 · 가예약 기한 | 운영 작업(3분마다) | `src/lib/crm/results.ts` → `chat_bookings.crm_*`, 손님 방에 한 줄(`relayCrmResultToSlack`), 관리자 채팅 화면의 가예약 줄 |
| 손님 → 홈페이지 | 광고성 정보 수신 동의(선택) | 양식 세 가지의 체크 상자, 채팅 시작 칸의 체크 상자 | `consultation_requests.ad_consent*`, `chat_sessions.ad_consent*` |

- 내용(payload)은 DB에 저장된 값만으로 만든다(`src/lib/crm/payload.ts`). 같은 내용은 DB 함수 `crm_inbox_put`이 넣지 않는다 — CRM은 새 판을 '손님이 바꿈'으로 표시하기 때문이다.
- 결과로 오는 것은 상태와 일시뿐이다. 이름 · 연락처 · 진료 내용은 CRM에서 오지 않는다.

## 스위치와 환경변수(Netlify)

| 이름 | 값 | 없으면 |
|---|---|---|
| `CRM_INBOX` | `on` | 전달함에 넣지도, 결과를 읽지도 않는다(기본). 광고 수신 동의는 이것과 무관하게 받는다 |
| `SLACK_WORKSPACE_URL` | `https://<워크스페이스>.slack.com` (선택) | Slack `auth.test`로 알아낸다. 그것도 실패하면 전달함의 슬랙 방 링크만 빠진다 |

## 적용 순서(운영) — 모두 사용자 확인 뒤

1. 049 검증: `node scripts/_db/run-049.mjs`(트랜잭션 안에서 적용 → `verify-049` → 되돌림). 통과하면 `--apply`. `.env.local`이 다른 폴더면 `LIV_ENV_FILE=<경로>`.
2. 코드 배포(Netlify). `CRM_INBOX`는 아직 넣지 않아도 된다 — 동의 체크 상자만 먼저 나간다. 049 전에 배포돼도 양식은 새 칸을 빼고 다시 저장한다(`isMissingColumnError`).
3. CRM 키: Supabase 대시보드의 Legacy JWT Secret을 창의 환경변수에만 넣고 `node scripts/crm/make-crm-key.mjs --out <저장소 밖 파일>` → `node scripts/crm/check-crm-key.mjs <파일>`(읽기만: 두 표는 읽히고 다른 표는 막힘).
4. 서버 PC: `CRM_INBOX_URL`, `CRM_INBOX_KEY`(3의 파일), `CRM_INBOX_APIKEY`(= `NEXT_PUBLIC_SUPABASE_ANON_KEY`)를 시스템 환경변수로 넣고 서비스 다시 시작.
5. Netlify에 `CRM_INBOX=on` → 재배포. 그 뒤 최근 2일의 요청됨 가예약과 상담 신청이 전달함에 들어간다.
6. 확인: CRM 통합예약관리 위쪽의 연결 상태, 손님 방의 `🏥 CRM …` 줄.

## 정한 규칙(AI개발단, 사용자가 다르게 정하면 고친다)

- 이름이 없는 채팅 가예약은 `영어 손님`처럼 언어로 부른다(CRM은 이름이 꼭 있어야 넣는다).
- 유입 대분류는 광고 클릭 정보에서 분명한 것만(AI 답변 → `ai_search`, 인스타그램 → `instagram`, 유튜브 → `youtube`). 홈페이지 자체는 거쳐 온 곳이라 넣지 않는다.
- 상담 폼의 이메일은 `email` 칸에도 저장한다(전에는 message 글에만 있었다).
- 다시 훑는 기간은 2일, 한 번에 200줄까지.
- CRM 결과 알림은 멘션 없이, 상태 · 예약 일시 · (가예약이면) 기한이 바뀌었을 때만. 가예약 · 확정은 파란 막대. 보관된 방이면 올리지 못하고 경고만(관리자 화면에는 보인다).
- 상담 신청의 결과는 아직 쓰지 않는다(유입 통계로 되돌려 주기는 리브 CRM 7번 묶음).
- 채팅 시작 칸의 동의 체크 상자는 [채팅 시작] 단추 아래 작은 글씨(10px)다. 패널 높이가 600px로 고정이라 위에 두면 글이 긴 언어(fr · vi)에서 시작 단추가 가려졌다. 대신 fr · vi(모바일은 ru도)에서는 체크 상자가 조금 내려야 보인다(fr의 시작 단추는 이 변경 전에도 12~16px 가려져 있었다).
- 바로 시작 단추(직접 예약 프로모션)로 시작해도 체크 상자의 값을 함께 보낸다(같은 화면에 보였다).

## 확인이 필요한 것

- **동의 문구(11개 언어)는 초안**이다(`contact.form.optional` · `marketingConsent` · `marketingShort`, `chat.adConsent`). 병원 확인과 원어민 검토가 필요하다. 받는 방법으로 문자 · 카카오톡 · 이메일 · 메신저를 적었다.
- 광고 수신 동의를 받은 뒤의 법정 절차(동의 결과 알림, 2년마다 재확인, 개인정보 처리방침의 이용 목적)는 아직 만들지 않았다 — 실제 광고 메시지를 보내는 리브 CRM 8번 묶음 전에 정한다.

## 시험

- Vitest: `src/lib/crm/__tests__/`(payload · inbox · results · 양식과 채팅 시작 API), `src/lib/chat/__tests__/slackCrmResult.test.ts`, `aiFollowups.test.ts`, `chat/ops` 라우트.
- 049: PGlite(PostgreSQL WASM)에서 두 번 적용, `verify-049`(20개), 역할을 실제로 바꾼 권한 시험(19개) — 시험 스크립트는 저장소 밖(세션 임시 폴더)에서 돌렸다.
- 화면: 로컬 `next start` + headless Chrome(양식 전송은 막고 보기만) — 문의 페이지(ko · en), 빠른 상담(데스크톱 막대 · 모바일 시트), 채팅 시작 칸(10개 언어 측정).
