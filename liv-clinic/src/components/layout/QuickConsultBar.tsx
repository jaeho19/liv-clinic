'use client';

import { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useTranslations, useLocale } from 'next-intl';
import { trackFormSubmit, trackCTAClick } from '@/lib/analytics-events';
import { storedUtmBody } from '@/lib/utm';
import { openLivChat, CHAT_VISITOR_LOCALES } from '@/lib/chat/chatApi';
import {
  primaryMessengerFor,
  buildWhatsAppLink,
  LINE_LINK,
} from '@/lib/messengerLinks';

// 전화번호 입력 포맷터
// - 국내(010…) 번호: 자동 하이픈(3-4-4)
// - 해외 번호(+ 또는 공백/괄호 포함): 허용 문자만 남기고 입력 형태 보존
function formatPhoneNumber(value: string): string {
  const cleaned = value.replace(/[^\d\s+()-]/g, '');
  const digits = cleaned.replace(/\D/g, '');
  const isDomestic =
    !cleaned.includes('+') && /^[\d-]*$/.test(cleaned) && digits.startsWith('0') && digits.length <= 11;
  if (!isDomestic) return cleaned;
  if (digits.length <= 3) return digits;
  if (digits.length <= 7) return `${digits.slice(0, 3)}-${digits.slice(3)}`;
  return `${digits.slice(0, 3)}-${digits.slice(3, 7)}-${digits.slice(7, 11)}`;
}

// 전화번호 유효성 검사 (서버 zod와 동일 규칙) — 국내/해외 모두 허용.
// 선택적 '+' 뒤 7~20자(숫자/공백/하이픈/괄호), 실제 숫자 7개 이상.
function isValidPhone(phone: string): boolean {
  const trimmed = phone.trim();
  if (!/^\+?[\d\s().-]{7,20}$/.test(trimmed)) return false;
  return (trimmed.match(/\d/g)?.length ?? 0) >= 7;
}

