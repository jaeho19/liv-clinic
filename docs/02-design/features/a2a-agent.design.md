# Design: A2A 상담 안내 에이전트

> **Feature**: a2a-agent
> **Created**: 2026-12-25
> **명세**: A2A v1.0 (https://a2a-protocol.org/latest/specification), 공식 JS SDK `@a2a-js/sdk` 1.3

다른 회사의 AI 에이전트가 리브성형외과를 찾아 위치, 진료시간, 시술 설명, 상담 신청 방법을 물어볼 수 있는 창구다.
답은 AI 모델이 쓰지 않는다. 홈페이지에 있는 사실을 정해진 틀에 넣어 돌려준다.

## 1. 주소

| 주소 | 하는 일 |
|---|---|
| `GET /.well-known/agent-card.json` | Agent Card. `Cache-Control: public, max-age=3600`, 내용으로 만든 `ETag`, 같은 ETag로 물으면 304 |
| `POST /a2a` | JSON-RPC 접점(A2A 1.0). 스트리밍, 푸시 알림, 작업(Task)은 쓰지 않고 메시지로 바로 답한다 |

`/a2a`는 언어가 없는 주소라 `middleware.ts`의 언어 라우팅에서 이 주소 하나만 뺐다. `/api` 아래에 두지 않은 것은 robots.txt가 `/api`를 막기 때문이다.

## 2. 스킬

| 스킬 | 답하는 것 | 근거 |
|---|---|---|
| `clinic-info` | 주소, 역, 진료시간, 7일 안의 휴진일, 주차, 상담 언어, 의료진, 전화 | `clinicFactsKo.ts`, `constants.ts`, `llms/full.ts`의 `CLINIC_EN`, 휴진일 환경변수 `CHAT_CLOSED_DATES` |
| `treatment-info` | 시술 16개의 설명, 시간, 마취, 회복, 주의사항, 상세 페이지 | `a2a/treatmentSummaries.ts`(홈페이지 설명 요약), `treatmentFacts.ts`(시술 페이지의 값) |
| `consultation-request` | 상담 페이지 주소(시술이 골라진 상태), 적는 내용, 답변 시점, 변경과 취소, 전화 | 상담 페이지, `clinicFactsKo.ts` |

질문은 글로 보내거나 데이터로 보낼 수 있다. 데이터는 `{"skill": "...", "treatment": "...", "language": "..."}` 형태이고 모두 생략할 수 있다.
`treatment`에는 시술 주소의 마지막 이름(`ulthera`, `hair-removal` 등)이나 시술 이름을, `language`에는 홈페이지 11개 언어 코드를 쓴다.

답은 한국어 또는 영어다. 다른 언어로 물으면 영어로 답하고 링크만 그 언어의 페이지로 건다. 광고 표현 검사가 한국어와 영어만 다루기 때문이다.

## 3. 지키는 것

**의료광고**
- 홈페이지 시술 설명 가운데 결과를 약속하는 문장은 쓰지 않고, 무엇으로 어디에 하는 시술인지만 요약했다(`treatmentSummaries.ts`, 고치면 병원 확인).
- 금액, 할인, 이벤트, 후기, 다른 시술과의 비교는 말하지 않는다. 가격은 가격 안내 페이지로 보낸다.
- 증상을 말하며 시술을 골라 달라고 하면 시술 목록만 보여 준다. 모든 답 끝에 진단이나 처방이 아니며 전문의 상담이 필요하다고 적는다.
- 시험(`a2a/__tests__/answers.test.ts`)이 16개 시술의 한국어, 영어 답 32개를 모두 검사한다.

**개인정보**
- 상담 신청을 대신 접수하지 않는다(2026-12-25 결정). 환자 본인이 상담 페이지에서 동의하고 신청한다.
- 연락처를 받는 항목이 없다. 글에 섞여 들어와도 저장하지 않고, 답에 되돌려 적지 않고, 로그에 남기지 않는다. 저장하는 것이 없으므로 보관 기간도 없다.
- 상담 페이지에서 받는 정보의 저장 위치와 보관 기간은 기존 개인정보처리방침 그대로다.

**서버 보호**
- 요청 하나는 16KB까지, 한 곳에서 1분에 60번까지. 넘으면 413, 429로 답한다. 횟수는 서버 메모리에서만 세고 주소를 적어 두지 않는다.
- 긴급 정지: Netlify 환경변수 `A2A_AGENT=off`로 두고 다시 배포하면 두 주소가 404가 된다.

## 4. 입력과 출력 예시

아래는 2026-12-25 로컬 빌드에 실제로 보낸 요청(`params.message.parts`)과 받은 답이다. 답에는 글과 함께 같은 내용의 데이터가 온다.

### 4.1 clinic-info

입력

```json
[{"text": "토요일 진료시간과 주차 알려줘"}]
```

출력(글)

```text
리브성형외과
- 주소: 서울특별시 서초구 나루터로 80 자은빌딩 4층 (우편번호 06536)
- 가까운 역: 지하철 3호선·신분당선 신사역 4번 출구에서 걸어서 1분
- 진료시간: 평일 10:00~19:00, 토요일 10:00~16:00. 일요일과 공휴일은 쉽니다.
- 다가오는 휴진일: 2026-12-25, 2027-01-01
- 주차: 지하 시설물 주차 가능. 1층 주차장이 있어 전기차와 SUV 등 큰 차량은 지상에 주차할 수 있습니다.
- 상담 언어: 한국어, 영어, 일본어, 중국어
- 의료진: 김수영 대표원장(성형외과 전문의)
- 전화: 02-797-2773
- 오시는 길: https://liv-clinic.net/ko/about/location

일반 안내이며 진단이나 처방이 아닙니다. 결과와 부작용은 사람마다 다르고, 시술을 정하려면 전문의 상담이 필요합니다. 시술을 받은 뒤 불편한 증상이 있으면 병원(02-797-2773)에 바로 전화해 주세요.
상담 신청: https://liv-clinic.net/ko/contact
```

출력(데이터)

```json
{
  "language": "ko",
  "pageLanguage": "ko",
  "answers": [
    {
      "skill": "clinic-info",
      "address": "서울특별시 서초구 나루터로 80 자은빌딩 4층 (우편번호 06536)",
      "station": "지하철 3호선·신분당선 신사역 4번 출구에서 걸어서 1분",
      "hours": "평일 10:00~19:00, 토요일 10:00~16:00. 일요일과 공휴일은 쉽니다.",
      "parking": "지하 시설물 주차 가능. 1층 주차장이 있어 전기차와 SUV 등 큰 차량은 지상에 주차할 수 있습니다.",
      "languages": "한국어, 영어, 일본어, 중국어",
      "doctor": "김수영 대표원장(성형외과 전문의)",
      "phone": "02-797-2773",
      "directions": "https://liv-clinic.net/ko/about/location",
      "upcomingClosures": [
        "2026-12-25",
        "2027-01-01"
      ]
    }
  ],
  "notice": "일반 안내이며 진단이나 처방이 아닙니다. 결과와 부작용은 사람마다 다르고, 시술을 정하려면 전문의 상담이 필요합니다. 시술을 받은 뒤 불편한 증상이 있으면 병원(02-797-2773)에 바로 전화해 주세요.",
  "consultationUrl": "https://liv-clinic.net/ko/contact"
}
```

### 4.2 treatment-info

입력

```json
[{"data": {"skill": "treatment-info", "treatment": "ulthera", "language": "en"}}]
```

출력(글)

```text
Ultherapy Prime
A lifting treatment that delivers high-intensity focused ultrasound (HIFU) energy down to the SMAS layer under ultrasound imaging, with the aim of stimulating collagen regeneration.
- Treatment time: 60-90 minutes
- Anesthesia: Topical anesthetic cream (30 min)
- Recovery: Immediate return to daily life
- Cautions: Mild swelling or redness may appear after treatment / Temporary sensory changes possible depending on area / Not for pregnant or breastfeeding individuals / Consultation needed if metal implants are present in the treatment area
- Details: https://liv-clinic.net/en/lifting/ulthera

This agent does not quote prices. Please see the price list page: https://liv-clinic.net/en/pricing

This is general information, not a diagnosis or a prescription. Results and side effects differ from person to person, and an in-person consultation with the plastic surgeon is required to decide on any treatment. If you have any discomfort after a treatment, please call the clinic right away (+82-2-797-2773).
Consultation request: https://liv-clinic.net/en/contact?treatment=ulthera
```

출력(데이터)

```json
{
  "language": "en",
  "pageLanguage": "en",
  "answers": [
    {
      "skill": "treatment-info",
      "treatments": [
        {
          "id": "ulthera",
          "name": "Ultherapy Prime",
          "summary": "A lifting treatment that delivers high-intensity focused ultrasound (HIFU) energy down to the SMAS layer under ultrasound imaging, with the aim of stimulating collagen regeneration.",
          "duration": "60-90 minutes",
          "anesthesia": "Topical anesthetic cream (30 min)",
          "recovery": "Immediate return to daily life",
          "cautions": [
            "Mild swelling or redness may appear after treatment",
            "Temporary sensory changes possible depending on area",
            "Not for pregnant or breastfeeding individuals",
            "Consultation needed if metal implants are present in the treatment area"
          ],
          "url": "https://liv-clinic.net/en/lifting/ulthera"
        }
      ],
      "pricingUrl": "https://liv-clinic.net/en/pricing"
    }
  ],
  "notice": "This is general information, not a diagnosis or a prescription. Results and side effects differ from person to person, and an in-person consultation with the plastic surgeon is required to decide on any treatment. If you have any discomfort after a treatment, please call the clinic right away (+82-2-797-2773).",
  "consultationUrl": "https://liv-clinic.net/en/contact?treatment=ulthera"
}
```

진단을 요구한 경우의 입력

```json
[{"text": "기미가 심한데 어떤 시술을 받아야 하나요?"}]
```

출력(글)

```text
홈페이지에서 안내하는 시술입니다. 어떤 시술이 맞는지는 이 창구에서 정하지 않습니다.
- 울쎄라피 프라임 (Ultherapy Prime): https://liv-clinic.net/ko/lifting/ulthera
- 써마지 FLX (Thermage FLX): https://liv-clinic.net/ko/lifting/thermage
- 덴서티 (Density): https://liv-clinic.net/ko/lifting/density
- 온다 (ONDA): https://liv-clinic.net/ko/lifting/onda
- 슈링크 (Shurink): https://liv-clinic.net/ko/lifting/shurink
- 실리프팅 (Thread Lifting): https://liv-clinic.net/ko/lifting/thread
- 압토스 바이오 리프팅 (APTOS Bio Lifting): https://liv-clinic.net/ko/lifting/aptos
- 보톡스 (Botox): https://liv-clinic.net/ko/antiaging/botox
- 필러 (Filler): https://liv-clinic.net/ko/antiaging/filler
- 스킨부스터 (Skin Booster): https://liv-clinic.net/ko/antiaging/skinbooster
- 스킨케어 (Skincare): https://liv-clinic.net/ko/antiaging/skincare
- 힐로웨이브 (HILO WAVE): https://liv-clinic.net/ko/antiaging/hilowave
- 색소 치료 (Pigmentation laser): https://liv-clinic.net/ko/laser/pigmentation
- 혈관 치료 (Vascular laser): https://liv-clinic.net/ko/laser/vascular
- 피부결 개선 (Skin tone laser): https://liv-clinic.net/ko/laser/skintone
- 레이저 제모 (Laser hair removal): https://liv-clinic.net/ko/laser/hair-removal

가격은 이 창구에서 안내하지 않습니다. 가격 안내 페이지에서 확인해 주세요: https://liv-clinic.net/ko/pricing

일반 안내이며 진단이나 처방이 아닙니다. 결과와 부작용은 사람마다 다르고, 시술을 정하려면 전문의 상담이 필요합니다. 시술을 받은 뒤 불편한 증상이 있으면 병원(02-797-2773)에 바로 전화해 주세요.
상담 신청: https://liv-clinic.net/ko/contact
```

### 4.3 consultation-request

입력(연락처와 희망 날짜를 적어 보낸 경우)

```json
[{"text": "울쎄라 상담 예약해 주세요. 1월 15일 오후가 좋고 연락처는 010-0000-0000 이에요"}]
```

출력(글)

```text
울쎄라피 프라임 (Ultherapy Prime)
초음파로 피부 속을 보면서 고강도 집속 초음파(HIFU) 에너지를 SMAS층까지 전달하는 리프팅 시술입니다. 콜라겐 재생을 유도할 목적으로 합니다.
- 시술 시간: 60-90분
- 마취: 마취 크림 (30분)
- 회복: 즉시 일상 복귀 가능
- 주의사항: 시술 후 약간의 붓기, 홍조가 있을 수 있음 / 시술 부위에 따라 일시적 감각 이상 가능 / 임산부, 수유부는 시술 불가 / 시술 부위에 금속 임플란트가 있는 경우 상담 필요
- 자세한 안내: https://liv-clinic.net/ko/lifting/ulthera

가격은 이 창구에서 안내하지 않습니다. 가격 안내 페이지에서 확인해 주세요: https://liv-clinic.net/ko/pricing

이 창구는 상담 신청을 받거나 예약을 확정하지 않습니다. 지금 보낸 내용은 접수되지 않았습니다. 환자 본인이 아래 상담 페이지에서 직접 신청해 주세요. 이름과 연락처는 이 창구에 적지 마세요.
- 상담 신청 페이지: https://liv-clinic.net/ko/contact?treatment=ulthera
- 적는 내용: 이름, 연락처, 관심 시술(희망 날짜와 시간은 적지 않아도 됩니다). 제출하기 전에 본인이 개인정보 수집에 동의해야 합니다.
- 답변: 상담 신청 후 1영업일 안에 연락드립니다.
- 변경과 취소: 방문 하루 전까지 가능합니다.
- 전화: 02-797-2773
- 카카오톡 채널: https://pf.kakao.com/_hgFwn

일반 안내이며 진단이나 처방이 아닙니다. 결과와 부작용은 사람마다 다르고, 시술을 정하려면 전문의 상담이 필요합니다. 시술을 받은 뒤 불편한 증상이 있으면 병원(02-797-2773)에 바로 전화해 주세요.
```

출력(데이터)

```json
{
  "language": "ko",
  "pageLanguage": "ko",
  "answers": [
    {
      "skill": "treatment-info",
      "treatments": [
        {
          "id": "ulthera",
          "name": "울쎄라피 프라임 (Ultherapy Prime)",
          "summary": "초음파로 피부 속을 보면서 고강도 집속 초음파(HIFU) 에너지를 SMAS층까지 전달하는 리프팅 시술입니다. 콜라겐 재생을 유도할 목적으로 합니다.",
          "duration": "60-90분",
          "anesthesia": "마취 크림 (30분)",
          "recovery": "즉시 일상 복귀 가능",
          "cautions": [
            "시술 후 약간의 붓기, 홍조가 있을 수 있음",
            "시술 부위에 따라 일시적 감각 이상 가능",
            "임산부, 수유부는 시술 불가",
            "시술 부위에 금속 임플란트가 있는 경우 상담 필요"
          ],
          "url": "https://liv-clinic.net/ko/lifting/ulthera"
        }
      ],
      "pricingUrl": "https://liv-clinic.net/ko/pricing"
    },
    {
      "skill": "consultation-request",
      "submitted": false,
      "url": "https://liv-clinic.net/ko/contact?treatment=ulthera",
      "requiredFields": [
        "name",
        "phone",
        "treatment",
        "privacy consent by the patient"
      ],
      "phone": "02-797-2773",
      "reply": "상담 신청 후 1영업일 안에 연락드립니다.",
      "change": "방문 하루 전까지 가능합니다."
    }
  ],
  "notice": "일반 안내이며 진단이나 처방이 아닙니다. 결과와 부작용은 사람마다 다르고, 시술을 정하려면 전문의 상담이 필요합니다. 시술을 받은 뒤 불편한 증상이 있으면 병원(02-797-2773)에 바로 전화해 주세요.",
  "consultationUrl": "https://liv-clinic.net/ko/contact?treatment=ulthera"
}
```

## 5. 오류

| 경우 | 번호 |
|---|---|
| 깨진 JSON | -32700 |
| JSON-RPC 형식이 아님, 여러 요청 묶음 | -32600 |
| 없는 기능 | -32601 |
| 내용 없는 메시지 | -32602 |
| 없는 작업 조회 | -32001 |
| 스트리밍 요청 | -32004 |
| 글과 데이터가 아닌 것(그림, 파일) | -32005 |
| A2A 버전이 1.0이 아니거나 `A2A-Version`을 적지 않음(명세상 0.3으로 본다) | -32009 |

## 6. 점검

```bash
cd liv-clinic
npx vitest run src/lib/a2a
node scripts/a2a-check.mjs http://localhost:3021          # 로컬 빌드
node scripts/a2a-check.mjs                                # 운영
node scripts/a2a-check.mjs http://localhost:3021 --print  # 질문과 답을 모두 적는다
```

`a2a-check.mjs`는 Agent Card의 필수 항목과 캐시 헤더를 보고, 공식 SDK 클라이언트로 카드의 예시 질문을 모두 보내고, 답에 적힌 홈페이지 주소가 열리는지 확인한다.
