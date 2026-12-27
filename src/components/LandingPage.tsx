import React, { useEffect, useRef, useState } from 'react';
import { NO_PHOTOS_QUOTE } from '../../shared/constants.ts';
import type { PlatformSettings } from '../../shared/types.ts';
import { BrandLogo } from './Avatars.tsx';

interface Props {
  settings: Partial<PlatformSettings>;
  onRegister: () => void;
  onLogin: () => void;
  onOpenAdmin: () => void;
  onOpenLegal: (tab: 'privacy' | 'terms' | 'contribution' | 'help') => void;
}

const PROMISES = [
  'بدون رقم هاتف',
  'بدون بريد إلكتروني',
  'بدون إعلانات في الشاشة',
  'حماية الخصوصية التامة',
];

const JOURNEY_STEPS = [
  {
    n: '1',
    title: 'اسمٌ لا يعرفه غيرك',
    desc: 'تدخل بمعرّفك الفريد وكلمة مرورك المشفّرة. لا رقم هاتف يُطلب، ولا بريد إلكتروني يُلاحق.',
    bg: 'bg-[#f6f7f9] text-[#111318]',
    numColor: 'text-[#0a63e0]',
  },
  {
    n: '2',
    title: 'احكِ من تكون',
    desc: 'لا تسألك المنصة عن صورتك، بل تسألك عن طبعك وأحلامك ومبادئك وما لا تتنازل عنه.',
    bg: 'bg-[#eef4fd] text-[#111318]',
    numColor: 'text-[#0a63e0]',
  },
  {
    n: '3',
    title: 'توافقٌ من الطرفين',
    desc: 'لا يكفي أن يعجبك الطرف الآخر، يجب أن تناسبه أيضاً وفق أولوياتكما. النسبة حساب يساعدك، وليست وعداً.',
    bg: 'bg-[#0a63e0] text-white',
    numColor: 'text-[#9bd8ff]',
  },
  {
    n: '4',
    title: 'طرقةُ باب',
    desc: 'طلب تعارف جاد واحد، والمحادثة النصية لا تبدأ إلا إذا قال الطرف الآخر: أهلاً.',
    bg: 'bg-[#111318] text-white',
    numColor: 'text-[#35b6ff]',
  },
];

