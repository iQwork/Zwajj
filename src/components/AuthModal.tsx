import React, { useEffect, useState } from 'react';
import { Check, Copy, Eye, EyeOff, ShieldCheck, X } from 'lucide-react';
import {
  checkHandleAvailable,
  checkPasswordStrength,
  loginUser,
  registerUser,
} from '../lib/firebaseService.ts';
import type { Gender, UserProfile } from '../../shared/types.ts';
import { BrandLogo } from './Avatars.tsx';

interface Props {
  initialMode: 'login' | 'register';
  logoUrl?: string;
  onClose: () => void;
  onAuthenticated: (payload: { profile: UserProfile; handle: string; isNewRegistration: boolean }) => void;
  onOpenLegal: (tab: 'privacy' | 'terms' | 'contribution') => void;
}

export const AuthModal: React.FC<Props> = ({
  initialMode,
  logoUrl,
  onClose,
  onAuthenticated,
  onOpenLegal,
}) => {
  const [mode, setMode] = useState<'login' | 'register' | 'save_handle'>(initialMode);
  const [step, setStep] = useState(1);

  // Registration state
  const [displayName, setDisplayName] = useState('');
  const [handle, setHandle] = useState('');
  const [handleStatus, setHandleStatus] = useState<{ checked: boolean; available: boolean; reason: string }>({
    checked: false,
    available: false,
    reason: '',
  });
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [gender, setGender] = useState<Gender | ''>('');
  const [agreedTerms, setAgreedTerms] = useState(false);

  // Save handle confirmation after signup
  const [pendingAuth, setPendingAuth] = useState<{ profile: UserProfile; handle: string } | null>(null);
  const [copiedHandle, setCopiedHandle] = useState(false);
  const [confirmedSaved, setConfirmedSaved] = useState(false);

  // Login state
  const [loginHandle, setLoginHandle] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showRecoveryInfo, setShowRecoveryInfo] = useState(false);

  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const pwCheck = checkPasswordStrength(password);
  const pwLabel = !password
    ? ''
    : pwCheck.score <= 2
      ? 'ضعيفة جداً'
      : pwCheck.score === 3
        ? 'مقبولة'
        : pwCheck.score === 4
          ? 'جيدة'
          : 'قوية جداً';
  const pwColor = pwCheck.score <= 2 ? 'bg-[#dc2626]' : pwCheck.score === 3 ? 'bg-[#d97706]' : 'bg-[#16a34a]';

  // Live check handle uniqueness
  useEffect(() => {
    if (mode !== 'register' || step !== 2) return;
    const clean = handle.trim().toLowerCase();
    if (clean.length < 4) {
      setHandleStatus({ checked: false, available: false, reason: '' });
      return;
    }
    const timer = setTimeout(async () => {
      const res = await checkHandleAvailable(clean);
      setHandleStatus({ checked: true, available: res.available, reason: res.reason });
    }, 320);
    return () => clearTimeout(timer);
  }, [handle, mode, step]);

  const handleRegisterSubmit = async () => {
    if (!gender) return;
    setError('');
    setLoading(true);
    try {
      const res = await registerUser({
        displayName: displayName.trim(),
        handle: handle.trim().toLowerCase(),
        password,
        confirmPassword,
        gender,
      });
      setPendingAuth({ profile: res.profile, handle: res.handle });
      setMode('save_handle');
    } catch (err: any) {
      setError(err.message || 'تعذر إنشاء الحساب.');
    } finally {
      setLoading(false);
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await loginUser(loginHandle, loginPassword);
      onAuthenticated({ profile: res.profile, handle: res.handle, isNewRegistration: false });
    } catch (err: any) {
      setError(err.message || 'بيانات الدخول غير صحيحة.');
    } finally {
      setLoading(false);
    }
  };

  const copyText = (text: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedHandle(true);
    setTimeout(() => setCopiedHandle(false), 2000);
  };

  const nextRegStep = () => {
    setError('');
    if (step === 1 && displayName.trim().length < 2) {
      setError('يرجى إدخال اسمك الحقيقي أو اسم مستعار (حرفين على الأقل).');
      return;
    }
    if (step === 2) {
      if (!/^[a-zA-Z0-9_-]{4,32}$/.test(handle.trim())) {
        setError('المعرف الخاص يجب أن يكون 4-32 حرفاً إنجليزياً أو أرقاماً أو (_ / -).');
        return;
      }
      if (handleStatus.checked && !handleStatus.available) {
        setError(handleStatus.reason || 'هذا المعرف غير متاح.');
        return;
      }
    }
    if (step === 3 && !pwCheck.ok) {
      setError(pwCheck.errors[0] || 'يرجى إنشاء كلمة مرور أقوى (8 أحرف على الأقل مع أحرف وأرقام).');
      return;
    }
    if (step === 4 && password !== confirmPassword) {
      setError('كلمتا المرور غير متطابقتين.');
      return;
    }
    if (step === 5) {
      if (!gender) {
        setError('يرجى اختيار الجنس للمتابعة.');
        return;
      }
      if (!agreedTerms) {
        setError('يرجى قراءة والموافقة على الشروط والمساهمة المالية المشروطة قبل إنشاء الحساب.');
        return;
      }
      void handleRegisterSubmit();
      return;
    }
    setStep((s) => s + 1);
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#111318]/55 backdrop-blur-md flex items-center justify-center p-3 overflow-y-auto">
      <div className="mithaq-enter w-full max-w-[448px] bg-white rounded-[28px] p-5 border border-[#e7e9ee] relative my-auto">
        {mode !== 'save_handle' && (
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-[#f6f7f9] text-[#5f6470] hover:text-[#111318] grid place-items-center absolute left-5 top-5 transition-colors cursor-pointer"
            aria-label="إغلاق"
          >
            <X className="w-4 h-4" />
          </button>
        )}

        <div className="text-center mb-6">
          <div className="flex justify-center mb-3">
            <BrandLogo logoUrl={logoUrl} size={46} />
          </div>
          <h2 className="text-2xl font-bold text-[#111318]">
            {mode === 'login' && 'تسجيل الدخول'}
            {mode === 'register' && 'إنشاء حساب جديد'}
            {mode === 'save_handle' && 'احفظ معرّفك الخاص الآن'}
          </h2>
          {mode === 'register' && (
            <p className="text-xs text-[#5f6470] mt-1.5">
              بدون رقم هاتف · بدون بريد إلكتروني · الخطوة {step} من 5
            </p>
          )}
        </div>

        {mode !== 'save_handle' && (
          <div className="grid grid-cols-2 gap-1 p-1 rounded-2xl bg-[#f6f7f9] mb-6 text-sm">
            <button
              type="button"
              onClick={() => { setMode('register'); setError(''); }}
              className={`py-2 rounded-xl font-medium transition-colors cursor-pointer ${
                mode === 'register' ? 'bg-white text-[#111318] shadow-xs' : 'text-[#5f6470]'
              }`}
            >
              حساب جديد
            </button>
            <button
              type="button"
              onClick={() => { setMode('login'); setError(''); }}
              className={`py-2 rounded-xl font-medium transition-colors cursor-pointer ${
                mode === 'login' ? 'bg-white text-[#111318] shadow-xs' : 'text-[#5f6470]'
              }`}
            >
              تسجيل الدخول
            </button>
          </div>
        )}

        {error && (
          <div className="mb-4 p-3.5 rounded-2xl bg-[#fef2f2] border border-[#fecaca] text-[#991b1b] text-sm leading-6">
            {error}
          </div>
        )}

        {/* ---------- REGISTER (5 Steps — Pure Handle & Password) ---------- */}
        {mode === 'register' && (
          <div className="space-y-5">
            <div className="h-1.5 bg-[#f6f7f9] rounded-full overflow-hidden">
              <div
                className="h-full bg-[#0a63e0] transition-all duration-300"
                style={{ width: `${(step / 5) * 100}%` }}
              />
            </div>

            {step === 1 && (
              <div className="space-y-3">
                <label className="block font-semibold text-sm text-[#111318]">
                  الخطوة الأولى: أدخل اسمك الحقيقي أو اسماً مستعاراً
                </label>
                <input
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  maxLength={60}
                  placeholder="مثال: أحمد أو زينب"
                  className="w-full px-4 py-3.5 rounded-2xl bg-[#f6f7f9] border border-[#e7e9ee] focus:bg-white focus:border-[#0a63e0] focus:outline-none transition-colors"
                />
                <p className="text-xs text-[#5f6470]">يمكنك استخدام اسم مستعار محترم حفاظاً على خصوصيتك.</p>
              </div>
            )}

            {step === 2 && (
              <div className="space-y-3">
                <label className="block font-semibold text-sm text-[#111318]">
                  الخطوة الثانية: أنشئ معرّفاً خاصاً فريداً بك
                </label>
                <input
                  type="text"
                  dir="ltr"
                  value={handle}
                  onChange={(e) => setHandle(e.target.value.replace(/[^a-zA-Z0-9_-]/g, ''))}
                  maxLength={32}
                  placeholder="ahmad_baghdad94"
                  className="w-full px-4 py-3.5 rounded-2xl bg-[#f6f7f9] border border-[#e7e9ee] focus:bg-white focus:border-[#0a63e0] focus:outline-none transition-colors text-left"
                />
                {handleStatus.checked && (
                  <p className={`text-xs font-medium ${handleStatus.available ? 'text-[#15803d]' : 'text-[#b91c1c]'}`}>
                    {handleStatus.available ? 'هذا المعرف متاح وفريد.' : handleStatus.reason}
                  </p>
                )}
                <div className="p-3.5 rounded-2xl bg-[#fffbeb] border border-[#fde68a] text-xs text-[#92400e] leading-6">
                  احفظ المعرّف الخاص بيك بمكان آمن لأنك راح تحتاجه حتى تدخل لحسابك مرة ثانية.
                </div>
              </div>
            )}

            {step === 3 && (
              <div className="space-y-3">
                <label className="block font-semibold text-sm text-[#111318]">
                  الخطوة الثالثة: أنشئ كلمة مرور قوية
                </label>
                <div className="relative">
                  <input
                    type={showPw ? 'text' : 'password'}
                    dir="ltr"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••••"
                    className="w-full px-4 py-3.5 pl-12 rounded-2xl bg-[#f6f7f9] border border-[#e7e9ee] focus:bg-white focus:border-[#0a63e0] focus:outline-none text-left"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPw((v) => !v)}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-[#5f6470] cursor-pointer"
                    aria-label="إظهار أو إخفاء كلمة المرور"
                  >
                    {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                {password && (
                  <div className="space-y-1.5">
                    <div className="h-1.5 rounded-full bg-[#e7e9ee] overflow-hidden">
                      <div
                        className={`h-full transition-all duration-200 ${pwColor}`}
                        style={{ width: `${(pwCheck.score / 5) * 100}%` }}
                      />
                    </div>
                    <div className="flex justify-between text-xs text-[#5f6470]">
                      <span>قوة كلمة المرور: {pwLabel}</span>
                      <span>{pwCheck.ok ? 'مقبولة أمنياً' : 'تحتاج أحرفاً وأرقاماً'}</span>
                    </div>
                  </div>
                )}
                <p className="text-xs text-[#5f6470] leading-6">
                  تُدار كلمة المرور وتُشفّر مباشرة داخل Firebase Authentication ولا يمكن للإدارة أو لأي شخص رؤيتها.
                </p>
              </div>
            )}

            {step === 4 && (
              <div className="space-y-3">
                <label className="block font-semibold text-sm text-[#111318]">
                  الخطوة الرابعة: أعد كتابة كلمة المرور للتأكيد
                </label>
                <input
                  type={showPw ? 'text' : 'password'}
                  dir="ltr"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="••••••••••"
                  className="w-full px-4 py-3.5 rounded-2xl bg-[#f6f7f9] border border-[#e7e9ee] focus:bg-white focus:border-[#0a63e0] focus:outline-none text-left"
                />
                {confirmPassword && (
                  <p className={`text-xs font-medium ${password === confirmPassword ? 'text-[#15803d]' : 'text-[#b91c1c]'}`}>
                    {password === confirmPassword ? 'كلمتا المرور متطابقتان.' : 'كلمتا المرور غير متطابقتين.'}
                  </p>
                )}
              </div>
            )}

            {step === 5 && (
              <div className="space-y-4">
                <div className="font-semibold text-sm text-[#111318]">الخطوة الخامسة: اختيار الجنس</div>
                <div className="grid grid-cols-2 gap-3">
                  {(['male', 'female'] as Gender[]).map((g) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => setGender(g)}
                      className={`py-4 rounded-2xl border text-base font-bold transition-colors cursor-pointer ${
                        gender === g
                          ? 'bg-[#0a63e0] border-[#0a63e0] text-white'
                          : 'bg-[#f6f7f9] border-[#e7e9ee] text-[#111318] hover:border-[#0a63e0]/50'
                      }`}
                    >
                      {g === 'male' ? 'رجل' : 'امرأة'}
                    </button>
                  ))}
                </div>

                <div className="p-4 rounded-2xl bg-[#f6f7f9] border border-[#e7e9ee] text-xs text-[#5f6470] leading-6 space-y-2">
                  <p className="font-semibold text-[#111318]">توضيح مالي وقانوني قبل إنشاء الحساب:</p>
                  <p>
                    المنصة مجانية بالكامل للاستخدام ولا توجد اشتراكات أو دفع إلكتروني. وتوجد مساهمة مالية مشروطة مقدارها 100,000 دينار عراقي من كل طرف فقط عند تحقق الزواج الرسمي عن طريق المنصة (وليست نذراً أو واجباً دينياً).
                  </p>
                  <label className="flex items-start gap-2.5 pt-1 text-[#111318] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={agreedTerms}
                      onChange={(e) => setAgreedTerms(e.target.checked)}
                      className="mt-1 w-4 h-4 accent-[#0a63e0]"
                    />
                    <span>
                      أوافق على{' '}
                      <button type="button" onClick={() => onOpenLegal('terms')} className="text-[#0a63e0] underline cursor-pointer">الشروط</button>
                      {' '}و{' '}
                      <button type="button" onClick={() => onOpenLegal('privacy')} className="text-[#0a63e0] underline cursor-pointer">الخصوصية</button>
                      {' '}و{' '}
                      <button type="button" onClick={() => onOpenLegal('contribution')} className="text-[#0a63e0] underline cursor-pointer">المساهمة المشروطة</button>.
                    </span>
                  </label>
                </div>
              </div>
            )}

            <div className="flex items-center gap-2.5 pt-2">
              {step > 1 && (
                <button
                  type="button"
                  onClick={() => { setStep((s) => s - 1); setError(''); }}
                  className="px-5 py-3 rounded-full bg-[#f6f7f9] text-[#111318] text-sm font-medium hover:bg-[#e7e9ee] transition-colors cursor-pointer"
                >
                  السابق
                </button>
              )}
              <button
                type="button"
                disabled={loading}
                onClick={nextRegStep}
                className="flex-1 py-3 rounded-full bg-[#0a63e0] text-white text-sm font-semibold hover:bg-[#0852ba] disabled:opacity-50 transition-colors cursor-pointer"
              >
                {loading ? 'جاري الإنشاء...' : step === 5 ? 'إنشاء الحساب والمتابعة للنموذج' : 'التالي'}
              </button>
            </div>
          </div>
        )}

        {/* ---------- SAVE HANDLE CONFIRMATION ---------- */}
        {mode === 'save_handle' && pendingAuth && (
          <div className="space-y-5 text-center">
            <div className="w-12 h-12 rounded-full bg-[#dcfce7] text-[#15803d] mx-auto grid place-items-center">
              <ShieldCheck className="w-6 h-6" />
            </div>
            <div className="p-4 rounded-2xl bg-[#eef4fd] border border-[#cfe0fa] space-y-2.5">
              <div className="text-xs text-[#5f6470]">المعرّف الخاص بك للدخول مستقبلاً</div>
              <div dir="ltr" className="font-mono font-bold text-xl text-[#0b1a45]">{pendingAuth.handle}</div>
              <button
                type="button"
                onClick={() => copyText(pendingAuth.handle)}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-white border border-[#cfe0fa] text-xs font-medium text-[#0a63e0] cursor-pointer"
              >
                {copiedHandle ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedHandle ? 'تم النسخ' : 'نسخ المعرّف الخاص'}</span>
              </button>
            </div>

            <p className="text-xs text-[#5f6470] leading-6">
              لأننا لا نطلب بريدك الإلكتروني أو رقم هاتفك، احتفظ بالمعرّف الخاص وكلمة المرور في مكان آمن لأنك تحتاجهما لتسجيل الدخول لاحقاً.
            </p>

            <label className="flex items-center justify-center gap-2 text-sm text-[#111318] cursor-pointer">
              <input
                type="checkbox"
                checked={confirmedSaved}
                onChange={(e) => setConfirmedSaved(e.target.checked)}
                className="w-4 h-4 accent-[#0a63e0]"
              />
              <span>حفظت المعرّف الخاص وكلمة المرور في مكان آمن</span>
            </label>

            <button
              type="button"
              disabled={!confirmedSaved}
              onClick={() =>
                onAuthenticated({
                  profile: pendingAuth.profile,
                  handle: pendingAuth.handle,
                  isNewRegistration: true,
                })
              }
              className="w-full py-3.5 rounded-full bg-[#0a63e0] text-white font-semibold disabled:opacity-40 cursor-pointer"
            >
              إكمال الملف الشخصي الآن
            </button>
          </div>
        )}

        {/* ---------- LOGIN (Pure Handle & Password) ---------- */}
        {mode === 'login' && (
          <form onSubmit={handleLoginSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-[#111318]">المعرّف الخاص</label>
              <input
                type="text"
                dir="ltr"
                required
                value={loginHandle}
                onChange={(e) => setLoginHandle(e.target.value)}
                placeholder="ahmad_baghdad94"
                className="w-full px-4 py-3.5 rounded-2xl bg-[#f6f7f9] border border-[#e7e9ee] focus:bg-white focus:border-[#0a63e0] focus:outline-none text-left"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-sm font-medium text-[#111318]">كلمة المرور</label>
              <div className="relative">
                <input
                  type={showPw ? 'text' : 'password'}
                  dir="ltr"
                  required
                  value={loginPassword}
                  onChange={(e) => setLoginPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-4 py-3.5 pl-12 rounded-2xl bg-[#f6f7f9] border border-[#e7e9ee] focus:bg-white focus:border-[#0a63e0] focus:outline-none text-left"
                />
                <button
                  type="button"
                  onClick={() => setShowPw((v) => !v)}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-[#5f6470] cursor-pointer"
                >
                  {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full py-3.5 rounded-full bg-[#0a63e0] text-white font-semibold hover:bg-[#0852ba] disabled:opacity-50 transition-colors cursor-pointer"
            >
              {loading ? 'جاري التحقق...' : 'دخول آمن'}
            </button>

            <div className="text-center pt-1">
              <button
                type="button"
                onClick={() => setShowRecoveryInfo((v) => !v)}
                className="text-xs font-medium text-[#0a63e0] hover:underline cursor-pointer"
              >
                نسيت كلمة المرور أو المعرّف؟
              </button>
              {showRecoveryInfo && (
                <div className="mt-3 p-3.5 rounded-2xl bg-[#f6f7f9] border border-[#e7e9ee] text-[11px] text-[#5f6470] leading-6 text-right">
                  حفاظاً على خصوصيتك الكاملة وبسبب عدم جمع بريد إلكتروني أو رقم هاتف، لا توجد استعادة تلقائية عبر الرسائل. إذا فقدت كلمة مرورك يمكنك إنشاء حساب جديد أو مراجعة إدارة المنصة. كما يمكنك تغيير كلمة المرور في أي وقت من داخل «إعدادات الحساب» بعد تسجيل الدخول.
                </div>
              )}
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
