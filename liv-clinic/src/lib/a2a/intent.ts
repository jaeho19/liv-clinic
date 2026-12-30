/**
 * A2A 로 들어온 글에서 무엇을 묻는지 고른다 — 스킬, 시술, 언어. AI 모델을 쓰지 않고 낱말로만 본다.
 * 받은 글은 여기서 쓰고 버린다. 답변에 되돌려 적거나 로그에 남기지 않는다.
 */
import { LOCALES, type Locale } from '@/i18n/routing';
import { TREATMENT_PAGES, type TreatmentPage, type TreatmentPageId } from '@/lib/treatmentPages';

export const SKILL_IDS = ['clinic-info', 'treatment-info', 'consultation-request'] as const;
export type SkillId = (typeof SKILL_IDS)[number];

export interface AgentRequest {
  skills: SkillId[];
  treatments: TreatmentPage[];
  /** 답변의 페이지 링크에 쓰는 언어 */
  pageLanguage: Locale;
}

/** 낱말을 찾는 데는 앞부분이면 충분하다. 긴 글로 서버를 붙잡지 못하게 한다 */
const MAX_TEXT = 2000;

/** 홈페이지 11개 언어의 이름과 자주 쓰는 다른 표기 */
const TREATMENT_NAMES: Record<TreatmentPageId, RegExp> = {
  ulthera: /울[쎄쎼세테]라|율쎄라|ulthera|ウルセラ|超声刀|音波拉[提皮]|อัลเทอราพี|ультерапи/i,
  thermage: /[써서]마지|thermage|サーマ(?:クール|ジ)|热玛吉|熱瑪吉|[鳳凤]凰[電电]波|เทอร์มาจ|термаж|nhiệt flx|ثيرماج/i,
  density: /덴[서써]티|\bdensity\b|デンシティ/i,
  // 「온다」는 「친구가 온다」처럼 흔한 말이라 시술을 가리키는 자리에서만 본다
  onda: /(?:^|[,.·?!/]\s*)온다|온다\s*(?:리프팅|시술|쿨웨이브|레이저|상담|예약|가격|마취|회복|효과|부작용|주의|통증)|온다(?:가|는|란|를)?\s*(?:뭐|무엇|어떤|알려|설명|궁금)|\bonda\b|オンダ/i,
  shurink: /[슈쉬]링크|shurink|シュリンク/i,
  thread: /실\s*리프팅|thread\s*lift|糸リフト|[线線]雕|埋[线線]|nâng sợi chỉ|ร้อยไหม|нитев|căng chỉ|lifting par fils|fils tenseurs|утсан лифт|شدّ? بالخيوط/i,
  aptos: /압토[스즈]|아프토스|나미카|aptos|namica|アプトス|аптос|أبتوس/i,
  botox: /보톡스|톡신|botox|botulinum|ボトックス|肉毒|โบท็อกซ์|ботокс|بوتوكس/i,
  filler: /필러|\bfillers?\b|フィラー|玻尿酸|acide hyaluronique|chất làm đầy|ฟิลเลอร์|филлер|فيلر/i,
  skinbooster: /스킨\s*부스터|리쥬란|쥬베룩|리투오|리바이브|skin\s*booster|rejuran|juvelook|スキンブースター|水光[针針]|tăng cường da|tiêm dưỡng da|บูสเตอร์ผิว|สกินบูสเตอร์|усилитель кожи|скин\s*бустер|حقن البشرة/i,
  skincare: /스킨\s*케어|물톡스|플라필|울블랑|ulblanc|skin\s*care|スキンケア|皮[肤膚]管理|chăm sóc da|ดูแลผิว|уход за кожей|soins de la peau|арьс арчилгаа|العناية بالبشرة/i,
  hilowave: /힐로\s*우?\s*웨이브|hilo\s*wave/i,
  pigmentation: /색소\s*(?:치료|레이저)|(?:기미|잡티)\s*(?:레이저|치료|제거)|피콜로|pigmentation|色素治[疗療]|sắc tố|เม็ดสี|ผิวคล้ำ|пигментац|التصبغات/i,
  vascular: /(?:혈관|홍조)\s*(?:치료|레이저)|vascular\s*(?:laser|treatment)|血管治[疗療]|mạch máu|หลอดเลือด|сосудист|лечение сосудов|traitement vasculaire|судасны|الوعائي/i,
  skintone: /피부\s*결|레이저\s*토닝|skin\s*(?:tone|texture)|肌質|[肤膚][质質]改善|kết cấu da|เนื้อผิว|текстура кожи|texture de la peau|арьсны бүтэц|ملمس البشرة/i,
  'hair-removal': /제모|hair\s*removal|脱毛|脫毛|triệt lông|กำจัดขน|эпиляц|épilation|үс арилгах|إزالة الشعر/i,
};

