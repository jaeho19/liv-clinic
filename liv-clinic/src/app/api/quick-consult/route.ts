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

// 빠른 상담 폼 스키마 (간소화)
const quickConsultSchema = z.object({
  name: z
    .string()
    .min(1, '성함을 입력해주세요')
    .max(50, '성함은 50자 이하로 입력해주세요'),
  phone: z
    .string()
    .trim()
    // 국내·해외 번호 모두 허용: 선택적 '+' 뒤 7~20자(숫자/공백/하이픈/괄호/점)
    .regex(/^\+?[\d\s().-]{7,20}$/, '올바른 연락처를 입력해주세요')
    // 실제 숫자 최소 7개 sanity check
    .refine((val) => (val.match(/\d/g)?.length ?? 0) >= 7, '올바른 연락처를 입력해주세요'),
  agreePrivacy: z
    .boolean()
    .refine((val) => val === true, {
      message: '개인정보 수집 및 이용에 동의해주세요',
    }),
  source: z.string().optional(), // 어느 페이지에서 신청했는지
  // 광고성 정보 수신 동의 — 선택 항목. 옛 화면은 보내지 않는다
  agreeMarketing: z.boolean().optional(),
});

export interface QuickConsultResponse {
  success: boolean;
  message: string;
  data?: {
    id: string;
    created_at: string;
  };
  error?: string;
}

export async function POST(request: NextRequest) {
  try {
    // 깨진 JSON 은 아래 검증에서 400 이 된다 — 해석 오류 문구에 보낸 내용이 섞여 로그에 남지 않게 여기서 거른다
    const body = await request.json().catch(() => null);

    // Zod 스키마로 검증
    const validationResult = quickConsultSchema.safeParse(body);

    if (!validationResult.success) {
      const firstError = validationResult.error.issues[0];
      return NextResponse.json<QuickConsultResponse>(
        {
          success: false,
          message: '입력 데이터가 올바르지 않습니다',
          error: firstError?.message || '유효성 검사 실패',
        },
        { status: 400 }
      );
    }

    const { name, phone, agreePrivacy, source, agreeMarketing } = validationResult.data;

    // 저장 정규화: 공백·하이픈·괄호·점 제거 (국내번호는 기존과 동일한 숫자열, 해외번호는 '+' 보존)
    const cleanPhone = phone.trim().replace(/[\s().-]/g, '');

    // 신청한 페이지의 언어 — 유입 통계(국내/해외)와 리브 CRM 전달함에 쓴다
    const sourcePath = source && source.startsWith('/') ? source : null;
    const locale = localeFromRequestParts(request.headers.get('referer'), sourcePath, LOCALES);

    // consultation_requests 테이블에 통합 저장 (admin client로 RLS 우회)
    const admin = createAdminClient();
    const row: ConsultationInsert = {
      name,
      phone: cleanPhone,
      treatment_type: '빠른 상담',
      agree_privacy: agreePrivacy,
      source: source || 'quick-bar',
      status: 'pending',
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
    const { data, error } = saved;

    if (error || !data) {
      // 오류 설명에는 저장하려던 이름과 연락처가 들어올 수 있다 — 코드만 남긴다
      console.error('Supabase insert error:', error?.code || 'unknown');
      return NextResponse.json<QuickConsultResponse>(
        {
          success: false,
          message: '상담 신청 저장에 실패했습니다. 잠시 후 다시 시도해주세요.',
          error: 'Internal error',
        },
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
            phone: cleanPhone,
            treatment_type: '빠른 상담',
            source: sourcePath ?? 'quick-bar',
          },
          { formType: 'quick', locale, utm: pickUtmFields(body) }
        )
      );
      // 리브 CRM 전달함 — CRM_INBOX=on 일 때만. 실패해도 운영 작업의 다시 훑기가 채운다
      after(() => syncConsultationToCrm(admin, data.id));
    }

    return NextResponse.json<QuickConsultResponse>(
      {
        success: true,
        message: '상담 신청이 완료되었습니다. 빠른 시간 내에 연락드리겠습니다.',
        data: {
          id: data.id,
          created_at: data.created_at,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error('Quick consult API error:', error);
    return NextResponse.json<QuickConsultResponse>(
      {
        success: false,
        message: '서버 오류가 발생했습니다. 잠시 후 다시 시도해주세요.',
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
