import React, { useEffect, useRef, useState } from 'react';
import type { DocumentData, QueryDocumentSnapshot } from 'firebase/firestore';
import { ArrowRight, Ban, Check, CheckCheck, Clock, Flag, Send, ShieldAlert, XCircle } from 'lucide-react';
import { QURAN_REMINDER } from '../../shared/constants.ts';
import {
  blockUser,
  createReport,
  endConversation,
  loadOlderMessages,
  markReminderSeen,
  sendChatMessage,
  setTypingFlag,
  subscribeConversationMeta,
  subscribeMessages,
} from '../lib/firebaseService.ts';
import type { ChatMessage, Conversation } from '../../shared/types.ts';
import { UnifiedAvatar } from './Avatars.tsx';

interface Props {
  conversation: Conversation;
  currentUserId: string;
  isAdminReadOnly?: boolean;
  onBack: () => void;
  onConversationClosed?: () => void;
}

function remainingMinutes(expiresAt: string): string {
  const diffMs = new Date(expiresAt).getTime() - Date.now();
  if (diffMs <= 0) return 'منتهية';
  const mins = Math.ceil(diffMs / 60000);
  if (mins >= 60) return '60 د';
  return `${mins} د`;
}

export const ChatView: React.FC<Props> = ({
  conversation,
  currentUserId,
  isAdminReadOnly = false,
  onBack,
  onConversationClosed,
}) => {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [olderCursor, setOlderCursor] = useState<QueryDocumentSnapshot<DocumentData> | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [otherTyping, setOtherTyping] = useState(false);
  const [showQuranReminder, setShowQuranReminder] = useState(false);
  const [reportTarget, setReportTarget] = useState<ChatMessage | null>(null);
  const [reportReason, setReportReason] = useState('');
  const [statusNote, setStatusNote] = useState('');
  const [convStatus, setConvStatus] = useState(conversation.status);
  const [tick, setTick] = useState(0);

  const bottomRef = useRef<HTMLDivElement>(null);
  const typingTimerRef = useRef<number | null>(null);
  const isTypingSentRef = useRef(false);
  const reminderCheckedRef = useRef(false);

  useEffect(() => {
    setLoading(true);
    setError('');
    reminderCheckedRef.current = false;

    const unsubMsgs = subscribeMessages(
      conversation.id,
      isAdminReadOnly,
      (items, lastDoc, more) => {
        setMessages(items);
        setOlderCursor(lastDoc);
        setHasMore(more);
        setLoading(false);
        setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }), 40);
      },
      (msg) => {
        setError(msg);
        setLoading(false);
      }
    );

    const unsubMeta = subscribeConversationMeta(conversation.id, (meta) => {
      setConvStatus(meta.status);
      const amA = conversation.participantA === currentUserId;
      setOtherTyping(!isAdminReadOnly && (amA ? meta.typingB : meta.typingA));

      if (!isAdminReadOnly && !reminderCheckedRef.current) {
        reminderCheckedRef.current = true;
        const seen = amA ? meta.hasSeenReminderA : meta.hasSeenReminderB;
        if (!seen) {
          setShowQuranReminder(true);
          void markReminderSeen(conversation);
          setTimeout(() => setShowQuranReminder(false), 6500);
        }
      }
    });

    const timer = window.setInterval(() => setTick((t) => t + 1), 30000);
    return () => {
      unsubMsgs();
      unsubMeta();
      window.clearInterval(timer);
      if (isTypingSentRef.current && !isAdminReadOnly) {
        void setTypingFlag(conversation, false);
      }
    };
  }, [conversation.id, currentUserId, isAdminReadOnly]);

  const loadOlder = async () => {
    if (!olderCursor || loadingMore) return;
    setLoadingMore(true);
    try {
      const res = await loadOlderMessages(conversation.id, olderCursor);
      setMessages((prev) => {
        const seen = new Set(prev.map((m) => m.id));
        const uniqueOlder = res.items.filter((m) => !seen.has(m.id));
        return [...uniqueOlder, ...prev];
      });
      setOlderCursor(res.lastDoc);
      setHasMore(res.hasMore);
    } catch (err: any) {
      setError(err.message || 'تعذر تحميل الرسائل الأقدم.');
    } finally {
      setLoadingMore(false);
    }
  };

  // Debounced typing indicator to stay very quota-friendly
  const handleTyping = (val: string) => {
    setText(val);
    if (isAdminReadOnly) return;
    const hasText = val.length > 0;
    if (hasText && !isTypingSentRef.current) {
      isTypingSentRef.current = true;
      void setTypingFlag(conversation, true);
    }
    if (typingTimerRef.current) window.clearTimeout(typingTimerRef.current);
    typingTimerRef.current = window.setTimeout(() => {
      if (isTypingSentRef.current) {
        isTypingSentRef.current = false;
        void setTypingFlag(conversation, false);
      }
    }, 2200);
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isAdminReadOnly || !text.trim() || sending || convStatus !== 'active') return;
    setError('');
    setSending(true);
    try {
      await sendChatMessage(conversation.id, text.trim());
      setText('');
      if (isTypingSentRef.current) {
        isTypingSentRef.current = false;
        void setTypingFlag(conversation, false);
      }
    } catch (err: any) {
      setError(err.message || 'تعذر إرسال الرسالة.');
    } finally {
      setSending(false);
    }
  };

  const handleEndConversation = async () => {
    try {
      await endConversation(conversation.id);
      setConvStatus('ended');
      setStatusNote('تم إنهاء التواصل.');
      onConversationClosed?.();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const handleBlock = async () => {
    const otherId = conversation.participantA === currentUserId ? conversation.participantB : conversation.participantA;
    try {
      await blockUser(otherId, conversation.id);
      setConvStatus('blocked');
      setStatusNote('تم حظر الطرف الآخر وإغلاق المحادثة.');
      onConversationClosed?.();
    } catch (err: any) {
      setError(err.message);
    }
  };

  const submitReport = async () => {
    if (!reportTarget || reportReason.trim().length < 3) return;
    try {
      await createReport({
        reportedUserId: reportTarget.senderId,
        conversationId: conversation.id,
        messageId: reportTarget.id,
        messageSnippet: reportTarget.text.slice(0, 260),
        reason: reportReason.trim(),
      });
      setReportTarget(null);
      setReportReason('');
      setStatusNote('تم إرسال البلاغ لمراجعته من قبل الإدارة بسرية.');
    } catch (err: any) {
      setError(err.message);
    }
  };

  void tick;

  return (
    <div className="flex flex-col h-[calc(100vh-88px)] min-h-[520px] bg-white rounded-[28px] border border-[#e7e9ee] overflow-hidden">
      {/* Chat Header */}
      <div className="px-4 py-3.5 border-b border-[#e7e9ee] flex items-center justify-between gap-3 bg-white">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="w-9 h-9 rounded-full bg-[#f6f7f9] grid place-items-center text-[#111318] shrink-0 cursor-pointer"
            aria-label="رجوع"
          >
            <ArrowRight className="w-4 h-4" />
          </button>
          <UnifiedAvatar gender={conversation.otherUser?.gender || 'male'} size={40} />
          <div className="min-w-0">
            <div className="font-bold text-sm text-[#111318] truncate">
              {isAdminReadOnly
                ? 'إشراف أمني صامت (للقراءة فقط)'
                : conversation.otherUser?.displayName || 'محادثة خاصة'}
            </div>
            <div className="text-[11px] text-[#5f6470]">
              {otherTyping ? 'يكتب الآن...' : 'رسائل نصية فقط · تُحذف بعد 60 دقيقة'}
            </div>
          </div>
        </div>

        {!isAdminReadOnly && convStatus === 'active' && (
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={handleEndConversation}
              title="إنهاء التواصل"
              className="px-3 py-1.5 rounded-full bg-[#f6f7f9] text-xs font-medium text-[#5f6470] hover:text-[#111318] flex items-center gap-1 cursor-pointer"
            >
              <XCircle className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">إنهاء</span>
            </button>
            <button
              type="button"
              onClick={handleBlock}
              title="حظر المستخدم"
              className="px-3 py-1.5 rounded-full bg-[#fef2f2] text-xs font-medium text-[#b91c1c] hover:bg-[#fee2e2] flex items-center gap-1 cursor-pointer"
            >
              <Ban className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">حظر</span>
            </button>
          </div>
        )}
      </div>

      {/* Clear Ephemeral & Safety Notice */}
      <div className="px-4 py-2 bg-[#f6f7f9] border-b border-[#e7e9ee] flex items-center gap-2 text-[11px] text-[#5f6470]">
        <ShieldAlert className="w-3.5 h-3.5 text-[#0a63e0] shrink-0" />
        <span>
          {isAdminReadOnly
            ? 'وضع المراقبة الأمنية الصامتة للقراءة فقط — لا يمكن إرسال رسائل أو إظهار وجودك.'
            : 'سيتم حذف الرسائل تلقائياً وبشكل نهائي بعد مرور 60 دقيقة من وقت إرسال كل رسالة. وللأمان يحق للإدارة الاطلاع عليها للقراءة فقط.'}
        </span>
      </div>

      {/* Quranic Reminder Banner */}
      {showQuranReminder && (
        <div className="px-5 py-4 bg-[#0b1a45] text-white text-center mithaq-enter">
          <p className="text-xs text-[#f4d58a]">قال تعالى:</p>
          <p className="text-lg font-bold mt-1">{QURAN_REMINDER.verse}</p>
          <p className="text-[11px] text-[#c4cdea] mt-0.5">{QURAN_REMINDER.source}</p>
        </div>
      )}

      {statusNote && (
        <div className="px-4 py-2 bg-[#eef4fd] text-[#0a63e0] text-xs text-center">{statusNote}</div>
      )}

      {/* Messages List */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-[#f6f7f9]/60">
        {hasMore && (
          <div className="text-center pb-2">
            <button
              type="button"
              disabled={loadingMore}
              onClick={loadOlder}
              className="px-4 py-1.5 rounded-full bg-white border border-[#e7e9ee] text-xs text-[#0a63e0] font-medium cursor-pointer"
            >
              {loadingMore ? 'جاري التحميل...' : 'تحميل رسائل أقدم'}
            </button>
          </div>
        )}

        {loading ? (
          <div className="py-12 text-center text-sm text-[#5f6470]">جاري الاتصال بـ Firebase Firestore...</div>
        ) : messages.length === 0 ? (
          <div className="py-14 text-center space-y-2">
            <p className="text-sm font-semibold text-[#111318]">لا توجد رسائل نشطة حالياً</p>
            <p className="text-xs text-[#5f6470]">
              تُحفظ الرسائل لمدة 60 دقيقة فقط ثم تُحذف نهائياً من قاعدة البيانات. ابدأ بحديث محترم وجاد.
            </p>
          </div>
        ) : (
          messages.map((m) => {
            const isMine = !isAdminReadOnly && m.senderId === currentUserId;
            return (
              <div
                key={m.id}
                className={`flex flex-col ${isMine ? 'items-start' : 'items-end'}`}
              >
                <div
                  className={`max-w-[82%] sm:max-w-[68%] rounded-2xl px-4 py-2.5 text-sm leading-7 break-words ${
                    isMine
                      ? 'bg-[#0a63e0] text-white rounded-br-md'
                      : 'bg-white border border-[#e7e9ee] text-[#111318] rounded-bl-md'
                  }`}
                >
                  {isAdminReadOnly && (
                    <div className="text-[10px] font-bold text-[#0a63e0] mb-0.5">{m.senderId}</div>
                  )}
                  <p className="whitespace-pre-wrap">{m.text}</p>
                  <div
                    className={`mt-1 flex items-center justify-end gap-2 text-[10px] tabular-nums ${
                      isMine ? 'text-white/75' : 'text-[#5f6470]'
                    }`}
                  >
                    <span className="inline-flex items-center gap-0.5">
                      <Clock className="w-2.5 h-2.5" />
                      {remainingMinutes(m.expiresAt)}
                    </span>
                    <span>
                      {new Date(m.createdAt).toLocaleTimeString('ar-IQ', { hour: '2-digit', minute: '2-digit' })}
                    </span>
                    {isMine && (
                      m.status === 'read' ? (
                        <CheckCheck className="w-3.5 h-3.5 text-[#a5f3fc]" />
                      ) : (
                        <Check className="w-3.5 h-3.5" />
                      )
                    )}
                    {!isMine && !isAdminReadOnly && (
                      <button
                        type="button"
                        onClick={() => setReportTarget(m)}
                        className="hover:text-[#dc2626] cursor-pointer"
                        title="الإبلاغ عن هذه الرسالة"
                      >
                        <Flag className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      {error && (
        <div className="px-4 py-2.5 bg-[#fef2f2] border-t border-[#fecaca] text-[#991b1b] text-xs leading-6">
          {error}
        </div>
      )}

      {!isAdminReadOnly && (
        convStatus === 'active' ? (
          <form onSubmit={handleSend} className="p-3 border-t border-[#e7e9ee] bg-white flex items-center gap-2">
            <input
              type="text"
              maxLength={1500}
              value={text}
              onChange={(e) => handleTyping(e.target.value)}
              placeholder="اكتب رسالة نصية محترمة (لا صور ولا صوت)..."
              className="flex-1 px-4 py-3 rounded-full bg-[#f6f7f9] border border-[#e7e9ee] text-sm focus:bg-white focus:border-[#0a63e0] focus:outline-none"
            />
            <button
              type="submit"
              disabled={sending || !text.trim()}
              className="w-11 h-11 rounded-full bg-[#0a63e0] text-white grid place-items-center shrink-0 disabled:opacity-40 hover:bg-[#0852ba] transition-colors cursor-pointer"
              aria-label="إرسال الرسالة"
            >
              <Send className="w-4 h-4 -scale-x-100" />
            </button>
          </form>
        ) : (
          <div className="p-4 text-center text-xs text-[#5f6470] bg-[#f6f7f9] border-t border-[#e7e9ee]">
            انتهت هذه المحادثة ولا يمكن إرسال رسائل جديدة.
          </div>
        )
      )}

      {reportTarget && (
        <div className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-white rounded-3xl p-6 space-y-4">
            <h3 className="font-bold text-lg">الإبلاغ عن رسالة مخالفة</h3>
            <p className="text-xs text-[#5f6470] p-3 rounded-xl bg-[#f6f7f9] line-clamp-3">
              “{reportTarget.text}”
            </p>
            <textarea
              rows={3}
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value)}
              placeholder="اكتب سبب البلاغ..."
              className="w-full p-3 rounded-xl bg-[#f6f7f9] border border-[#e7e9ee] text-sm"
            />
            <div className="flex gap-2">
              <button
                type="button"
                onClick={submitReport}
                className="flex-1 py-2.5 rounded-full bg-[#dc2626] text-white text-sm font-medium cursor-pointer"
              >
                إرسال البلاغ
              </button>
              <button
                type="button"
                onClick={() => setReportTarget(null)}
                className="px-5 py-2.5 rounded-full bg-[#f6f7f9] text-sm cursor-pointer"
              >
                إلغاء
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
