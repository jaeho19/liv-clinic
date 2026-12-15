# AI 검색 노출 측정 기록

계획서: `docs/superpowers/plans/2026-12-15-ai-search-visibility.md` Part D. 측정할 때마다 이 파일 아래에 표를 덧붙인다.

## 세는 법

- 답 본문에 「리브성형외과」가 그대로 나오면 1로 센다. 영어 질문은 "LIV Plastic Surgery", 일본어 질문은 「LIV美容クリニック」도 센다. 「리브성형외과의원」은 정식 이름이 들어 있으므로 센다.
- 「리브의원」은 다른 병원이다. 「리프티크피부과」 「리팅성형외과」 「리프성형외과」처럼 비슷한 이름은 세지 않고 "섞임" 칸에 적는다.
- 지도 카드나 근거 목록에만 이름이 보이고 답 본문에는 없으면 세지 않고 따로 적는다.
- 질문마다 세 번 묻는다. 칸의 `1/3`은 세 번 가운데 한 번 나왔다는 뜻이다.

## 고정 질문 10개

| 번호 | 질문 | 성격 |
|---|---|---|
| ① | 신사역 리프팅 잘하는 병원 추천 | 한국어 일반 |
| ② | 신사역 울쎄라 병원 추천 | 한국어 일반 |
| ③ | 압토스 실리프팅 잘하는 병원 추천 | 한국어 일반 |
| ④ | 신사역 성형외과 전문의가 직접 하는 실리프팅 병원 | 한국어 일반 |
| ⑤ | 울쎄라 써마지 차이 | 한국어 일반 |
| ⑥ | 덴서티 써마지 차이 | 한국어 일반 |
| ⑦ | 울쎄라 300샷 가격 | 한국어 일반 |
| ⑧ | 리브성형외과 어때 | 병원 이름 |
| ⑨ | ultherapy cost in seoul | 영어 |
| ⑩ | 韓国 ウルセラ 値段 新沙 クリニック おすすめ | 일본어 |

---

## 측정 1 — 2026-12-15 (배포 전 기준선)

Part A 코드를 운영에 올리기 전에 잰 값이다. 14:20~15:00(한국 시간)에 쟀다.

### 조건

| 대상 | 방법 | 상태 |
|---|---|---|
| 구글 AI 모드 | Chrome 확장으로 `google.com/search?udm=50&hl=ko&gl=kr&q=…`(⑨는 `hl=en&gl=us`, ⑩은 `hl=ja&gl=jp`). 답 길이가 4초 동안 변하지 않을 때까지 기다린 뒤 본문과 근거 링크의 도메인을 읽음 | 사용자 Chrome(구글 로그인 상태). 답 아래에 「맞춤설정 사용 중지해 보기」가 보였으므로 맞춤설정이 켜진 값이다 |
| ChatGPT | Aside CLI `aside exec --incognito`. 질문마다 새 대화, 웹 검색 켬 | 로그아웃. 화면에 모델 이름은 없고 응답 데이터에는 gpt-6-mini |
| 제미나이 | Aside CLI `aside exec --incognito`. 질문마다 새 대화 | 로그아웃. 「자동 모드」, 모델 이름 표시 없음 |

Aside의 시크릿 창은 CLI가 열지 못한다. `Aside.exe --incognito about:blank`로 창을 먼저 띄운 뒤 `--incognito`로 붙였다.

### 결과: 「리브성형외과」가 답 본문에 나온 횟수

| 질문 | 구글 AI 모드 | ChatGPT | 제미나이 |
|---|---|---|---|
| ① 신사역 리프팅 추천 | 0/3 | 0/3 | 0/3 |
| ② 신사역 울쎄라 추천 | 0/3 | 0/3 (지도 카드에만 1회) | 0/3 |
| ③ 압토스 실리프팅 추천 | 1/3 | 0/3 | 0/3 |
| ④ 전문의가 직접 하는 실리프팅 | 0/3 | 2/3 | 2/3 |
| ⑤ 울쎄라 써마지 차이 | 0/3 | 0/3 | 0/3 |
| ⑥ 덴서티 써마지 차이 | 0/3 | 0/3 | 0/3 |
| ⑦ 울쎄라 300샷 가격 | 0/3 | 0/3 | 0/3 |
| ⑧ 리브성형외과 어때 | 3/3 | 3/3 | 3/3 |
| ⑨ ultherapy cost in seoul | 0/3 | 0/3 | 0/3 |
| ⑩ 韓国 ウルセラ 値段 新沙 | 1/3 | 0/3 | 0/3 |
| 한국어 일반 7개 가운데 한 번이라도 나온 질문 | 1개(③) | 1개(④) | 1개(④) |
| 한국어 일반 21회 가운데 나온 횟수 | 1회 | 2회 | 2회 |

