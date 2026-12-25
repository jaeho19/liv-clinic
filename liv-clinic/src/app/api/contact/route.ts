import { NextRequest, NextResponse, after } from 'next/server';
import { createAdminClient } from '@/lib/supabase-admin';
import { z } from 'zod';
import { pickUtmFields } from '@/lib/utm';
import { importConsultationToInflow, localeFromRequestParts } from '@/lib/inflow/consultationImport';
import { LOCALES } from '@/i18n/routing';
import { adConsentColumns, isMissingColumnError } from '@/lib/crm/consent';
import { syncConsultationToCrm } from '@/lib/crm/inbox';
import type { Database } from '@/types/supabase';

type ConsultationInsert = Database['public']['Tables']['consultation_requests']['Insert'];

// 시술 옵션 매핑
const treatmentLabels: Record<string, string> = {
  'lifting-ulthera': '울쎄라피 프라임',
  'lifting-thermage': '써마지 FLX',
  'lifting-density': '덴서티',
  'lifting-shurink': '슈링크',
  'lifting-thread': '실리프팅',
  'antiaging-botox': '보톡스',
  'antiaging-filler': '필러',
  'antiaging-skinbooster': '스킨부스터',
  'laser': '레이저',
  'other': '기타 / 상담 후 결정',
};

// 서버측 입력 검증 (클라이언트 zod만 신뢰하지 않음). 기존 required/optional 의미 보존 + 길이 상한.
const contactFormSchema = z.object({
  name: z.string().min(1, '필수 항목을 입력해주세요.').max(50),
  phone: z.string().min(1, '필수 항목을 입력해주세요.').max(30),
  email: z.string().max(100).nullish(),
  treatment: z.string().min(1, '필수 항목을 입력해주세요.').max(100),
  preferredDate: z.string().max(50).nullish(),
  preferredTime: z.string().max(50).nullish(),
  message: z.string().max(2000).nullish(),
  // 개인정보 수집 동의 — 필수. 거절한 신청은 받지 않는다. 옛 화면은 보내지 않는다(받되 false 로 남긴다)
  agreePrivacy: z.literal(true, '개인정보 수집 및 이용에 동의해주세요.').nullish(),
  // 광고성 정보 수신 동의 — 선택 항목. 옛 화면은 보내지 않는다
  agreeMarketing: z.boolean().nullish(),
});

export async function POST(request: NextRequest) {
  try {
    // 깨진 JSON 은 아래 검증에서 400 이 된다 — 해석 오류 문구에 보낸 내용이 섞여 로그에 남지 않게 여기서 거른다
    const body = await request.json().catch(() => null);

    const parsed = contactFormSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || '필수 항목을 입력해주세요.' },
        { status: 400 }
      );
    }
    const { name, phone, email, treatment, preferredDate, preferredTime, message, agreePrivacy, agreeMarketing } = parsed.data;

    const treatmentLabel = treatmentLabels[treatment] || treatment;

    // 신청한 페이지의 언어 — 유입 통계(국내/해외)와 리브 CRM 전달함에 쓴다
    const locale = localeFromRequestParts(request.headers.get('referer'), null, LOCALES);

    // Supabase에 상담 데이터 저장
    const admin = createAdminClient();
    const row: ConsultationInsert = {
      name,
      phone,
      email: email || '',
      treatment_type: treatmentLabel,
      preferred_date: preferredDate || '',
      preferred_time: preferredTime || '',
      message: message || '',
      agree_privacy: agreePrivacy === true,
      status: 'pending',
      source: 'website',
      // 세션 첫 터치 UTM (없으면 null)
      ...pickUtmFields(body),
    };
    const save = (values: ConsultationInsert) =>
      admin.from('consultation_requests').insert(values).select('id, created_at').single();
    // 광고 수신 동의(선택)와 페이지 언어 — 049 의 칸. 아직 없는 DB 면 빼고 다시 저장한다(신청은 잃지 않는다)
    let saved = await save({
      ...row,
      ...adConsentColumns(agreeMarketing, new Date()),
      ...(locale ? { page_locale: locale } : {}),
    });
    if (saved.error && isMissingColumnError(saved.error)) saved = await save(row);
    const { data, error: dbError } = saved;

    if (dbError || !data) {
      // 오류 설명에는 저장하려던 이름과 연락처가 들어올 수 있다 — 코드만 남긴다
      console.error('Supabase insert error:', dbError?.code || 'unknown');
      return NextResponse.json(
        { error: '상담 신청 저장에 실패했습니다.' },
        { status: 500 }
      );
    }

    // 유입 통계 자동 연동 — 백그라운드 처리 (실패해도 폼 흐름 영향 없음)
    {
      after(() =>
        importConsultationToInflow(
          admin,
          {
            id: data.id,
            created_at: data.created_at,
            name,
            phone,
            email: email ?? null,
            treatment_type: treatmentLabel,
            source: 'website',
          },
          { formType: 'contact', locale, utm: pickUtmFields(body) }
        )
      );
      // 리브 CRM 전달함 — CRM_INBOX=on 일 때만. 실패해도 운영 작업의 다시 훑기가 채운다
      after(() => syncConsultationToCrm(admin, data.id));
    }

    // Resend 이메일 발송 (키가 설정된 경우에만)
    if (process.env.RESEND_API_KEY) {
      try {
        const { Resend } = await import('resend');
        const resend = new Resend(process.env.RESEND_API_KEY);

        const formattedDate = preferredDate || '미정';
        const formattedTime = preferredTime || '미정';

        // 사용자 입력을 이메일 HTML 본문에 넣기 전 escape (HTML 인젝션 방지)
        const esc = (s: string) =>
          String(s)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');

        await resend.emails.send({
          from: 'LIV 상담예약 <noreply@livps.co.kr>',
          to: [process.env.CLINIC_EMAIL || 'info@livps.co.kr'],
          subject: `[상담예약] ${name}님 - ${treatmentLabel}`,
          html: `
            <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto;">
              <h2 style="color: #b4988d;">새로운 상담 예약</h2>
              <p><strong>이름:</strong> ${esc(name)}</p>
              <p><strong>연락처:</strong> ${esc(phone)}</p>
              <p><strong>이메일:</strong> ${esc(email || '-')}</p>
              <p><strong>관심 시술:</strong> ${esc(treatmentLabel)}</p>
              <p><strong>희망 날짜:</strong> ${esc(formattedDate)}</p>
              <p><strong>희망 시간:</strong> ${esc(formattedTime)}</p>
              ${message ? `<p><strong>문의 내용:</strong> ${esc(message)}</p>` : ''}
            </div>
          `,
        });
      } catch (emailError) {
        console.error('Email send error (non-critical):', emailError);
      }
    }

    return NextResponse.json(
      { success: true, message: '상담 예약이 접수되었습니다.', data: { id: data.id } },
      { status: 200 }
    );
  } catch (error) {
    console.error('Contact form error:', error);
    return NextResponse.json(
      { error: '서버 오류가 발생했습니다.' },
      { status: 500 }
    );
  }
}