/** 시술 이름 없이 시술 · 증상 · 진단 · 처방 · 가격을 묻는 말. 시술을 골라 주지 않고 목록과 상담 안내로 답한다 */
const TREATMENT_WORDS =
  /시술|치료|리프팅|레이저|주사|수술|토닝|기미|잡티|색소|주름|모공|홍조|흉터|여드름|탄력|처[짐져졌진]|진단|처방|추천|부작용|통증|마취|회복|가격|비용|얼마|할인|이벤트|treatment|procedure|\blift|laser|diagnos|prescri|recommend|side effect|downtime|price|cost|how much|discount|surgery|wrinkle|melasma|acne|\bscars?\b|\bpores?\b|sagging|施術|治療|治疗|料金|[价價]格|費用|费用|ราคา|\bgiá\b|цен[аы]|стоимост|\bprix\b|\btarif|үнэ|سعر|علاج/i;

const CLINIC_WORDS =
  /위치|주소|오시는|찾아\s*가|어디(?:에\s*있|예요|인가|로\s*가|죠|야)|지하철|교통|진료\s*시간|진료\s*(?:하|해|보)|공휴일|[토일]요일|영업|운영\s*시간|휴진|휴무|몇\s*시|(?<![\d한두세네몇]\s?)주차|전화\s*번호|언어|통역|(?<!주)의사|원장|의료진|신사역|\bhours\b|\bopen(?:ing)?\b|\bclos(?:e|ed|ing)\b|address|locat(?:ion|ed)|directions|parking|phone number|languages?\b|interpret|doctor|surgeon|sinsa|どこ|営業|診療時間|住所|場所|アクセス|駐車|地址|位置|在哪|哪[里裡]|[几幾][点點]|营业|營業|停车|停車|医生|醫[生師]|địa chỉ|ở đâu|giờ (?:làm|mở)|đỗ xe|ที่อยู่|ที่ไหน|เวลาทำการ|ที่จอดรถ|адрес|находит|часы работы|парковк|\badresse\b|horaires|хаяг|хаана|зогсоол|عنوان|أين|ساعات العمل|موقف/i;

const CONSULT_WORDS =
  /상담|예약|신청|문의|consult|\bcontact\b|appointment|\bbook(?:ing)?\b|reserv|réserv|予約|相談|カウンセリング|[预預][约約]|咨询|諮詢|面诊|tư vấn|đặt lịch|ปรึกษา|นัด|จอง|консультац|записаться|rendez-vous|зөвлөгөө|цаг ав|استشار|حجز|موعد/i;

/** 전화번호나 이메일. 날짜(2027-01-15 14:00)는 걸리지 않는다 */
const CONTACT_DETAILS = /(?<!\d)0\d{1,2}[\s.-]?\d{3,4}[\s.-]?\d{4}(?!\d)|\+\d{1,3}[\s.-]?\d[\d\s.-]{6,14}\d|[\w.+-]{1,64}@[\w-]{1,63}\.\w/;

export function matchTreatments(text: string): TreatmentPage[] {
  return TREATMENT_PAGES.filter((page) => TREATMENT_NAMES[page.id].test(text));
}

/** 번체에만 있는 흔한 글자. 하나라도 있으면 번체로 본다 */
const TRADITIONAL = /[請問營業時間預約診療價錢嗎這個醫師電話資訊開門關於療術]/;
const SIMPLIFIED = /[请问营业时间预约诊疗价钱吗这个医师电话资讯开门关于]/;

function detectLanguage(text: string): Locale {
  if (/[가-힣]/.test(text)) return 'ko';
  if (/[ぁ-ゖァ-ヺ]/.test(text)) return 'ja';
  if (/[\u0E00-\u0E7F]/.test(text)) return 'th';
  if (/[\u0600-\u06FF]/.test(text)) return 'ar';
  if (/[өүӨҮ]/.test(text)) return 'mn';
  if (/[\u0400-\u04FF]/.test(text)) return 'ru';
  if (/[\u4E00-\u9FFF]/.test(text)) return TRADITIONAL.test(text.replace(new RegExp(SIMPLIFIED, 'g'), '')) ? 'zh-TW' : 'zh';
  if (/[ăđơưạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹ]/i.test(text)) return 'vi';
  return 'en';
}

/** texts: 글 조각, data: 구조화된 조각({ skill, treatment, language }). 모르는 값은 무시한다 */
export function readRequest(texts: readonly string[], data: readonly unknown[]): AgentRequest {
  const text = texts.join('\n').slice(0, MAX_TEXT).normalize('NFC');
  const given: Record<string, unknown> = Object.assign({}, ...data.filter((part) => part !== null && typeof part === 'object' && !Array.isArray(part)));

  const asked = typeof given.treatment === 'string' ? given.treatment.slice(0, 100) : '';
  const byId = TREATMENT_PAGES.filter((page) => page.id === asked);
  const treatments = byId.length > 0 ? byId : asked ? matchTreatments(asked) : matchTreatments(text);

  const skill = SKILL_IDS.find((id) => id === given.skill);
  const contactGiven = CONTACT_DETAILS.test(text);
  const wants: Record<SkillId, boolean> = {
    'clinic-info': CLINIC_WORDS.test(text),
    'treatment-info': treatments.length > 0 || TREATMENT_WORDS.test(text),
    'consultation-request': CONSULT_WORDS.test(text) || contactGiven,
  };

  return {
    skills: skill ? [skill] : SKILL_IDS.filter((id) => wants[id]),
    treatments,
    pageLanguage: LOCALES.find((locale) => locale === given.language) ?? detectLanguage(text),
  };
}