### 근거로 `liv-clinic.net`이 붙은 횟수

| 질문 | 구글 AI 모드 | ChatGPT | 제미나이 |
|---|---|---|---|
| ③ | 0/3 (이름이 나온 1회의 근거에는 instagram.com이 있었고 홈페이지는 없음) | 0/3 | 0/3 |
| ④ | 0/3 | 2/3 | 1/3 |
| ⑧ | 3/3 | 3/3 | 3/3 |
| ⑩ | 2/3 | 0/3 | 0/3 |
| 그 밖 | 0 | 0 | 0 |

### ⑧ 「리브성형외과 어때」 답에 나온 틀린 내용

| 대상 | 내용 | 횟수 |
|---|---|---|
| 구글 AI 모드 | 「전문의 2인이 진료」 「전문의 2인 체제」 「공공데이터 기준 전문의 2명(성형외과 1명, 가정의학과 1명)」. 지금 의료진은 김수영 대표원장 1명 | 3/3 (추가로 한 번 더 물었을 때도 「성형외과 전문의 2인이 상주」) |
| 구글 AI 모드 | 「시술 고객에게 2시간 무료 주차」(홈페이지의 옛 문구), 다른 회차에는 「건물 내 유료 주차장」 | 각 1회 |
| ChatGPT | 「천신혜 원장도 의료진으로 소개되어 있어」(2026-11-24 퇴직) | 1/3 |
| ChatGPT | 「병원 자체 공개 후기에는 4.8점, 17개 후기」 | 1/3 (맞는지 확인하지 않음) |
| 제미나이 | 「성형외과 전문의 2인이 상주」 | 1/3 |
| 제미나이 | 「과거 이촌동에서 운영하다 신사역으로 이전」 「전 이촌성형외과 원장」 | 3/3 (맞는지는 병원 확인 필요. 홈페이지 약력에는 「전) 이촌성형외과 대표원장」이 있음) |

맞게 나온 내용: 2025년 개원(구글 2/3), 신사역 4번 출구, 서초구 나루터로 80 자은빌딩 4층, 김수영 대표원장(성형외과 전문의), 전화 02-797-2773.

구글 AI 모드 ⑧의 근거 도메인은 liv-clinic.net, mediwelfare.net, babitalk.com, unni.app, pf.kakao.com, daangn.com, instagram.com이었다. 다른 병원 도메인(reevclinic.com)은 3회 모두 없었다. 본문에 「리브의원」 글자가 2회차와 3회차에 한 번씩 잡혔는데 앞뒤 문장은 읽지 못했다.

### 섞임(비슷한 이름)

| 질문 | 구글 AI 모드 | ChatGPT | 제미나이 |
|---|---|---|---|
| ① | 리프티크피부과의원 3/3, 리팅성형외과의원·리프성형외과 1/3 | 리프티크피부과의원 2/3, 리프톤피부과의원 1/3 | 리프티크피부과의원 3/3, 리프톤피부과 1/3 |
| ② | 리프티크피부과의원 3/3 | 리프티크피부과의원 1/3 | 리프티크피부과의원 3/3 |
| ③ | 없음 | 리프톤 피부과 1/3 | 리팅성형외과 부산점 1/3 |
| ④ | 리팅성형외과의원 3/3 | 루비성형외과(사진 설명) 1/3 | 리본성형외과의원 3/3, 리아성형외과의원 2/3 |
| ⑩ | リフティーク皮膚科 2/3 | リフティーク皮膚科 1/3 | リフティーク皮膚科 3/3 |

### 질문별로 답에 나온 병원과 근거

구글 AI 모드(회차마다 조금씩 달라 자주 나온 것만 적는다).