export const LandingPage: React.FC<Props> = ({
  settings,
  onRegister,
  onLogin,
  onOpenAdmin,
  onOpenLegal,
}) => {
  const [scrollPct, setScrollPct] = useState(0);
  const stackRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const prefersReduced =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
        : false;
    const onScroll = () => {
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      setScrollPct(docHeight > 0 ? Math.min(1, window.scrollY / docHeight) : 0);

      if (!prefersReduced && stackRef.current) {
        const cards = Array.from(stackRef.current.querySelectorAll<HTMLElement>('.mithaq-stack-card'));
        cards.forEach((c, i) => {
          const next = cards[i + 1];
          if (!next) return;
          const gap = next.getBoundingClientRect().top - c.getBoundingClientRect().top;
          const p = Math.max(0, Math.min(1, 1 - gap / Math.max(1, c.offsetHeight)));
          c.style.transform = `scale(${1 - p * 0.06})`;
          c.style.filter = `brightness(${1 - p * 0.07})`;
        });
      }
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    const revealEls = document.querySelectorAll('.mithaq-reveal');
    if (typeof IntersectionObserver !== 'function') {
      revealEls.forEach((el) => el.classList.add('is-visible'));
      return () => {
        window.removeEventListener('scroll', onScroll);
      };
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12 }
    );
    revealEls.forEach((el) => observer.observe(el));

    return () => {
      window.removeEventListener('scroll', onScroll);
      observer.disconnect();
    };
  }, []);

  const platformName = settings.platformName || 'ميثاق الرحمة';
  const amount = (settings.contributionAmountIqd ?? 100000).toLocaleString('en-US');

  return (
    <div className="min-h-screen bg-white text-[#111318]">
      {/* Top Scroll Progress Line */}
      <div
        className="mithaq-scroll-bar"
        style={{ transform: `scaleX(${scrollPct})` }}
        aria-hidden="true"
      />

      {/* Sticky 3-Zone Top Bar */}
      <nav className="sticky top-0 z-40 h-16 px-5 md:px-10 bg-white/85 backdrop-blur-xl border-b border-[#e7e9ee] flex items-center justify-between gap-6">
        <a href="#top" className="flex items-center gap-2.5 shrink-0 whitespace-nowrap">
          <BrandLogo logoUrl={settings.logoUrl} size={34} />
          <span className="font-bold text-base text-[#111318]">{platformName}</span>
        </a>

        <div className="hidden md:flex items-center gap-7 text-sm text-[#5f6470]">
          <a href="#how" className="hover:text-[#111318] transition-colors whitespace-nowrap">الرحلة</a>
          <a href="#no-photos" className="hover:text-[#111318] transition-colors whitespace-nowrap">بلا صور</a>
          <a href="#privacy" className="hover:text-[#111318] transition-colors whitespace-nowrap">الخصوصية</a>
          <a href="#chat" className="hover:text-[#111318] transition-colors whitespace-nowrap">المحادثة</a>
          <a href="#pact" className="hover:text-[#111318] transition-colors whitespace-nowrap">الميثاق</a>
        </div>

        <button
          type="button"
          onClick={onRegister}
          className="mithaq-btn-primary px-5 py-2 rounded-full bg-[#0a63e0] text-white text-sm font-medium whitespace-nowrap shrink-0 cursor-pointer"
        >
          إنشاء حساب
        </button>
      </nav>

      {/* Hero Section */}
      <header id="top" className="relative px-5 pt-12 pb-20 md:pt-20 md:pb-24 text-center max-w-5xl mx-auto">
        <div className="mithaq-enter flex justify-center mb-6">
          <BrandLogo logoUrl={settings.logoUrl} size={74} />
        </div>

        <h1 className="mithaq-enter font-bold tracking-tight leading-[1.28] text-[#111318] max-w-3xl mx-auto" style={{ fontSize: 'clamp(2.4rem, 7.5vw, 4.6rem)' }}>
          لا تبحث عن صورة
          <span className="block mithaq-sheen mt-1">ابحث عن سَكَن</span>
        </h1>

        <p className="mithaq-enter text-lg md:text-xl text-[#5f6470] max-w-xl mx-auto mt-5 leading-9" style={{ animationDelay: '100ms' }}>
          منصة عراقية متخصصة لتسهيل الزواج الرسمي والجاد. للذين يطرقون الأبواب بنيّة صادقة واحترام متبادل.
        </p>

        {/* Mandatory Front-Page Privacy Commitments (clean inline display) */}
        <div
          className="mithaq-enter mt-7 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-sm font-medium text-[#111318]"
          style={{ animationDelay: '160ms' }}
        >
          {PROMISES.map((item, i) => (
            <React.Fragment key={item}>
              {i > 0 && <span className="text-[#cbd2df]" aria-hidden="true">·</span>}
              <span>{item}</span>
            </React.Fragment>
          ))}
        </div>

        {/* Working Primary & Secondary Auth Actions */}
        <div
          className="mithaq-enter mt-9 flex flex-wrap items-center justify-center gap-3"
          style={{ animationDelay: '220ms' }}
        >
          <button
            type="button"
            onClick={onRegister}
            className="mithaq-btn-primary px-8 py-3.5 rounded-full bg-[#0a63e0] text-white text-base font-semibold cursor-pointer whitespace-nowrap"
          >
            إنشاء حساب جديد
          </button>
          <button
            type="button"
            onClick={onLogin}
            className="px-8 py-3.5 rounded-full bg-[#eef4fd] text-[#0a63e0] text-base font-semibold hover:bg-[#e1ecfc] transition-colors cursor-pointer whitespace-nowrap"
          >
            تسجيل الدخول
          </button>
        </div>

        {/* Floating Minimalist Phone Showcase */}
        <div
          className="mithaq-enter mithaq-float relative w-[268px] aspect-[9/19] mx-auto mt-14 p-2.5 rounded-[46px] bg-[#16171b]"
          style={{ boxShadow: '0 40px 70px -24px rgba(11, 26, 69, 0.36)', animationDelay: '280ms' }}
          aria-hidden="true"
        >
          <div className="absolute z-10 top-5 left-1/2 -translate-x-1/2 w-[74px] h-[22px] rounded-full bg-black" />
          <div className="h-full rounded-[38px] bg-[#f6f7f9] px-5 pt-14 pb-8 flex flex-col justify-center gap-3 text-center">
            <div className="mx-auto mb-1">
              <BrandLogo logoUrl={settings.logoUrl} size={46} />
            </div>
            <div className="font-bold text-xl text-[#111318]">{platformName}</div>
            <div className="text-xs text-[#5f6470] mb-2">قلبٌ جاد، وبابٌ محترم</div>
            {PROMISES.map((p) => (
              <div
                key={p}
                className="bg-white border border-[#e7e9ee] rounded-2xl py-2.5 px-3 text-sm font-medium text-[#111318]"
              >
                {p}
              </div>
            ))}
          </div>
        </div>
      </header>

      {/* Subtle Horizontal Ticker */}
      <div className="overflow-hidden border-y border-[#e7e9ee] py-4 bg-white" aria-hidden="true">
        <div className="mithaq-marq-track text-sm text-[#5f6470] font-medium">
          {[...PROMISES, ...PROMISES, ...PROMISES, ...PROMISES].map((item, i) => (
            <span key={`${item}-${i}`} className="inline-flex items-center px-6">
              <span>{item}</span>
              <span className="inline-block w-2 h-2 border-2 border-[#0a63e0] mr-6 mithaq-spin-slow" />
            </span>
          ))}
        </div>
      </div>

      {/* Editorial Story Intro */}
      <section className="mithaq-reveal px-5 py-20 max-w-2xl mx-auto text-center">
        <h2 className="font-bold text-3xl md:text-4xl text-[#111318] mb-5">بيتٌ يبدأ بكلمة صدق</h2>
        <p className="text-lg text-[#5f6470] leading-9">
          قبل الفستان والقاعة، هناك سؤال أهم: هل يشبهني؟ هل يحترمني؟ هل نكمل الطريق معاً؟
        </p>
        <p className="text-xl font-bold text-[#111318] mt-5">هنا يبدأ الجواب بهدوء.</p>
      </section>

      {/* Sticky Stacking Journey Cards */}
      <section id="how" className="px-5 py-14 max-w-3xl mx-auto">
        <h2 className="font-bold text-3xl md:text-5xl text-center text-[#111318] mb-12">
          أربع خطوات إلى الباب
        </h2>
        <div ref={stackRef} className="max-w-xl mx-auto space-y-[18vh] pb-10">
          {JOURNEY_STEPS.map((step, i) => (
            <article
              key={step.n}
              style={{ ['--card-idx' as string]: i }}
              className={`mithaq-stack-card min-h-[340px] rounded-[34px] p-10 flex flex-col justify-center items-center text-center border border-[#e7e9ee]/70 ${step.bg}`}
            >
              <span className={`text-7xl font-bold tabular-nums leading-none mb-4 ${step.numColor}`}>
                {step.n}
              </span>
              <h3 className="text-2xl md:text-3xl font-bold mb-3">{step.title}</h3>
              <p className={`text-base leading-8 max-w-md ${i >= 2 ? 'text-white/85' : 'text-[#5f6470]'}`}>
                {step.desc}
              </p>
            </article>
          ))}
        </div>
      </section>

      {/* 3 Alternating Editorial Chapters */}
      <section className="px-5 py-12 max-w-5xl mx-auto divide-y divide-[#e7e9ee]">
        {/* Chapter 1: No Photos */}
        <div id="no-photos" className="py-16 grid md:grid-cols-2 gap-12 items-center">
          <div className="mithaq-reveal aspect-square max-w-[380px] w-full mx-auto rounded-[32px] bg-[#f6f7f9] grid place-items-center relative">
            <div className="absolute w-[74%] aspect-square rounded-full border-2 border-dashed border-[#0a63e0]/25 mithaq-spin-slow" />
            <svg viewBox="0 0 100 100" className="w-44 h-44" fill="none" stroke="#0a63e0" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="50" cy="34" r="17" />
              <path d="M18 84c4-22 16-30 32-30s28 8 32 30" />
              <path d="M14 14 86 86" />
            </svg>
          </div>
          <div className="mithaq-reveal space-y-4 text-center md:text-start">
            <span className="text-sm font-bold text-[#0a63e0]">بلا صور شخصية</span>
            <h3 className="text-3xl md:text-4xl font-bold text-[#111318]">تُعرف بأخلاقك أولاً</h3>
            <p className="text-lg font-semibold text-[#111318]">الملامح تُروى برسمٍ محايد، ولا تُنشر الصور أبداً.</p>
            <p className="text-[#5f6470] leading-8">{NO_PHOTOS_QUOTE}</p>
          </div>
        </div>

        {/* Chapter 2: Privacy */}
        <div id="privacy" className="py-16 grid md:grid-cols-2 gap-12 items-center">
          <div className="mithaq-reveal md:order-2 aspect-square max-w-[380px] w-full mx-auto rounded-[32px] bg-[#f6f7f9] grid place-items-center relative">
            <div className="absolute w-[74%] aspect-square rounded-full border-2 border-dashed border-[#0a63e0]/25 mithaq-spin-slow" />
            <svg viewBox="0 0 100 100" className="w-44 h-44" fill="none" stroke="#0a63e0" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <rect x="22" y="44" width="56" height="42" rx="10" />
              <path d="M34 44V30a16 16 0 0 1 32 0v14M50 60v10" />
            </svg>
          </div>
          <div className="mithaq-reveal md:order-1 space-y-4 text-center md:text-start">
            <span className="text-sm font-bold text-[#0a63e0]">حماية الخصوصية التامة</span>
            <h3 className="text-3xl md:text-4xl font-bold text-[#111318]">بابك، ومفتاحه بيدك</h3>
            <p className="text-lg font-semibold text-[#111318]">أنت تقرر من يصل إليك، وماذا يرى من معلوماتك.</p>
            <p className="text-[#5f6470] leading-8">
              يمكنك إخفاء ملفك من البحث، إيقاف استقبال الطلبات، حظر أي حساب، أو حذف حسابك نهائياً. لا نطلب رقم هاتف أو بريداً إلكترونياً، وللأمان وحماية الأعضاء يحق للإدارة الاطلاع الصامت (للقراءة فقط) على المحادثات.
            </p>
          </div>
        </div>

        {/* Chapter 3: Ephemeral Text Chat */}
        <div id="chat" className="py-16 grid md:grid-cols-2 gap-12 items-center">
          <div className="mithaq-reveal aspect-square max-w-[380px] w-full mx-auto rounded-[32px] bg-[#f6f7f9] grid place-items-center relative">
            <div className="absolute w-[74%] aspect-square rounded-full border-2 border-dashed border-[#0a63e0]/25 mithaq-spin-slow" />
            <svg viewBox="0 0 100 100" className="w-44 h-44" fill="none" stroke="#0a63e0" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M14 20h72v48H46L28 84V68H14z" />
              <path d="M50 30v14l10 8" />
            </svg>
          </div>
          <div className="mithaq-reveal space-y-4 text-center md:text-start">
            <span className="text-sm font-bold text-[#0a63e0]">المحادثة المحترمة</span>
            <h3 className="text-3xl md:text-4xl font-bold text-[#111318]">كلامٌ موزون، ولساعة واحدة</h3>
            <p className="text-lg font-semibold text-[#111318]">نص فقط — لا صوت، لا صور، ولا مقاطع فيديو.</p>
            <p className="text-[#5f6470] leading-8">
              تُحذف كل رسالة نهائياً من الخادم بعد مرور 60 دقيقة من إرسالها، مع نظام حماية فوري يمنع الألفاظ المسيئة والتحرش قبل وصولها للطرف الثاني.
            </p>
          </div>
        </div>
      </section>

      {/* Seriousness Covenant Block */}
      <section id="pact" className="mithaq-reveal px-5 py-10 max-w-4xl mx-auto">
        <div className="bg-[#f6f7f9] rounded-[36px] px-8 py-16 text-center">
          <h2 className="text-3xl md:text-4xl font-bold text-[#111318] mb-5">ميثاقٌ قبل اللقاء</h2>
          <p className="text-lg text-[#5f6470] max-w-2xl mx-auto leading-9">
            أدخل صادقاً، وأحفظ سرّ غيري كما أحب أن يُحفظ سرّي، ولا أجعل قلب أحدٍ تسلية.
            المنصة مخصصة حصرياً للباحثين عن الزواج الرسمي والجاد.
          </p>
          <p className="text-[#0a63e0] font-bold text-lg mt-6">للعمر 18 سنة فأكثر</p>
        </div>
      </section>

      {/* Transparent Contribution Section */}
      <section className="mithaq-reveal px-5 py-20 max-w-3xl mx-auto text-center">
        <h2 className="text-3xl md:text-4xl font-bold text-[#111318] mb-4">واضحون من البداية</h2>
        <p className="text-[#5f6470] max-w-xl mx-auto leading-8 mb-10">
          لا توجد اشتراكات ولا دفع إلكتروني ولا عضويات مدفوعة. هذه شروط مالية تعاقدية واضحة وقابلة للمراجعة القانونية وليست نذراً أو واجباً دينياً.
        </p>
        <div className="grid sm:grid-cols-2 border border-[#e7e9ee] rounded-[28px] overflow-hidden bg-white">
          <div className="p-8 sm:border-l border-b sm:border-b-0 border-[#e7e9ee]">
            <div className="text-4xl font-bold text-[#111318] mb-2">مجاني</div>
            <div className="text-sm text-[#5f6470] leading-6">
              استخدام المنصة بالكامل مجاني. إذا لم يحصل توافق ولم يتم الزواج، فلا توجد أي مبالغ مستحقة.
            </div>
          </div>
          <div className="p-8 bg-[#f6f7f9]/70">
            <div className="text-4xl font-bold text-[#0a63e0] tabular-nums mb-2">{amount} <span className="text-lg">د.ع</span></div>
            <div className="text-sm text-[#5f6470] leading-6">
              مساهمة مالية من كل طرف، مشروطة فقط بتحقق الزواج الرسمي عن طريق المنصة.
            </div>
          </div>
        </div>

        <div className="mt-10 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={onRegister}
            className="mithaq-btn-primary px-9 py-3.5 rounded-full bg-[#0a63e0] text-white font-semibold cursor-pointer"
          >
            ابدأ رحلتك الآن
          </button>
          <button
            type="button"
            onClick={() => onOpenLegal('contribution')}
            className="px-7 py-3.5 rounded-full bg-[#eef4fd] text-[#0a63e0] font-semibold hover:bg-[#e1ecfc] transition-colors cursor-pointer"
          >
            تفاصيل الاتفاقية المالية
          </button>
        </div>
      </section>

      {/* Dignified Deep-Navy Footer */}
      <footer className="bg-[radial-gradient(circle_at_50%_0%,#14296b,#050b1f_58%)] text-white px-6 pt-16 pb-12 text-center">
        <div className="max-w-3xl mx-auto">
          <div className="flex justify-center mb-5">
            <BrandLogo logoUrl={settings.logoUrl} size={62} light />
          </div>
          <h3 className="text-2xl font-bold mb-2">{platformName}</h3>
          <p className="text-[#f4d58a] text-sm mb-8">
            بدون رقم هاتف · بدون بريد إلكتروني · بدون إعلانات · حماية الخصوصية التامة
          </p>

          <div className="flex flex-wrap justify-center gap-x-6 gap-y-3 text-sm text-[#dfe5f5] border-y border-white/15 py-5">
            <button type="button" onClick={() => onOpenLegal('privacy')} className="hover:text-white transition-colors cursor-pointer">
              سياسة الخصوصية
            </button>
            <button type="button" onClick={() => onOpenLegal('terms')} className="hover:text-white transition-colors cursor-pointer">
              شروط الاستخدام
            </button>
            <button type="button" onClick={() => onOpenLegal('contribution')} className="hover:text-white transition-colors cursor-pointer">
              المساهمة المشروطة
            </button>
            <button type="button" onClick={() => onOpenLegal('help')} className="hover:text-white transition-colors cursor-pointer">
              المساعدة والحدود المجانية
            </button>
            <button type="button" onClick={onOpenAdmin} className="text-[#f4d58a] hover:text-white transition-colors cursor-pointer">
              لوحة الإدارة
            </button>
          </div>

          <p className="text-xs text-[#8d98b8] mt-7">
            © {new Date().getFullYear()} {platformName}. جميع الحقوق محفوظة.
          </p>
        </div>
      </footer>
    </div>
  );
};
