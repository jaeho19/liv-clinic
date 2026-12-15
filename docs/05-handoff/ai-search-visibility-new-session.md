# AI 검색 노출 개선 — 새 창에서 시작하는 법

2026-12-15에 진단과 계획을 끝냈다. 구현은 새 창에서 한다. 아래 「붙여넣을 문구」를 새 창 첫 메시지로 넣으면 된다.

## 새 창을 열기 전에 준비할 것

| 무엇 | 왜 | 없으면 |
|---|---|---|
| Aside 브라우저의 **빙 웹마스터** 로그인 유지(12월 15일 개인 계정으로 로그인함, 3개월 AI 인용 195건을 읽음) | 달마다 AI 인용 실적을 읽는다 | 빙 측정만 건너뛴다 |
| Aside 브라우저의 **네이버** 로그인 유지(플레이스 계정. 12월 15일에 서치어드바이저 등록, 소유 확인, 사이트맵 제출까지 끝냄) | 배포 뒤 「웹 페이지 수집 요청」과 2주 뒤 수집 수치 확인 | 그 확인만 뒤로 미룬다 |
| 주차 안내의 「시술 고객 2시간 무료」를 빼도 되는지 | 받은 주차 문안(D8)에 이 말이 없다 | 뺀다 |
| 힐로웨이브 글자판 페이지(`hilowave-v2`)를 어떻게 둘지 | 본 페이지와 내용이 겹친다 | 본 페이지를 대표 주소로 지정한다 |

## 붙여넣을 문구

```
리브성형외과 홈페이지의 AI 검색 노출 개선을 실행하려고 해. 진단과 계획은 2026-12-15에 끝났어.

먼저 읽을 것
1. 실행 계획서: docs/superpowers/plans/2026-12-15-ai-search-visibility.md (Global Constraints와 「정해진 것」 D1~D9, 「받아야 하는 것」 Q1~Q4 포함)
2. 새 창 안내: docs/05-handoff/ai-search-visibility-new-session.md
3. 메모리: ai-search-visibility-plan-2026-12, liv-name-not-reev-clinic, aside-cli-for-logged-in-checks, liv-naver-accounts, liv-i18n-file-quirks, dev-machine-tls-proxy
4. 근거 문서(읽기만): https://claude.ai/artifact/TWzXwyZkXUa9M25qfWevag

할 일
- 계획서 Part A의 Task 0부터 순서대로 진행해줘. Task 10(네이버 서치어드바이저)은 Step 4까지 이미 끝났어. 과제마다 테스트를 먼저 쓰고, 끝나면 루트의 ai-search-acceptance.mjs에서 그 과제 묶음이 전부 PASS인지 확인하고 커밋해.
- Task 0에서 배포 전 기준선을 먼저 재줘: 구글 AI 모드 고정 질문 10개(Chrome 확장), ChatGPT·제미나이는 Aside를 로그아웃 창(--incognito)으로. 결과는 docs/04-report/features/ai-search-visibility.measure.md에.
- 답에 나왔는지는 「리브성형외과」라는 이름이 그대로 나온 경우만 세. 「리브의원」은 다른 병원이야.

지킬 것
- 번역 JSON에는 키를 추가·삭제하지 말고 값만, scripts/_i18n-work의 스크립트로 고쳐.
- 의료 내용을 새로 만들지 마. 사이트에 이미 있는 값만 써.
- master 머지·푸시, 운영 DB 쓰기(053), Netlify 환경변수 변경은 나한테 먼저 물어봐.
- 로그인이 필요한 화면은 Aside CLI로 읽고, 비밀번호와 보안문자는 넣지 마. 필요하면 페이지를 띄워 주고 나한테 알려줘.

Q1~Q4는 계획서의 기본값대로 해줘(2시간 무료 문구는 뺌, hilowave-v2는 본 페이지를 대표 주소로, 울쎄라 시술 주기 문장은 그대로). 바꿀 게 있으면 내가 말할게.
```

## 진행 순서(한눈에)

1. Part A Task 0~9, 11: 코드. 브랜치 `feature/ai-search-ko`. 로컬 확인까지 끝나면 캡처와 점검표를 받고 머지·푸시를 승인한다.
2. Task 10: 12월 15일에 소유 확인과 사이트맵 제출까지 끝났다. 남은 것은 배포 뒤 수집 요청과 2주 뒤 확인.
3. Task 12: 배포와 운영 확인, IndexNow.
4. Part B: 칼럼 주 2편(12월 21일 주부터 6주). 병원이 드라이브에 올리면 옮겨 배포한다. 같은 주제를 병원 네이버 블로그에도 따로 쓴다.
5. Part C: 구글 비즈니스 프로필, 후기 요청 안내, 모두닥·강남언니 등 정보 고치기, 유튜브.
6. Part D: 2027-01-12, 2027-03-09에 다시 잰다.

## 지금 상태(2026-12-15)

- 통과 조건: 운영 사이트 17/82(`NODE_TLS_REJECT_UNAUTHORIZED=0 node ai-search-acceptance.mjs`).
- 미리 만들어 둔 파일(미커밋): `ai-search-acceptance.mjs`, `liv-clinic/scripts/_i18n-work/value-edits.ai-search-names.json`(22건), `value-edits.ai-search-year.json`(22건). 수정 목록 44건은 메시지 파일과 일치 횟수를 확인했다.
- 코드는 아직 한 줄도 바꾸지 않았다. 계획서의 코드는 미리 돌려 본 것이 아니다. 과제마다 테스트와 통과 조건으로 확인한다.
- 측정 도구와 캡처 원본: `output/ai-search-plan-2026-12/`.