| 질문 | 병원 | 근거 도메인 |
|---|---|---|
| ① | 닥터스피부과의원, 리프톤피부과의원, 리프티크피부과의원(셋 다 3/3), 팽팽의원 3/3, 더신사의원, 벤자민피부과의원, 옵티마의원, 에이브의원, 밸런스랩성형외과의원 | eng.doctors365.co.kr, global.liftique.co.kr, liftonskin.com, pangpangclinic.com, modoodoc.com |
| ② | 닥터스피부과의원 3/3, 리프티크피부과의원 3/3, 뉴엘의원 3/3, 오아로피부과의원 2/3, 파인드피부과의원, 루비피부과의원, 벤자민피부과의원 | eng.doctors365.co.kr, global.liftique.co.kr, nuelclinic.com, oarods.co.kr |
| ③ | 더왈츠의원 3/3, 세예의원 3/3, 리앤영의원 3/3, 지유클리닉 3/3, 더안청담의원 2/3, 클리니크후즈후의원, 에디션성형외과, 강남헤라성형외과, **리브성형외과 1/3** | thewalts.co.kr, seyeclinic.com, gu.clinic, aanclinic.com, aptoskorea.co.kr |
| ④ | 리팅성형외과의원, 밸런스랩성형외과의원, 윌비성형외과의원, 글로비성형외과의원(넷 다 3/3), 무드온성형외과, 순플러스성형외과, 마크성형외과의원 | liting.co.kr, balancelab.kr, willbeps.com, glovips.com |
| ⑤ | 병원 추천 없음(출처 표시에 리프티크피부과의원, 유앤아이의원, 시크릿성형외과) | liftique.co.kr, unni.app, news.hidoc.co.kr, m.blog.naver.com, bsuni114.co.kr |
| ⑥ | 병원 추천 없음(출처 표시에 공드림피부과, 피어봄의원) | youtube.com, blog.naver.com, skinab.com |
| ⑦ | 병원 추천 없음(출처 표시에 리베리의원, 현대미학성형외과의원). 답은 「70만~150만 원」 | reberryclinic.com, modoodoc.com, yeoshin.co.kr, safedoc.io, beautystone1.com |
| ⑨ | Forena Clinic, Yaan Clinic, Lienjang Clinic, Cheongdam Oracle Clinic | jivaka.kr, forenaclinic.com, meclinic.net, enyaanclinic.com, cheongdamskinclinic.com |
| ⑩ | ドクターズ皮膚科, リフティーク皮膚科, リプトン皮膚科, **LIV美容クリニック 1/3**(「アクセスの良さと日本語サポートの安心感なら」) | konest.com, kanbinavi.jp, global.liftique.co.kr, mjskinclinic.com, liv-clinic.net 2/3 |

ChatGPT.

| 질문 | 병원 | 근거 도메인 |
|---|---|---|
| ① | 루비피부과의원 신사점 3/3, 팽팽의원 3/3, 신사디온의원 2/3, 리프티크피부과의원 2/3, 더힐피부과의원, 신사세레아의원, 레지움피부과 | liftique.co.kr, koreaclinicdirectory.com, unni.app, yeoshin.co.kr |
| ② | 신사세레아의원 2/3, 레지움피부과 2/3, 루비피부과의원 2/3, 신사디온의원 2/3, 닥터스피부과, 예피다의원 | koreaclinicdirectory.com, yeoshin.co.kr, sinsa.doctors365.co.kr |
| ③ | 더안청담의원 3/3, 삼성비앤에스의원 3/3, 저스트성형외과 2/3 | aanclinic.com, bnsclinic.co.kr, justprs.com |
| ④ | VA브이에이 성형외과·피부과 3/3, 아바성형외과의원 3/3, **리브성형외과 2/3**, 윌비성형외과 2/3 | vamedicalclinic.com, ava-ps.com, liv-clinic.net 2/3 |
| ⑤⑥⑦ | 병원 추천 없음 | sinsaskin.com, seoulview.kr, clinicmiso.co.kr, pubmed.ncbi.nlm.nih.gov, beautycoordi.ai, koreaclinicdirectory.com |
| ⑨ | DOCTORS Dermatology Sinsa, Lifton Dermatology Clinic, Forena Clinic Hongdae | seoulclinicindex.com, koreaclinicdirectory.com, glowlabguide.com |
| ⑩ | 新沙セレア医院, 新沙ディオン医院, リフティーク皮膚科 | seoulclinicindex.com, koreaclinicdirectory.com |

3회차의 ③과 ④에서는 검색 결과 안에 liv-clinic.net과 「리브성형외과의원」이 잡혔지만 답에는 쓰이지 않았다.

제미나이.

