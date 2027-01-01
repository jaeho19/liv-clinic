import 'server-only';
import nodemailer from 'nodemailer';

/**
 * Gmail 로 메일 보내기 — 구글 계정의 앱 비밀번호(2단계 인증을 켠 계정에서 만드는 16자리)를 쓴다.
 * 병원 도메인 메일 설정이 없어도 된다. throw 하지 않는다.
 * GMAIL_USER = 보내는 지메일 주소, GMAIL_APP_PASSWORD = 앱 비밀번호(구글이 보여 주는 빈칸은 있어도 된다).
 */

const TIMEOUT_MS = 8_000;

export interface MailInput {
  to: string[];
  subject: string;
  html: string;
  text: string;
}

export type MailResult = { ok: true; rejected: number } | { ok: false; error: string };

export function isGmailConfigured(): boolean {
  return Boolean(process.env.GMAIL_USER?.trim() && process.env.GMAIL_APP_PASSWORD?.trim());
}

export async function sendGmail(mail: MailInput): Promise<MailResult> {
  const user = process.env.GMAIL_USER?.trim();
  const pass = process.env.GMAIL_APP_PASSWORD?.replace(/\s/g, '');
  if (!user || !pass) return { ok: false, error: 'not_configured' };
  try {
    const transporter = nodemailer.createTransport({
      host: 'smtp.gmail.com',
      port: 465,
      secure: true,
      auth: { user, pass },
      connectionTimeout: TIMEOUT_MS,
      greetingTimeout: TIMEOUT_MS,
      socketTimeout: TIMEOUT_MS,
    });
    const info = await transporter.sendMail({
      from: { name: '리브성형외과 만족도 설문', address: user },
      to: mail.to,
      subject: mail.subject,
      html: mail.html,
      text: mail.text,
    });
    return { ok: true, rejected: info.rejected?.length ?? 0 };
  } catch (e) {
    // 오류 글에는 주소가 섞일 수 있어 코드만 남긴다
    const code = e && typeof e === 'object' && 'code' in e ? String((e as { code: unknown }).code) : 'unknown';
    return { ok: false, error: code };
  }
}
