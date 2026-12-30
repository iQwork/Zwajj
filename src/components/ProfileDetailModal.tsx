import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  Flag,
  HeartHandshake,
  MessageSquareText,
  Sparkles,
  X,
} from 'lucide-react';
import { DEFAULT_NOSE_SHAPES, NO_PHOTOS_QUOTE, SKIN_TONES } from '../../shared/constants.ts';
import type { NoseShape, PublicProfileCard } from '../../shared/types.ts';
import { formatPresence } from '../lib/firebaseService.ts';
import { FeatureIllustration, UnifiedAvatar } from './Avatars.tsx';
import { CompatibilityShowcase } from './CompatibilityShowcase.tsx';

interface Props {
  card: PublicProfileCard;
  noseShapes?: NoseShape[];
  focusFeatures?: boolean;
  pendingFeatureRequestId?: string;
  onClose: () => void;
  onSendMarriageRequest: (toUserId: string, note: string) => Promise<void>;
  onRequestFeatures: (targetId: string) => Promise<void>;
  onRespondMarriageRequest?: (requestId: string, status: 'accepted' | 'rejected') => Promise<void>;
  onRespondFeatureRequest?: (requestId: string, status: 'approved' | 'rejected') => Promise<void>;
  onOpenChat: (conversationId: string) => void;
  onBlock: (targetId: string) => Promise<void>;
  onReport: (targetId: string, reason: string) => Promise<void>;
}

const GLOBAL_TRAIT_LABELS: Array<{ key: keyof NonNullable<PublicProfileCard['globalLifestyle']>; label: string }> = [
  { key: 'communicationStyle', label: 'أسلوب التواصل' },
  { key: 'conflictResolution', label: 'إدارة الخلافات' },
  { key: 'emotionalNeeds', label: 'الاحتياج العاطفي' },
  { key: 'financialStyle', label: 'الإدارة المالية' },
  { key: 'familyInvolvement', label: 'حدود الأهل' },
  { key: 'childrenTiming', label: 'توقيت الأطفال' },
  { key: 'parentingStyle', label: 'أسلوب التربية' },
  { key: 'smokingHabit', label: 'التدخين' },
  { key: 'socialEnergy', label: 'الطبع الاجتماعي' },
  { key: 'relocationWillingness', label: 'الانتقال والسفر' },
  { key: 'healthActivity', label: 'الصحة والرياضة' },
];