export default function QuickConsultBar() {
  const t = useTranslations();
  const tCta = useTranslations('stickyCta');
  const tMsg = useTranslations('messengers');
  const locale = useLocale();
  const isKo = locale === 'ko';
  // 라이브챗은 ko를 제외한 10개 외국어 방문자 로케일에서만 마운트됨(레이아웃 화이트리스트와 동일).
  const chatEnabled = (CHAT_VISITOR_LOCALES as readonly string[]).includes(locale);
  const [isFormOpen, setIsFormOpen] = useState(false); // 모바일 바텀시트
  const [isMinimized, setIsMinimized] = useState(false); // 데스크톱 최소화
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [privacyAgreed, setPrivacyAgreed] = useState(false);
  // 광고성 정보 수신 동의 — 선택
  const [marketingAgreed, setMarketingAgreed] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);
  const [errors, setErrors] = useState<{ name?: string; phone?: string; privacy?: string }>({});
  const [submitError, setSubmitError] = useState<string | null>(null);

  const successTimerRef = useRef<NodeJS.Timeout | null>(null);
  const nameInputRef = useRef<HTMLInputElement>(null);

  // 타이머 정리
  useEffect(() => {
    return () => {
      if (successTimerRef.current) clearTimeout(successTimerRef.current);
    };
  }, []);

  // 모바일 폼 열릴 때 이름 입력란 자동 포커스
  useEffect(() => {
    if (isFormOpen) {
      const timer = setTimeout(() => nameInputRef.current?.focus(), 300);
      return () => clearTimeout(timer);
    }
  }, [isFormOpen]);

  // ESC 키로 바텀시트 닫기
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isFormOpen) {
        setIsFormOpen(false);
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isFormOpen]);

  // 바텀시트 열릴 때 body 스크롤 잠금
  useEffect(() => {
    if (isFormOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isFormOpen]);

  const handlePhoneChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const formatted = formatPhoneNumber(e.target.value);
    setPhone(formatted);
    if (errors.phone) setErrors((prev) => ({ ...prev, phone: undefined }));
  };

  const handleNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setName(e.target.value);
    if (errors.name) setErrors((prev) => ({ ...prev, name: undefined }));
  };

  const handlePrivacyChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setPrivacyAgreed(e.target.checked);
    if (errors.privacy) setErrors((prev) => ({ ...prev, privacy: undefined }));
  };

  const validateForm = (): boolean => {
    const newErrors: { name?: string; phone?: string; privacy?: string } = {};
    if (!name.trim()) newErrors.name = t('contact.form.nameError');
    if (!isValidPhone(phone)) newErrors.phone = t('contact.form.phoneError');
    if (!privacyAgreed) newErrors.privacy = t('contact.form.privacyError');
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateForm()) return;

    setIsSubmitting(true);
    setSubmitError(null);

    try {
      const response = await fetch('/api/quick-consult', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          phone,
          agreePrivacy: privacyAgreed,
          agreeMarketing: marketingAgreed,
          source: typeof window !== 'undefined' ? window.location.pathname : 'quick-bar',
          ...storedUtmBody(),
        }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(data.message || t('contact.form.submitError'));
      }

      // H7: 전환 추적 — 확정된 성공 응답에서만 lead 이벤트 발생
      trackFormSubmit('quick_consult');

      setShowSuccess(true);
      setName('');
      setPhone('');
      setPrivacyAgreed(false);
      setMarketingAgreed(false);

      if (successTimerRef.current) clearTimeout(successTimerRef.current);
      successTimerRef.current = setTimeout(() => {
        setShowSuccess(false);
        setIsFormOpen(false);
      }, 5000);
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : t('contact.form.submitErrorRetry'));
    } finally {
      setIsSubmitting(false);
    }
  };

  // ── 비-ko 전환 바(H8): 로케일 1순위 메신저 + 채팅/콜백 ──────────
  const messenger = primaryMessengerFor(locale);
  const messengerHref =
    messenger === 'line'
      ? LINE_LINK
      : messenger === 'wechat'
      ? `/${locale}/wechat` // 데스크톱에서도 죽지 않도록 QR 페이지로(모바일 딥링크 대신)
      : buildWhatsAppLink(tMsg('whatsappPrefill'));
  const messengerLabel =
    messenger === 'line' ? tCta('line') : messenger === 'wechat' ? tCta('wechat') : tCta('whatsapp');
  const messengerBg =
    messenger === 'line'
      ? 'bg-[#00B900] hover:bg-[#00A000]'
      : messenger === 'wechat'
      ? 'bg-[#07C160] hover:bg-[#06AD56]'
      : 'bg-[#25D366] hover:bg-[#1DA851]';
  const messengerExternal = messenger === 'line' || messenger === 'whatsapp';

  const handleOpenChat = () => {
    trackCTAClick('quick_consult', 'chat');
    openLivChat();
  };
  const handleOpenCallback = () => {
    trackCTAClick('quick_consult', 'callback');
    setIsFormOpen(true);
  };
  const handleMessengerClick = () => trackCTAClick('quick_consult', messenger);

  // 공통 성공 메시지 UI
  const successMessage = (
    <div className="flex items-center justify-center gap-3 py-2">
      <div className="w-8 h-8 bg-green-100 rounded-full flex items-center justify-center">
        <svg className="w-5 h-5 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
        </svg>
      </div>
      <div>
        <p className="font-medium text-secondary">{t('contact.form.successTitle')}</p>
        <p className="text-sm text-mono-light">{t('contact.notice1')}</p>
      </div>
    </div>
  );

  return (
    <>
      {/* ===== 모바일: 하단 CTA 버튼 바 (< md) — ko 전용 ===== */}
      {isKo && (
      <div className="md:hidden fixed bottom-0 left-0 right-0 z-50 safe-area-pb">
        <AnimatePresence mode="wait">
          {showSuccess && !isFormOpen ? (
            <motion.div
              key="mobile-success"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 20 }}
              className="bg-white/95 backdrop-blur-md border-t border-border px-4 py-3"
            >
              {successMessage}
            </motion.div>
          ) : !isFormOpen ? (
            <motion.div
              key="mobile-collapsed"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 20 }}
              className="bg-white/95 backdrop-blur-md border-t border-border px-4 py-2"
            >
              <button
                onClick={() => setIsFormOpen(true)}
                className="w-full h-12 bg-primary text-white rounded-lg font-medium text-base hover:bg-primary/90 active:scale-[0.98] transition-all flex items-center justify-center gap-2"
                aria-expanded={isFormOpen}
                aria-controls="mobile-consult-sheet"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"
                  />
                </svg>
                {t('contact.form.submit')}
              </button>
            </motion.div>
          ) : null}
        </AnimatePresence>
      </div>
      )}

      {/* ===== 비-ko 전환 바 (H8): 채팅 · 메신저 · 콜백 ===== */}
      {!isKo && (
        <AnimatePresence mode="wait">
          {showSuccess && !isFormOpen ? (
            <motion.div
              key="nonko-success"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 20 }}
              className="fixed bottom-0 left-0 right-0 z-50 bg-white/95 backdrop-blur-md border-t border-border px-4 py-3 safe-area-pb"
            >
              {successMessage}
            </motion.div>
          ) : isMinimized ? (
            <motion.button
              key="nonko-minimized"
              initial={{ opacity: 0, y: 100 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 100 }}
              onClick={() => setIsMinimized(false)}
              // Pinned physically by owner decision (chat left, socials right, all writing directions) — do not convert to logical properties.
              className={`fixed bottom-6 z-50 bg-primary text-white px-4 py-2.5 rounded-full shadow-lg hover:bg-primary/90 transition-colors flex items-center gap-2 text-sm font-medium min-h-[44px] ${
                chatEnabled ? 'right-4 sm:right-6' : 'left-4 sm:left-6'
              }`}
              aria-label={t('contact.onlineReservation')}
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
              </svg>
              <span>{t('common.consultation')}</span>
            </motion.button>
          ) : (
            <motion.div
              key="nonko-expanded"
              initial={{ opacity: 0, y: 100 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 100 }}
              className="fixed bottom-0 left-0 right-0 z-50 bg-white/95 backdrop-blur-md border-t border-border shadow-[0_-4px_20px_rgba(0,0,0,0.1)] safe-area-pb"
            >
              <div className={`max-w-2xl mx-auto px-3 py-2.5 sm:py-3 ${chatEnabled ? 'mobile-chat-dock' : ''}`}>
                <div className="flex items-center gap-2 sm:gap-3">
                  {chatEnabled && (
                    <button
                      type="button"
                      onClick={handleOpenChat}
                      className="hidden md:flex flex-1 min-h-[48px] bg-primary text-white rounded-lg font-medium text-sm sm:text-base hover:bg-primary/90 active:scale-[0.98] transition-all items-center justify-center gap-2"
                    >
                      <svg className="w-5 h-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                      </svg>
                      <span className="truncate">{tCta('chat')}</span>
                    </button>
                  )}
                  <a
                    href={messengerHref}
                    target={messengerExternal ? '_blank' : undefined}
                    rel={messengerExternal ? 'noopener noreferrer' : undefined}
                    onClick={handleMessengerClick}
                    className={`min-h-[48px] px-3 sm:px-4 rounded-lg font-medium text-sm text-white ${messengerBg} active:scale-[0.98] transition-all flex items-center justify-center gap-2 ${
                      chatEnabled ? '' : 'flex-1'
                    }`}
                    aria-label={messengerLabel}
                  >
                    <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" fill="currentColor">
                      <path d="M12 3C6.48 3 2 6.58 2 11c0 2.8 1.8 5.27 4.5 6.7-.2.74-.72 2.68-.82 3.1-.13.5.18.49.38.36.16-.1 2.52-1.71 3.54-2.4.78.12 1.58.18 2.4.18 5.52 0 10-3.58 10-8s-4.48-8-10-8z" />
                    </svg>
                    <span className={chatEnabled ? 'hidden sm:inline' : ''}>{messengerLabel}</span>
                  </a>
                  <button
                    type="button"
                    onClick={handleOpenCallback}
                    className="min-h-[48px] px-3 sm:px-4 rounded-lg border border-border bg-white text-secondary font-medium text-sm hover:bg-gray-50 active:scale-[0.98] transition-all flex items-center justify-center whitespace-nowrap"
                  >
                    {tCta('callback')}
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsMinimized(true)}
                    className="p-2 text-mono-light hover:text-secondary transition-colors shrink-0"
                    aria-label={t('common.close')}
                  >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      )}

      {/* ===== 콜백 바텀시트 폼 (공유: ko=모바일 전용, 비-ko=전 사이즈) ===== */}
      <AnimatePresence>
        {isFormOpen && (
          <>
            {/* 백드롭 오버레이 */}
            <motion.div
              className={`${isKo ? 'md:hidden' : ''} fixed inset-0 z-[55] bg-black/40`}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsFormOpen(false)}
            />

            {/* 바텀시트 */}
            <motion.div
              id="mobile-consult-sheet"
              className={`${isKo ? 'md:hidden' : ''} fixed bottom-0 left-0 right-0 z-[60] bg-white rounded-t-2xl shadow-[0_-8px_30px_rgba(0,0,0,0.12)] safe-area-pb`}
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 300 }}
              style={{ maxHeight: '80dvh' }}
              role="dialog"
              aria-modal="true"
              aria-label={t('contact.onlineReservation')}
            >
              {/* 드래그 핸들 */}
              <div className="flex justify-center pt-3 pb-1">
                <div className="w-10 h-1 bg-gray-300 rounded-full" />
              </div>

              {/* 헤더 */}
              <div className="flex items-center justify-between px-5 pb-3 border-b border-border">
                <div>
                  <h3 className="text-lg font-semibold text-secondary">
                    {t('contact.form.consultTitle')}
                  </h3>
                  <p className="text-sm text-mono-light">
                    {t('contact.form.consultSubtitle')}
                  </p>
                </div>
                <button
                  onClick={() => setIsFormOpen(false)}
                  className="p-2 text-mono-light hover:text-secondary transition-colors rounded-full hover:bg-gray-100"
                  aria-label={t('common.close')}
                >
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>

              {/* 폼 콘텐츠 */}
              <div className="px-5 pt-4 pb-6 overflow-y-auto" style={{ maxHeight: 'calc(80dvh - 100px)' }}>
                <AnimatePresence mode="wait">
                  {showSuccess ? (
                    <motion.div
                      key="sheet-success"
                      initial={{ opacity: 0, scale: 0.95 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.95 }}
                      className="py-8"
                    >
                      {successMessage}
                    </motion.div>
                  ) : (
                    <motion.form
                      key="sheet-form"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      onSubmit={handleSubmit}
                      className="space-y-4"
                    >
                      {/* 제출 에러 */}
                      {submitError && (
                        <div className="bg-red-50 text-red-600 px-4 py-3 rounded-lg text-sm flex items-center gap-2">
                          <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                          </svg>
                          <span className="flex-1">{submitError}</span>
                          <button type="button" onClick={() => setSubmitError(null)} className="hover:text-red-800">
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                            </svg>
                          </button>
                        </div>
                      )}

                      {/* 성함 */}
                      <div>
                        <label htmlFor="mobile-consult-name" className="block text-sm font-medium text-secondary mb-1.5">
                          {t('contact.form.name')} <span className="text-red-400">*</span>
                        </label>
                        <input
                          ref={nameInputRef}
                          id="mobile-consult-name"
                          type="text"
                          value={name}
                          onChange={handleNameChange}
                          placeholder={t('contact.form.namePlaceholder')}
                          className={`w-full h-12 px-4 rounded-lg border ${
                            errors.name ? 'border-red-400 bg-red-50' : 'border-border bg-white'
                          } text-base focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-colors`}
                          aria-invalid={!!errors.name}
                        />
                        {errors.name && (
                          <p className="mt-1 text-xs text-red-500" role="alert">{errors.name}</p>
                        )}
                      </div>

                      {/* 연락처 */}
                      <div>
                        <label htmlFor="mobile-consult-phone" className="block text-sm font-medium text-secondary mb-1.5">
                          {t('contact.form.phone')} <span className="text-red-400">*</span>
                        </label>
                        <input
                          id="mobile-consult-phone"
                          type="tel"
                          value={phone}
                          onChange={handlePhoneChange}
                          placeholder={t('contact.form.phonePlaceholder')}
                          className={`w-full h-12 px-4 rounded-lg border ${
                            errors.phone ? 'border-red-400 bg-red-50' : 'border-border bg-white'
                          } text-base focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-colors`}
                          aria-invalid={!!errors.phone}
                          inputMode="tel"
                        />
                        {errors.phone && (
                          <p className="mt-1 text-xs text-red-500" role="alert">{errors.phone}</p>
                        )}
                      </div>

                      {/* 개인정보 동의 */}
                      <label className="flex items-start gap-3 cursor-pointer group py-2">
                        <div className="relative flex items-center justify-center w-6 h-6 mt-0.5">
                          <input
                            type="checkbox"
                            checked={privacyAgreed}
                            onChange={handlePrivacyChange}
                            className="w-5 h-5 rounded border-border text-primary focus:ring-primary/30 cursor-pointer"
                            aria-invalid={!!errors.privacy}
                          />
                        </div>
                        <span
                          className={`text-sm leading-relaxed ${
                            errors.privacy ? 'text-red-500' : 'text-mono-light'
                          } group-hover:text-mono transition-colors`}
                        >
                          {t('contact.form.required')} {t('contact.form.privacyConsent')}
                        </span>
                      </label>
                      {errors.privacy && (
                        <p className="text-xs text-red-500 -mt-2" role="alert">{errors.privacy}</p>
                      )}

                      {/* 광고성 정보 수신 동의 — 선택 */}
                      <label className="flex items-start gap-3 cursor-pointer group py-2">
                        <div className="relative flex items-center justify-center w-6 h-6 mt-0.5">
                          <input
                            type="checkbox"
                            checked={marketingAgreed}
                            onChange={(e) => setMarketingAgreed(e.target.checked)}
                            className="w-5 h-5 rounded border-border text-primary focus:ring-primary/30 cursor-pointer"
                          />
                        </div>
                        <span className="text-sm leading-relaxed text-mono-light group-hover:text-mono transition-colors">
                          {t('contact.form.optional')} {t('contact.form.marketingConsent')}
                        </span>
                      </label>

                      {/* 제출 버튼 */}
                      <button
                        type="submit"
                        disabled={isSubmitting}
                        className="w-full h-12 bg-primary text-white rounded-lg font-medium text-base hover:bg-primary/90 disabled:opacity-70 disabled:cursor-not-allowed transition-colors flex items-center justify-center gap-2"
                      >
                        {isSubmitting ? (
                          <>
                            <svg className="w-5 h-5 animate-spin" fill="none" viewBox="0 0 24 24">
                              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                              <path
                                className="opacity-75"
                                fill="currentColor"
                                d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                              />
                            </svg>
                            <span>{t('contact.form.submitting')}</span>
                          </>
                        ) : (
                          <span>{t('contact.form.submit')}</span>
                        )}
                      </button>
                    </motion.form>
                  )}
                </AnimatePresence>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* ===== 데스크톱: 인라인 폼 바 (>= md) — ko 전용 ===== */}
      {isKo && (
      <AnimatePresence>
        {isMinimized ? (
          <motion.button
            key="desktop-minimized"
            initial={{ opacity: 0, y: 100 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 100 }}
            onClick={() => setIsMinimized(false)}
            // Pinned physically by owner decision (chat left, socials right, all writing directions) — do not convert to logical properties.
            className="hidden md:flex fixed bottom-6 left-6 z-50 bg-primary text-white px-4 py-2 rounded-full shadow-lg hover:bg-primary/90 transition-colors items-center gap-2 text-sm font-medium"
            aria-label={t('contact.onlineReservation')}
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"
              />
            </svg>
            <span>{t('common.consultation')}</span>
          </motion.button>
        ) : (
          <motion.div
            key="desktop-expanded"
            initial={{ opacity: 0, y: 100 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 100 }}
            className="hidden md:block fixed bottom-0 left-0 right-0 z-50 bg-white/95 backdrop-blur-md border-t border-border shadow-[0_-4px_20px_rgba(0,0,0,0.1)] safe-area-pb"
          >
            <div className="max-w-6xl mx-auto px-4 py-3">
              <AnimatePresence mode="wait">
                {showSuccess ? (
                  <motion.div
                    key="desktop-success"
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.95 }}
                  >
                    {successMessage}
                  </motion.div>
                ) : (
                  <motion.form
                    key="desktop-form"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    onSubmit={handleSubmit}
                    className="flex flex-row items-center gap-3"
                  >
                    {/* 에러 메시지 */}
                    {submitError && (
                      <div className="absolute -top-12 left-1/2 -translate-x-1/2 w-auto bg-red-50 text-red-600 px-4 py-2 rounded-lg text-sm shadow-lg flex items-center justify-center gap-2">
                        <svg className="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                        <span className="text-center">{submitError}</span>
                        <button type="button" onClick={() => setSubmitError(null)} className="ml-2 hover:text-red-800">
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                          </svg>
                        </button>
                      </div>
                    )}

                    {/* 닫기 버튼 */}
                    <button
                      type="button"
                      onClick={() => setIsMinimized(true)}
                      className="order-last p-1.5 text-mono-light hover:text-secondary transition-colors"
                      aria-label={t('common.close')}
                    >
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                      </svg>
                    </button>

                    {/* 타이틀 */}
                    <div className="hidden lg:flex items-center gap-2 text-secondary font-medium shrink-0">
                      <svg className="w-5 h-5 text-primary" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth={2}
                          d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z"
                        />
                      </svg>
                      <span>{t('contact.onlineReservation')}</span>
                    </div>

                    {/* 입력 필드들 */}
                    <div className="flex flex-row flex-1 gap-3">
                      <div className="relative flex-1 min-w-0 max-w-[160px]">
                        <input
                          type="text"
                          value={name}
                          onChange={handleNameChange}
                          placeholder={t('contact.form.namePlaceholder')}
                          className={`w-full h-11 px-3 rounded-lg border ${
                            errors.name ? 'border-red-400 bg-red-50' : 'border-border bg-white'
                          } text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-colors`}
                          aria-label={t('contact.form.name')}
                          aria-invalid={!!errors.name}
                        />
                        {errors.name && (
                          <span className="absolute -bottom-5 left-0 text-xs text-red-500" role="alert">{errors.name}</span>
                        )}
                      </div>

                      <div className="relative flex-1 min-w-0 max-w-[200px]">
                        <input
                          type="tel"
                          value={phone}
                          onChange={handlePhoneChange}
                          placeholder={t('contact.form.phonePlaceholder')}
                          className={`w-full h-11 px-3 rounded-lg border ${
                            errors.phone ? 'border-red-400 bg-red-50' : 'border-border bg-white'
                          } text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-colors`}
                          aria-label={t('contact.form.phone')}
                          aria-invalid={!!errors.phone}
                          inputMode="tel"
                        />
                        {errors.phone && (
                          <span className="absolute -bottom-5 left-0 text-xs text-red-500" role="alert">{errors.phone}</span>
                        )}
                      </div>
                    </div>

                    {/* 개인정보 동의 + 제출 버튼 */}
                    <div className="flex items-center gap-4">
                      <label className="flex items-center gap-2 cursor-pointer group min-h-[44px]">
                        <div className="relative flex items-center justify-center w-6 h-6">
                          <input
                            type="checkbox"
                            checked={privacyAgreed}
                            onChange={handlePrivacyChange}
                            className="w-5 h-5 rounded border-border text-primary focus:ring-primary/30 cursor-pointer"
                            aria-invalid={!!errors.privacy}
                          />
                        </div>
                        <span
                          className={`text-xs ${errors.privacy ? 'text-red-500' : 'text-mono-light'} group-hover:text-mono transition-colors max-w-none line-clamp-1`}
                        >
                          {t('contact.form.privacyShort')}
                        </span>
                      </label>

                      {/* 광고성 정보 수신 동의 — 선택 (전문은 title 과 aria-label 로) */}
                      <label
                        className="flex items-center gap-2 cursor-pointer group min-h-[44px]"
                        title={`${t('contact.form.optional')} ${t('contact.form.marketingConsent')}`}
                      >
                        <div className="relative flex items-center justify-center w-6 h-6">
                          <input
                            type="checkbox"
                            checked={marketingAgreed}
                            onChange={(e) => setMarketingAgreed(e.target.checked)}
                            className="w-5 h-5 rounded border-border text-primary focus:ring-primary/30 cursor-pointer"
                            aria-label={`${t('contact.form.optional')} ${t('contact.form.marketingConsent')}`}
                          />
                        </div>
                        <span className="text-xs text-mono-light group-hover:text-mono transition-colors max-w-none line-clamp-1">
                          {t('contact.form.marketingShort')}
                        </span>
                      </label>

                      <button
                        type="submit"
                        disabled={isSubmitting}
                        className="h-11 px-6 bg-primary text-white rounded-lg font-medium text-sm hover:bg-primary/90 disabled:opacity-70 disabled:cursor-not-allowed transition-colors whitespace-nowrap flex items-center justify-center gap-2 min-w-[80px]"
                      >
                        {isSubmitting ? (
                          <>
                            <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
                              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                              <path
                                className="opacity-75"
                                fill="currentColor"
                                d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                              />
                            </svg>
                            <span>{t('contact.form.submitting')}</span>
                          </>
                        ) : (
                          <span>{t('contact.form.submit')}</span>
                        )}
                      </button>
                    </div>
                  </motion.form>
                )}
              </AnimatePresence>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      )}
    </>
  );
}
