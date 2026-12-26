import React, { useState } from 'react';
import { Ban, Flag, HeartHandshake, MessageSquareText, Sparkles, X } from 'lucide-react';
import { DEFAULT_NOSE_SHAPES, NO_PHOTOS_QUOTE, SKIN_TONES } from '../../shared/constants.ts';
import type { NoseShape, PublicProfileCard } from '../../shared/types.ts';
import { FeatureIllustration, UnifiedAvatar } from './Avatars.tsx';

interface Props {
  card: PublicProfileCard;
  noseShapes?: NoseShape[];
  onClose: () => void;
  onSendMarriageRequest: (toUserId: string, note: string) => Promise<void>;
  onRequestFeatures: (targetId: string) => Promise<void>;
  onOpenChat: (conversationId: string) => void;
  onBlock: (targetId: string) => Promise<void>;
  onReport: (targetId: string, reason: string) => Promise<void>;
}

const MeterRow: React.FC<{ label: string; value: number }> = ({ label, value }) => (
  <div className="space-y-1">
    <div className="flex justify-between text-xs">
      <span className="text-[#5f6470]">{label}</span>
      <span className="font-bold text-[#111318] tabular-nums">{value}%</span>
    </div>
    <div className="h-2 rounded-full bg-[#e7e9ee] overflow-hidden">
      <div
        className={`h-full rounded-full transition-all duration-300 ${
          value >= 80 ? 'bg-[#0a63e0]' : value >= 60 ? 'bg-[#35b6ff]' : 'bg-[#94a3b8]'
        }`}
        style={{ width: `${value}%` }}
      />
    </div>
  </div>
);