export const ProfileDetailModal: React.FC<Props> = ({
  card,
  noseShapes = DEFAULT_NOSE_SHAPES,
  focusFeatures = false,
  pendingFeatureRequestId,
  onClose,
  onSendMarriageRequest,
  onRequestFeatures,
  onRespondMarriageRequest,
  onRespondFeatureRequest,
  onOpenChat,
  onBlock,
  onReport,
}) => {
  const [note, setNote] = useState('');
  const [sending, setSending] = useState(false);
  const [showReport, setShowReport] = useState(false);
  const [reportReason, setReportReason] = useState('');
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');
  const featuresSectionRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (focusFeatures && featuresSectionRef.current) {
      setTimeout(() => {
        featuresSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 100);
    }
  }, [focusFeatures]);

  const c = card.compatibility;
  const presence = formatPresence(card.isOnline, card.lastSeenAt);
  const noseObj = card.features
    ? noseShapes.find((n) => n.id === card.features?.noseShapeId)
    : undefined;

  const handleRequest = async () => {
    setError('');
    setSending(true);
    try {
      await onSendMarriageRequest(card.id, note.trim());
      setFeedback('تم إرسال طلب التعارف الجاد بنجاح.');
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSending(false);
    }
  };

  const handleFeatures = async () => {
    if (sending) return;
    setError('');
    setFeedback('');
    setSending(true);
    try {
      await onRequestFeatures(card.id);
      setFeedback('تم إرسال طلب معرفة الملامح إلى صاحب الملف.');
    } catch (err: any) {
      setError(err.message || 'تعذر إرسال طلب معرفة الملامح.');
    } finally {
      setSending(false);
    }
  };

  const handleRespondMarriage = async (status: 'accepted' | 'rejected') => {
    if (!card.marriageRequestId || !onRespondMarriageRequest) return;
    setError('');
    setSending(true);
    try {
      await onRespondMarriageRequest(card.marriageRequestId, status);
      if (status === 'rejected') {
        setFeedback('تم الرد بالاعتذار.');
      }
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSending(false);
    }
  };

  const handleRespondFeature = async (status: 'approved' | 'rejected') => {
    if (!pendingFeatureRequestId || !onRespondFeatureRequest) return;
    setError('');
    setSending(true);
    try {
      await onRespondFeatureRequest(pendingFeatureRequestId, status);
      setFeedback(
        status === 'approved'
          ? 'تمت الموافقة على عرض ملامحك لهذا العضو.'
          : 'تم رفض طلب معرفة الملامح.'
      );
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSending(false);
    }
  };

  const handleReportSubmit = async () => {
    if (reportReason.trim().length < 3) return;
    setError('');
    try {
      await onReport(card.id, reportReason.trim());
      setShowReport(false);
      setReportReason('');
      setFeedback('تم استلام البلاغ وسيُراجع بسرية.');
    } catch (err: any) {
      setError(err.message);
    }
  };

  return (
    <div className="fixed inset-y-0 left-1/2 -translate-x-1/2 w-full max-w-[480px] z-[60] bg-[#111318]/55 backdrop-blur-md flex items-end justify-center p-0 overflow-y-auto">
      <div className="mithaq-enter w-full max-h-[94dvh] flex flex-col bg-white rounded-t-[28px] border-t border-[#e7e9ee] overflow-hidden">
        {/* Header */}
        <div className="px-4 py-3.5 border-b border-[#e7e9ee] flex items-center justify-between gap-2.5 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="relative shrink-0">
              <UnifiedAvatar gender={card.gender} size={52} />
              {presence.isNowOnline && (
                <span
                  className="absolute bottom-0 left-0 w-3.5 h-3.5 rounded-full bg-[#16a34a] border-2 border-white"
                  aria-hidden="true"
                />
              )}
            </div>
            <div className="min-w-0">
              <h2 className="text-lg sm:text-xl font-bold text-[#111318] truncate">{card.displayName}</h2>
              <p className="text-xs text-[#5f6470] mt-0.5 tabular-nums truncate">
                {card.age} سنة · {card.governorate} · {card.maritalStatus}
              </p>
              <p className={`text-[11px] mt-0.5 ${presence.isNowOnline ? 'text-[#16a34a] font-semibold' : 'text-[#5f6470]'}`}>
                {presence.label}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="w-9 h-9 rounded-full bg-[#f6f7f9] grid place-items-center text-[#5f6470] shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] overflow-y-auto space-y-4">
          {feedback && (
            <div className="p-3 rounded-2xl bg-[#f0fdf4] border border-[#bbf7d0] text-[#166534] text-sm">
              {feedback}
            </div>
          )}
          {error && (
            <div className="p-3 rounded-2xl bg-[#fef2f2] border border-[#fecaca] text-[#991b1b] text-sm">
              {error}
            </div>
          )}

          {/* Direct Action Banner for Pending Incoming Feature Request */}
          {pendingFeatureRequestId && onRespondFeatureRequest && (
            <div className="p-4 rounded-2xl bg-[#eef4fd] border border-[#cfe0fa] space-y-3">
              <div className="text-sm font-bold text-[#0b1a45] flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#0a63e0] shrink-0" />
                <span>طلب هذا العضو معرفة وصف ملامحك المحايد — يمكنك مراجعة معلوماته أعلاه وأدناه قبل القرار.</span>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={sending}
                  onClick={() => void handleRespondFeature('approved')}
                  className="flex-1 min-w-[120px] py-2.5 rounded-full bg-[#0a63e0] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                >
                  موافقة على عرض ملامحي
                </button>
                <button
                  type="button"
                  disabled={sending}
                  onClick={() => void handleRespondFeature('rejected')}
                  className="px-5 py-2.5 rounded-full bg-white border border-[#dfe5ee] text-[#111318] text-xs font-medium cursor-pointer disabled:opacity-50"
                >
                  رفض الطلب
                </button>
              </div>
            </div>
          )}

          {/* Consent-Gated Neutral Facial Features (elevated when focused/unlocked) */}
          <div
            ref={featuresSectionRef}
            className={`p-5 rounded-3xl border space-y-4 ${
              card.features
                ? 'border-[#bbf7d0] bg-[#f7fdf9]'
                : 'border-[#e7e9ee] bg-white'
            }`}
          >
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <h4 className="font-bold text-base text-[#111318]">وصف الملامح المحايد (بدون صور)</h4>
              {card.features && (
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#15803d]">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>
                    {card.featureRequestStatus === 'direct'
                      ? 'متاح مباشرة'
                      : 'متاح بعد الموافقة'}
                  </span>
                </span>
              )}
            </div>
            {card.features ? (
              <div className="space-y-3">
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-center text-xs">
                  <div className="p-3 rounded-2xl bg-white border border-[#e7e9ee]">
                    <FeatureIllustration type="eyes" value={card.features.eyeShape} />
                    <div className="font-medium mt-1.5">العيون: {card.features.eyeShape}</div>
                  </div>
                  <div className="p-3 rounded-2xl bg-white border border-[#e7e9ee]">
                    <FeatureIllustration type="eyebrows" value={card.features.eyebrowLength} />
                    <div className="font-medium mt-1.5">طول الحاجب: {card.features.eyebrowLength}</div>
                  </div>
                  <div className="p-3 rounded-2xl bg-white border border-[#e7e9ee]">
                    <FeatureIllustration type="density" value={card.features.eyebrowDensity} />
                    <div className="font-medium mt-1.5">كثافة الحاجب: {card.features.eyebrowDensity}</div>
                  </div>
                  <div className="p-3 rounded-2xl bg-white border border-[#e7e9ee] flex flex-col items-center justify-center col-span-2 sm:col-span-1">
                    <FeatureIllustration type="nose" value={card.features.noseShapeId} noseShape={noseObj} large />
                    <div className="font-semibold mt-2 text-[#0b1a45]">{noseObj?.label || 'أنف متناسق'}</div>
                  </div>
                  <div className="p-3 rounded-2xl bg-white border border-[#e7e9ee]">
                    <FeatureIllustration type="smile" value={card.features.smileType} skinToneIndex={card.features.skinToneIndex} />
                    <div className="font-medium mt-1.5">{card.features.smileType}</div>
                  </div>
                  <div className="p-3 rounded-2xl bg-white border border-[#e7e9ee] flex flex-col items-center justify-center">
                    <div
                      className="w-10 h-10 rounded-full border border-black/10 mb-1.5"
                      style={{ backgroundColor: SKIN_TONES[card.features.skinToneIndex]?.hex || '#BA906F' }}
                    />
                    <div className="font-medium">{SKIN_TONES[card.features.skinToneIndex]?.label || 'حنطية'}</div>
                  </div>
                </div>
                <p className="text-[11px] text-[#5f6470] leading-5 px-3 py-2 rounded-2xl bg-[#f7f8fb] border border-[#e7ebf2]">
                  رسوم توضيحية محايدة وموحدة لتمثيل الملامح بدقة دون نشر أي صورة شخصية حقيقية.
                </p>
              </div>
            ) : card.featureRequestStatus === 'pending' ? (
              <p className="text-sm text-[#5f6470]">تم إرسال طلبك للاطلاع على الملامح وبانتظار موافقة صاحب الملف.</p>
            ) : card.featureRequestStatus === 'rejected' ? (
              <p className="text-sm text-[#5f6470]">فضّل صاحب الملف عدم إتاحة وصف الملامح حالياً.</p>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-[#5f6470] max-w-sm leading-6">
                  تظهر الملامح التوضيحية فقط بعد موافقة صاحب الملف على الطلب.
                </p>
                <button
                  type="button"
                  disabled={sending}
                  onClick={handleFeatures}
                  className="mithaq-icon-btn px-5 py-2.5 rounded-full bg-[#eef4fd] text-[#0a63e0] text-sm font-semibold hover:bg-[#e1ecfc] flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>{sending ? 'جاري الإرسال...' : 'مهتم بمعرفة الملامح؟'}</span>
                </button>
              </div>
            )}
            <p className="text-[11px] text-[#5f6470] text-center pt-2 border-t border-[#e7e9ee] leading-6">
              {NO_PHOTOS_QUOTE}
            </p>
          </div>

          {/* Core Info */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-sm">
            <div className="p-3 rounded-2xl bg-[#f6f7f9]">
              <div className="text-[11px] text-[#5f6470]">العمل</div>
              <div className="font-semibold mt-0.5">{card.occupation}</div>
            </div>
            <div className="p-3 rounded-2xl bg-[#f6f7f9]">
              <div className="text-[11px] text-[#5f6470]">التحصيل الدراسي</div>
              <div className="font-semibold mt-0.5">{card.education}</div>
            </div>
            <div className="p-3 rounded-2xl bg-[#f6f7f9]">
              <div className="text-[11px] text-[#5f6470]">الطول</div>
              <div className="font-semibold mt-0.5 tabular-nums">{card.heightCm} سم</div>
            </div>
            <div className="p-3 rounded-2xl bg-[#f6f7f9]">
              <div className="text-[11px] text-[#5f6470]">الالتزام الديني</div>
              <div className="font-semibold mt-0.5">{card.religiosity}</div>
            </div>
            <div className="p-3 rounded-2xl bg-[#f6f7f9]">
              <div className="text-[11px] text-[#5f6470]">الديانة</div>
              <div className="font-semibold mt-0.5">{card.religion}</div>
            </div>
            {card.sect && (
              <div className="p-3 rounded-2xl bg-[#f6f7f9]">
                <div className="text-[11px] text-[#5f6470]">المذهب (اختياري)</div>
                <div className="font-semibold mt-0.5">{card.sect}</div>
              </div>
            )}
            {card.lineage && (
              <div className="p-3 rounded-2xl bg-[#eef4fd] border border-[#cfe0fa]">
                <div className="text-[11px] text-[#0a63e0]">النسب</div>
                <div className="font-bold text-[#0b1a45] mt-0.5">{card.lineage}</div>
              </div>
            )}
            {card.hasChildren === true && (
              <div className="p-3 rounded-2xl bg-[#fff7ed] border border-[#fed7aa]">
                <div className="text-[11px] text-[#b45309]">الأولاد</div>
                <div className="font-bold text-[#9a3412] mt-0.5 tabular-nums">
                  {card.childrenCount && card.childrenCount > 0 ? `${card.childrenCount} ولد` : 'يوجد أولاد'}
                  {card.childrenCustody ? ` · ${card.childrenCustody}` : ''}
                </div>
              </div>
            )}
            {card.hasChildren === false && (card.maritalStatus.includes('مطلق') || card.maritalStatus.includes('أرمل') || card.maritalStatus.includes('منفصل')) && (
              <div className="p-3 rounded-2xl bg-[#f6f7f9]">
                <div className="text-[11px] text-[#5f6470]">الأولاد</div>
                <div className="font-semibold mt-0.5">لا يوجد أولاد</div>
              </div>
            )}
            {card.marriageReadiness && (
              <div className="p-3 rounded-2xl bg-[#eef4fd]/70 border border-[#d6e5fb]">
                <div className="text-[11px] text-[#0a63e0]">الاستعداد للزواج الحقيقي بعد الموافقة</div>
                <div className="font-semibold text-[#0b1a45] mt-0.5">{card.marriageReadiness}</div>
              </div>
            )}
            {card.housingType && (
              <div className="p-3 rounded-2xl bg-[#f6f7f9]">
                <div className="text-[11px] text-[#5f6470]">وضع السكن</div>
                <div className="font-semibold mt-0.5">{card.housingType}</div>
              </div>
            )}
            {card.incomeStability && (
              <div className="p-3 rounded-2xl bg-[#f6f7f9]">
                <div className="text-[11px] text-[#5f6470]">الاستقرار المادي</div>
                <div className="font-semibold mt-0.5">{card.incomeStability}</div>
              </div>
            )}
            {card.ethnicity && (
              <div className="p-3 rounded-2xl bg-[#f6f7f9]">
                <div className="text-[11px] text-[#5f6470]">القومية</div>
                <div className="font-semibold mt-0.5">{card.ethnicity}</div>
              </div>
            )}
            {card.gender === 'female' && card.hijabStyle && (
              <div className="p-3 rounded-2xl bg-[#f6f7f9]">
                <div className="text-[11px] text-[#5f6470]">طبيعة الحجاب</div>
                <div className="font-semibold mt-0.5">{card.hijabStyle}</div>
              </div>
            )}
            {card.weightKg && (
              <div className="p-3 rounded-2xl bg-[#f6f7f9]">
                <div className="text-[11px] text-[#5f6470]">الوزن</div>
                <div className="font-semibold mt-0.5 tabular-nums">{card.weightKg} كغم</div>
              </div>
            )}
          </div>

          {card.globalLifestyle &&
            GLOBAL_TRAIT_LABELS.some((t) => Boolean(card.globalLifestyle?.[t.key])) && (
              <div className="space-y-2.5">
                <h4 className="font-bold text-sm text-[#0b1a45]">تفاصيل نمط الحياة والقيم العالمية</h4>
                <div className="grid sm:grid-cols-2 gap-2.5 text-xs">
                  {GLOBAL_TRAIT_LABELS.map((item) => {
                    const val = card.globalLifestyle?.[item.key];
                    if (!val || typeof val !== 'string') return null;
                    return (
                      <div key={item.key} className="p-3 rounded-2xl bg-[#f6f7f9] border border-[#e7e9ee]">
                        <div className="text-[10px] text-[#5f6470]">{item.label}</div>
                        <div className="font-semibold text-[#111318] mt-0.5 leading-5">{val}</div>
                      </div>
                    );
                  })}
                  {card.globalLifestyle.languages && card.globalLifestyle.languages.length > 0 && (
                    <div className="p-3 rounded-2xl bg-[#f6f7f9] border border-[#e7e9ee] sm:col-span-2">
                      <div className="text-[10px] text-[#5f6470]">اللغات</div>
                      <div className="font-semibold text-[#111318] mt-0.5">
                        {card.globalLifestyle.languages.join(' · ')}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

          {card.summaryNote && (
            <div className="space-y-1.5">
              <h4 className="font-bold text-sm text-[#111318]">نبذة عن التفكير والنظرة للزواج</h4>
              <p className="text-sm text-[#383c47] leading-8 bg-[#f6f7f9] p-4 rounded-2xl">
                {card.summaryNote}
              </p>
            </div>
          )}

          {card.hobbies.length > 0 && (
            <div className="space-y-2">
              <h4 className="font-bold text-sm text-[#111318]">الهوايات والاهتمامات</h4>
              <p className="text-sm text-[#5f6470]">{card.hobbies.join(' · ')}</p>
            </div>
          )}

          {/* Apple-Inspired Animated Mutual Compatibility Showcase */}
          <CompatibilityShowcase compatibility={c} partnerName={card.displayName} />

          {/* Marriage Request Action */}
          <div className="space-y-3 pt-2 border-t border-[#e7e9ee]">
            {card.marriageRequestStatus === 'accepted' && card.conversationId ? (
              <button
                type="button"
                onClick={() => onOpenChat(card.conversationId!)}
                className="w-full py-3.5 rounded-full bg-[#0a63e0] text-white font-semibold flex items-center justify-center gap-2 cursor-pointer"
              >
                <MessageSquareText className="w-4 h-4" />
                <span>فتح المحادثة الخاصة</span>
              </button>
            ) : card.marriageRequestStatus === 'sent_pending' ? (
              <div className="p-3.5 rounded-2xl bg-[#eef4fd] text-[#0a63e0] text-sm text-center font-medium">
                تم إرسال طلب التعارف الجاد وبانتظار رد الطرف الثاني
              </div>
            ) : card.marriageRequestStatus === 'received_pending' && card.marriageRequestId && onRespondMarriageRequest ? (
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={sending}
                  onClick={() => void handleRespondMarriage('accepted')}
                  className="flex-1 min-w-[160px] py-3.5 rounded-full bg-[#0a63e0] text-white font-semibold text-sm cursor-pointer disabled:opacity-50"
                >
                  قبول وفتح محادثة
                </button>
                <button
                  type="button"
                  disabled={sending}
                  onClick={() => void handleRespondMarriage('rejected')}
                  className="px-6 py-3.5 rounded-full bg-[#f6f7f9] border border-[#e7e9ee] text-[#111318] font-medium text-sm cursor-pointer disabled:opacity-50"
                >
                  رفض
                </button>
              </div>
            ) : card.marriageRequestStatus === 'received_pending' ? (
              <div className="p-3.5 rounded-2xl bg-[#fffbeb] text-[#92400e] text-sm text-center font-medium">
                لديك طلب وارد من هذا الملف — يمكنك قبوله أو رفضه من قسم طلبات الزواج
              </div>
            ) : !card.acceptingRequests ? (
              <div className="p-3.5 rounded-2xl bg-[#f6f7f9] text-[#5f6470] text-sm text-center">
                أوقف صاحب الملف استقبال طلبات جديدة مؤقتاً
              </div>
            ) : (
              <div className="space-y-2.5">
                <input
                  type="text"
                  maxLength={500}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="أضف رسالة تعريف قصيرة ومحترمة مع طلب التعارف (اختياري)..."
                  className="w-full px-4 py-3 rounded-2xl bg-[#f6f7f9] border border-[#e7e9ee] text-sm"
                />
                <button
                  type="button"
                  disabled={sending}
                  onClick={handleRequest}
                  className="w-full py-3.5 rounded-full bg-[#0a63e0] text-white font-semibold flex items-center justify-center gap-2 hover:bg-[#0852ba] disabled:opacity-50 cursor-pointer"
                >
                  <HeartHandshake className="w-4 h-4" />
                  <span>{sending ? 'جاري الإرسال...' : 'إرسال طلب تعارف جاد'}</span>
                </button>
              </div>
            )}

            <div className="flex items-center justify-center gap-4 pt-2 text-xs text-[#5f6470]">
              <button
                type="button"
                onClick={() => setShowReport((v) => !v)}
                className="flex items-center gap-1 hover:text-[#dc2626] cursor-pointer"
              >
                <Flag className="w-3.5 h-3.5" />
                <span>إبلاغ</span>
              </button>
              <button
                type="button"
                onClick={async () => {
                  await onBlock(card.id);
                  onClose();
                }}
                className="flex items-center gap-1 hover:text-[#dc2626] cursor-pointer"
              >
                <Ban className="w-3.5 h-3.5" />
                <span>حظر المستخدم</span>
              </button>
            </div>

            {showReport && (
              <div className="p-4 rounded-2xl bg-[#fef2f2] border border-[#fecaca] space-y-2.5">
                <textarea
                  rows={2}
                  value={reportReason}
                  onChange={(e) => setReportReason(e.target.value)}
                  placeholder="اكتب سبب البلاغ بوضوح..."
                  className="w-full p-3 rounded-xl bg-white border border-[#fecaca] text-sm"
                />
                <button
                  type="button"
                  onClick={handleReportSubmit}
                  className="px-5 py-2 rounded-full bg-[#dc2626] text-white text-xs font-medium cursor-pointer"
                >
                  تأكيد البلاغ
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
