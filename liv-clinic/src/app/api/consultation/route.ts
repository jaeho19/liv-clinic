import { NextRequest, NextResponse, after } from 'next/server';
import { createAdminClient } from '@/lib/supabase-admin';
import { consultationFormSchema } from '@/types/consultation';
import type { ConsultationResponse } from '@/types/consultation';
import { hashInquiryPassword } from '@/lib/inquiryPassword';
import { pickUtmFields } from '@/lib/utm';
import { importConsultationToInflow, localeFromRequestParts } from '@/lib/inflow/consultationImport';
import { LOCALES } from '@/i18n/routing';
import { adConsentColumns, isMissingColumnError } from '@/lib/crm/consent';
import { syncConsultationToCrm } from '@/lib/crm/inbox';
import type { Database } from '@/types/supabase';

type ConsultationInsert = Database['public']['Tables']['consultation_requests']['Insert'];

export async function POST(request: NextRequest) {
  try {
    // 요청 본문 파싱
    // 깨진 JSON 은 아래 검증에서 400 이 된다 — 해석 오류 문구에 보낸 내용이 섞여 로그에 남지 않게 여기서 거른다
    const body = await request.json().catch(() => null);

    // Zod 스키마로 검증
    const validationResult = consultationFormSchema.safeParse(body);

    if (!validationResult.success) {
      const firstError = validationResult.error.issues[0];
      return NextResponse.json<ConsultationResponse>(
        {
          success: false,
          message: '입력 데이터가 올바르지 않습니다',
          error: firstError?.message || '유효성 검사 실패',
        },
        { status: 400 }
      );
    }

    const { name, password, phone, treatment, agreePrivacy, agreeMarketing, email, country, preferredDate, preferredTime } =
      validationResult.data;

    // 개인정보 동의 확인
    if (!agreePrivacy) {
      return NextResponse.json<ConsultationResponse>(
        {
          success: false,
          message: '개인정보 수집 및 이용에 동의해주세요',
          error: 'Privacy agreement is required',
        },
        { status: 400 }
      );
    }

    // 신청한 페이지의 언어 — 유입 통계(국내/해외)와 리브 CRM 전달함에 쓴다
    const locale = localeFromRequestParts(request.headers.get('referer'), null, LOCALES);

    // Supabase에 데이터 저장 (admin client로 RLS 우회)
    const admin = createAdminClient();
    const row: ConsultationInsert = {
      name,
      phone,
      treatment_type: treatment,
      agree_privacy: agreePrivacy,
      status: 'pending',
      source: 'consultation-form',
      // 고객 본인 조회용 비밀번호 — 해시로만 저장(평문 저장 안 함)
      password: password ? hashInquiryPassword(password) : null,
      // 희망 상담 일시 — 기존 컬럼에 매핑
      preferred_date: preferredDate || null,
      preferred_time: preferredTime || null,
      // 이메일은 email 칸에도 둔다(리브 CRM 전달함). 국가는 전용 칸이 없어 message 에 이메일과 함께 접어 보관
      email: email || null,
      message:
        [email && `Email: ${email}`, country && `Country: ${country}`].filter(Boolean).join(' / ') || null,
      // 세션 첫 터치 UTM (없으면 null — 저장 실패 사유가 되지 않는 부가 필드)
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
    const { data, error } = saved;

    if (error || !data) {
      // 오류 설명에는 저장하려던 이름과 연락처가 들어올 수 있다 — 코드만 남긴다
      console.error('Supabase insert error:', error?.code || 'unknown');
      return NextResponse.json<ConsultationResponse>(
        {
          success: false,
          message: '상담 신청 저장에 실패했습니다',
          error: 'Internal error',
        },
        { status: 500 }
      );
    }

    // 유입 통계 자동 연동 — 응답과 무관하게 백그라운드 처리 (실패해도 폼 흐름 영향 없음)
    after(() =>
      importConsultationToInflow(
        admin,
        {
          id: data.id,
          created_at: data.created_at,
          name,
          phone,
          email: email ?? null,
          treatment_type: treatment,
          source: 'consultation-form',
        },
        { formType: 'consultation', locale, utm: pickUtmFields(body) }
      )
    );
    // 리브 CRM 전달함 — CRM_INBOX=on 일 때만. 실패해도 운영 작업의 다시 훑기가 채운다
    after(() => syncConsultationToCrm(admin, data.id));

    // 성공 응답
    return NextResponse.json<ConsultationResponse>(
      {
        success: true,
        message: '상담 신청이 완료되었습니다',
        data: {
          id: data.id,
          created_at: data.created_at,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('Consultation API error:', error);
    return NextResponse.json<ConsultationResponse>(
      {
        success: false,
        message: '서버 오류가 발생했습니다',
        error: 'Internal error',
      },
      { status: 500 }
    );
  }
}

// OPTIONS 메서드 (CORS preflight)
export async function OPTIONS() {
  return NextResponse.json(
    {},
    {
      status: 200,
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type',
      },
    }
  );
}