export const ProfileDetailModal: React.FC<Props> = ({
  card,
  noseShapes = DEFAULT_NOSE_SHAPES,
  onClose,
  onSendMarriageRequest,
  onRequestFeatures,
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

  const c = card.compatibility;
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
    setError('');
    try {
      await onRequestFeatures(card.id);
      setFeedback('تم إرسال طلب معرفة الملامح إلى صاحب الملف.');
    } catch (err: any) {
      setError(err.message);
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
    <div className="fixed inset-0 z-50 bg-[#111318]/55 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto">
      <div className="mithaq-enter w-full max-w-2xl max-h-[90vh] flex flex-col bg-white rounded-[32px] border border-[#e7e9ee] overflow-hidden my-auto">
        {/* Header */}
        <div className="px-6 py-5 border-b border-[#e7e9ee] flex items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <UnifiedAvatar gender={card.gender} size={56} />
            <div className="min-w-0">
              <h2 className="text-xl font-bold text-[#111318] truncate">{card.displayName}</h2>
              <p className="text-xs text-[#5f6470] mt-0.5 tabular-nums">
                {card.age} سنة · {card.governorate} · {card.maritalStatus} · {card.education}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-[#f6f7f9] grid place-items-center text-[#5f6470] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-6">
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

          {/* Mutual Compatibility Breakdown */}
          <div className="p-5 rounded-3xl bg-[#f6f7f9] border border-[#e7e9ee] space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-bold text-base text-[#111318]">تحليل التوافق المتبادل</h3>
                <p className="text-[11px] text-[#5f6470] mt-0.5">
                  مناسبتك له: {c.aToB}% · مناسبته لك: {c.bToA}%
                </p>
              </div>
              <div className="text-left">
                <div className="text-3xl font-bold text-[#0a63e0] tabular-nums">{c.overall}%</div>
                <div className="text-[11px] text-[#5f6470]">التوافق العام</div>
              </div>
            </div>

            {!c.meetsMandatory && (
              <div className="p-3 rounded-xl bg-[#fffbeb] border border-[#fde68a] text-xs text-[#92400e]">
                تنبيه: لم يتحقق شرط أساسي واحد أو أكثر ({c.mandatoryIssues.join('، ')}). لذا لا يُعرض الملف كتوافق كامل.
              </div>
            )}

            <div className="grid sm:grid-cols-2 gap-3.5">
              <MeterRow label="التوافق الفكري" value={c.intellectual} />
              <MeterRow label="التوافق الاجتماعي" value={c.social} />
              <MeterRow label="التوافق في نمط الحياة" value={c.lifestyle} />
              <MeterRow label="التوافق في المواصفات" value={c.specs} />
            </div>

            {/* Reasons & Differences */}
            <div className="grid sm:grid-cols-2 gap-3 pt-2 border-t border-[#e7e9ee] text-xs leading-6">
              <div>
                <div className="font-bold text-[#15803d] mb-1">أسباب التوافق:</div>
                {c.reasons.length > 0 ? (
                  c.reasons.map((r, i) => <div key={i}>• {r}</div>)
                ) : (
                  <div className="text-[#5f6470]">يتم حساب التفاصيل بناءً على الملف.</div>
                )}
              </div>
              <div>
                <div className="font-bold text-[#b45309] mb-1">نقاط للاهتمام والحوار:</div>
                {c.differences.length > 0 ? (
                  c.differences.map((d, i) => <div key={i}>• {d}</div>)
                ) : (
                  <div className="text-[#5f6470]">لا توجد خلافات جوهرية مسجلة.</div>
                )}
              </div>
            </div>

            <p className="text-[11px] text-[#5f6470] pt-1">
              نسبة التوافق هي نتيجة حسابية مبنية على البيانات المدخلة وليست ضماناً للتوافق الحقيقي أو تنبؤاً بنجاح الزواج.
            </p>
          </div>

          {/* Core Info */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-sm">
            <div className="p-3 rounded-2xl bg-[#f6f7f9]">
              <div className="text-[11px] text-[#5f6470]">العمل</div>
              <div className="font-medium mt-0.5">{card.occupation}</div>
            </div>
            <div className="p-3 rounded-2xl bg-[#f6f7f9]">
              <div className="text-[11px] text-[#5f6470]">الطول</div>
              <div className="font-medium mt-0.5 tabular-nums">{card.heightCm} سم</div>
            </div>
            <div className="p-3 rounded-2xl bg-[#f6f7f9]">
              <div className="text-[11px] text-[#5f6470]">الالتزام الديني</div>
              <div className="font-medium mt-0.5">{card.religiosity}</div>
            </div>
            <div className="p-3 rounded-2xl bg-[#f6f7f9]">
              <div className="text-[11px] text-[#5f6470]">الديانة</div>
              <div className="font-medium mt-0.5">{card.religion}</div>
            </div>
            {card.sect && (
              <div className="p-3 rounded-2xl bg-[#f6f7f9]">
                <div className="text-[11px] text-[#5f6470]">المذهب (اختياري)</div>
                <div className="font-medium mt-0.5">{card.sect}</div>
              </div>
            )}
            {card.weightKg && (
              <div className="p-3 rounded-2xl bg-[#f6f7f9]">
                <div className="text-[11px] text-[#5f6470]">الوزن</div>
                <div className="font-medium mt-0.5 tabular-nums">{card.weightKg} كغم</div>
              </div>
            )}
          </div>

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

          {/* Consent-Gated Neutral Facial Features */}
          <div className="p-5 rounded-3xl border border-[#e7e9ee] space-y-4">
            <h4 className="font-bold text-base text-[#111318]">وصف الملامح المحايد (بدون صور)</h4>
            {card.features ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-center text-xs">
                <div className="p-3 rounded-2xl bg-[#f6f7f9]">
                  <FeatureIllustration type="eyes" value={card.features.eyeShape} />
                  <div className="font-medium mt-1">العيون: {card.features.eyeShape}</div>
                </div>
                <div className="p-3 rounded-2xl bg-[#f6f7f9]">
                  <FeatureIllustration type="eyebrows" value={card.features.eyebrowLength} />
                  <div className="font-medium mt-1">الحواجب: {card.features.eyebrowLength} / {card.features.eyebrowDensity}</div>
                </div>
                <div className="p-3 rounded-2xl bg-[#f6f7f9]">
                  <FeatureIllustration type="nose" value={card.features.noseShapeId} noseShape={noseObj} />
                  <div className="font-medium mt-1">{noseObj?.label || 'أنف متناسق'}</div>
                </div>
                <div className="p-3 rounded-2xl bg-[#f6f7f9]">
                  <FeatureIllustration type="smile" value={card.features.smileType} skinToneIndex={card.features.skinToneIndex} />
                  <div className="font-medium mt-1">{card.features.smileType}</div>
                </div>
                <div className="p-3 rounded-2xl bg-[#f6f7f9] flex flex-col items-center justify-center">
                  <div
                    className="w-10 h-10 rounded-full border border-black/10 mb-1.5"
                    style={{ backgroundColor: SKIN_TONES[card.features.skinToneIndex]?.hex || '#BA906F' }}
                  />
                  <div className="font-medium">{SKIN_TONES[card.features.skinToneIndex]?.label || 'حنطية'}</div>
                </div>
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
                  onClick={handleFeatures}
                  className="px-5 py-2.5 rounded-full bg-[#eef4fd] text-[#0a63e0] text-sm font-semibold hover:bg-[#e1ecfc] flex items-center gap-1.5 cursor-pointer"
                >
                  <Sparkles className="w-4 h-4" />
                  <span>مهتم بمعرفة الملامح؟</span>
                </button>
              </div>
            )}
            <p className="text-[11px] text-[#5f6470] text-center pt-2 border-t border-[#e7e9ee] leading-6">
              {NO_PHOTOS_QUOTE}
            </p>
          </div>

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