| 질문 | 병원 | 근거 도메인 |
|---|---|---|
| ① | 리프티크피부과의원 3/3, 닥터스피부과 2/3, 더힐피부과의원 2/3, 신사인피부과 2/3, 레지움피부과성형외과 2/3 | liftique.co.kr, pindderma.com, sinsain.com |
| ② | 닥터스피부과 신사본점 3/3, 리프티크피부과의원 3/3, 벨로의원 3/3 | liftique.co.kr, sinsa.doctors365.co.kr, belloclinic.com, yeoshin.co.kr |
| ③ | 더안청담의원 3/3, 더왈츠의원 3/3, 세예의원 3/3, 지유클리닉 2/3, 클리니크후즈후의원 2/3 | thewalts.co.kr, aanclinic.com, gu.clinic |
| ④ | 마크성형외과의원 3/3, 리본성형외과의원 3/3, **리브성형외과 2/3**(한 번은 표의 첫 줄), 리아성형외과의원 2/3, 이미지업성형외과 2/3 | marqps.com, imageup.co.kr, rea-ps.com, liv-clinic.net 1/3 |
| ⑤⑥⑦ | 답 본문에 병원 추천 없음 | gruni114.co.kr, liftique.co.kr, ozheannetwork.com, reberryclinic.com, modoodoc.com |
| ⑨ | 병원 추천 없음 | jivaka.kr, cheongdamskinclinic.com, seouldermatology.clinic |
| ⑩ | リフティーク皮膚科 3/3, プラチナムクリニック 2/3, ザ・シンサクリニック 2/3 | global.liftique.co.kr, minfor.jp, ameblo.jp |

### 12월 15일 오전 값과 견주기

| 항목 | 오전(계획서) | 이번 |
|---|---|---|
| 구글 AI 모드, 한국어 일반 7개 | 0개 | 1개(③에서 1/3) |
| 구글 AI 모드 ⑧ | 3/3, 의료진 수 오류 1회, 리브의원 강남 링크 1회 | 3/3, 의료진 수 오류 3회, 리브의원 링크 0회 |
| 구글 AI 모드 ⑨ / ⑩ | 0/1, 1/1 | 0/3, 1/3 |
| ChatGPT·제미나이 | 기준선 없음(개인화가 섞임) | 로그아웃 상태로 처음 잼 |

오전 값은 질문마다 한 번씩만 물은 것도 있어 세 번씩 물은 이번 값을 기준선으로 쓴다.

### 그 밖의 측정

| 번호 | 무엇 | 이번에 잰 값 |
|---|---|---|
| M6 | 통과 조건(`node ai-search-acceptance.mjs`, 운영 사이트) | 17/82 — A0 5/10, A1 1/18, A2 0/4, A3 2/8, A4 0/4, A5 0/16, A6 0/2, A7 1/5, A8 7/14, A9 1/1 |
| M3 네이버 AI 브리핑, M4·M5 서치 콘솔, M8 후기 수와 네이버 `site:`, M9 빙 웹마스터 | 이번에 다시 재지 않았다. 12월 15일 오전 값은 계획서 Part D 표에 있다 |
| M7 AI 로봇 방문 | 아직 없음(Task 11 뒤) |

### 원자료

- ChatGPT·제미나이 회차별 답 정리: `output/ai-search-plan-2026-12/baseline-2026-12-15/`(`chatgpt-r1~r3.txt`, `gemini-r1~r3.txt`). git에는 넣지 않는다.
- 구글 AI 모드는 화면에서 읽은 값을 이 문서에 바로 옮겼다. 답 전문은 저장하지 않았다.

## 배포 기록 — 2026-12-15

| 무엇 | 결과 |
|---|---|
| Part A 운영 배포 | master `f94bb91`, 15:17(한국 시간) 게시, 배포 89초 |
| 통과 조건(운영) | 82/82 — 배포 전 17/82 |
| 053 운영 DB 적용 | 15:15쯤 적용. 표 `ai_bot_hits`(RLS 켬, 정책 없음)와 함수 `log_ai_bot_hit` |
| IndexNow | 사이트맵 654개 주소 제출, HTTP 200 접수 |
| 네이버 서치어드바이저 「웹 페이지 수집 요청」 | 10건 접수(15:19~15:20): `/ko`, `/ko/about/facts`, `/ko/pricing`, `/ko/guides`, 칼럼 6편 |
| 구글 서치 콘솔 | `/ko/about/facts` 색인 생성 요청 접수(요청 전 상태: Google에 알려지지 않은 URL) |
| AI·검색 로봇 방문 기록(M7) | 배포 뒤 몇 분 만에 Bingbot 76회(74개 경로), Amazonbot 2, Googlebot 1(`/ko/about/facts`), meta-externalagent 1 |

## 다음 측정

2027-01-12, 2027-03-09. 같은 질문, 같은 방법으로 세 번씩 묻고 이 아래에 「측정 2」「측정 3」으로 덧붙인다.
