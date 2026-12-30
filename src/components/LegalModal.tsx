import React, { useState } from 'react';
import { X } from 'lucide-react';
import type { PlatformSettings } from '../../shared/types.ts';

type LegalTab = 'privacy' | 'terms' | 'contribution' | 'help';

interface Props {
  initialTab: LegalTab;
  settings: Partial<PlatformSettings>;
  onClose: () => void;
}

export const LegalModal: React.FC<Props> = ({ initialTab, settings, onClose }) => {
  const [tab, setTab] = useState<LegalTab>(initialTab);

  const tabs: Array<{ id: LegalTab; label: string }> = [
    { id: 'privacy', label: 'سياسة الخصوصية' },
    { id: 'terms', label: 'شروط الاستخدام' },
    { id: 'contribution', label: 'المساهمة المشروطة' },
    { id: 'help', label: 'المساعدة والحدود المجانية' },
  ];

  return (
    <div className="fixed inset-0 z-50 bg-[#111318]/55 backdrop-blur-md flex items-center justify-center p-3">
      <div className="mithaq-enter w-full max-w-[456px] max-h-[88dvh] flex flex-col bg-white rounded-[26px] border border-[#e7e9ee] overflow-hidden">
        <div className="px-4 py-4 border-b border-[#e7e9ee] flex items-center justify-between">
          <h2 className="text-lg font-bold text-[#111318]">الوثائق والسياسات</h2>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-[#f6f7f9] grid place-items-center text-[#5f6470] hover:text-[#111318] cursor-pointer"
            aria-label="إغلاق"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-4 py-2.5 bg-[#f6f7f9] border-b border-[#e7e9ee] flex gap-1.5 overflow-x-auto">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                tab === t.id ? 'bg-[#0a63e0] text-white' : 'text-[#5f6470] hover:bg-white'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="p-4 overflow-y-auto text-sm text-[#383c47] leading-7 space-y-4">
          {tab === 'privacy' && (
            <>
              <h3 className="text-lg font-bold text-[#111318]">سياسة الخصوصية وحماية البيانات</h3>
              <p className="whitespace-pre-line">{settings.privacyText}</p>
              <div className="p-4 rounded-2xl bg-[#f6f7f9] border border-[#e7e9ee] space-y-2 text-xs">
                <p className="font-bold text-[#111318]">ملخص الضمانات التقنية:</p>
                <p>• لا نطلب رقم هاتف أو بريد إلكتروني أو ربطاً بحسابات خارجية.</p>
                <p>• كلمات المرور ورموز الاسترجاع تُخزن بتجزئة مشفرة (scrypt) غير قابلة للعكس.</p>
                <p>• رسائل المحادثات النصية تُحذف نهائياً من الخادم بعد 60 دقيقة من إرسالها.</p>
              </div>
            </>
          )}

          {tab === 'terms' && (
            <>
              <h3 className="text-lg font-bold text-[#111318]">شروط وأحكام استخدام المنصة</h3>
              <p className="whitespace-pre-line">
                {(settings.termsText || '')
                  .replace(/تحتفظ الإدارة بحق الإشراف الأمني للقراءة فقط على المحادثات حمايةً للمستخدمين من أي إساءة أو أنشطة غير مشروعة،?\s*و?/g, '')
                  .replace(/يحق للإدارة الاطلاع الصامت\s*\(للقراءة فقط\)\s*على المحادثات[^.]*\.?\s*/g, '')
                  .trim()}
              </p>
            </>
          )}

          {tab === 'contribution' && (
            <>
              <h3 className="text-lg font-bold text-[#111318]">الاتفاقية المالية للمساهمة المشروطة</h3>
              <div className="p-5 rounded-2xl bg-[#eef4fd] border border-[#cfe0fa] text-center">
                <div className="text-3xl font-bold text-[#0a63e0] tabular-nums">
                  {(settings.contributionAmountIqd ?? 100000).toLocaleString('en-US')} دينار عراقي
                </div>
                <div className="text-xs text-[#5f6470] mt-1">
                  من كل طرف فقط عند تحقق الزواج الرسمي عن طريق المنصة
                </div>
              </div>
              <p className="whitespace-pre-line">{settings.contributionText}</p>
            </>
          )}

          {tab === 'help' && (
            <div className="space-y-4">
              <h3 className="text-lg font-bold text-[#111318]">المساعدة والشفافية التقنية والحصص المجانية</h3>
              <p>
                تعمل المنصة حالياً ببيئة متكاملة تجمع بين خادم آمن للمصادقة والرسائل الفورية وقاعدة بيانات Firebase Firestore المربوطة بقواعد حماية صارمة.
              </p>
              <div className="p-4 rounded-2xl bg-[#f6f7f9] border border-[#e7e9ee] space-y-2 text-xs">
                <p className="font-bold text-[#111318]">ما يعمل مباشرة داخل المتصفح والخادم الآن:</p>
                <p>• تسجيل حساب بدون بريد أو رقم هاتف، وتجزئة كلمات المرور، واسترجاع الحساب برمز الاسترجاع السري.</p>
                <p>• محرك التوافق المتبادل متعدد المستويات وترتيب الأولويات.</p>
                <p>• المحادثات النصية الفورية عبر WebSocket والحذف التلقائي الدائم بعد 60 دقيقة.</p>
                <p>• فلتر الألفاظ المسيئة العراقية والعربية ونظام الحظر والبلاغات ولوحة الإدارة.</p>
              </div>
              <div className="p-4 rounded-2xl bg-[#fffbeb] border border-[#fde68a] space-y-2 text-xs text-[#78350f]">
                <p className="font-bold">ما يحتاج إلى إعداد خارجي عند النشر العام والحدود المجانية:</p>
                <p>• لا توجد خدمة سحابية مجانية بلا حدود: خطة Firebase Firestore Enterprise المجانية توفر يومياً نحو 50,000 وحدة قراءة و40,000 وحدة كتابة و50,000 تحديث فوري (تُجدد يومياً منتصف الليل بتوقيت المحيط الهادئ).</p>
                <p>• إشعارات الدفع خارج المتصفح (Web Push عند إغلاق التطبيق) تتطلب مفتاح VAPID / خدمة Firebase Cloud Messaging وموافقة المستخدم على الإشعارات.</p>
                <p>• لنشر الموقع على Cloudflare Pages مع Firebase بالكامل دون خادم Node مستمر، يُنصح بتفعيل مزود المصادقة المناسب في Firebase Console واستخدام سياسة Firestore TTL للحذف السحابي التلقائي.</p>
                <p>• لا يمكن لأي نظام تقني ادعاء أمان مطلق بنسبة 100%؛ لذلك ننصح بمراجعة وتحديث قواعد الحماية وكلمة مرور الإدارة قبل الإطلاق الواسع.</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
