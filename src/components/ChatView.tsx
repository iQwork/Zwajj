import React, { useEffect, useRef, useState } from 'react';
import type { DocumentData, QueryDocumentSnapshot } from 'firebase/firestore';
import {
  ArrowRight,
  Ban,
  Check,
  CheckCheck,
  Clock,
  Flag,
  MoreVertical,
  Send,
  ShieldAlert,
  Square,
  UserCircle2,
  Volume2,
  VolumeX,
  XCircle,
} from 'lucide-react';
import { QURAN_REMINDER } from '../../shared/constants.ts';
import {
  canSpeakArabic,
  isChatSoundEnabled,
  playReceiveSound,
  playSendSound,
  setChatSoundEnabled,
  speakArabicText,
  stopSpeaking,
} from '../lib/chatSound.ts';
import {
  blockUser,
  createReport,
  endConversation,
  formatPresence,
  loadOlderMessages,
  markReminderSeen,
  sendChatMessage,
  setTypingFlag,
  subscribeConversationMeta,
  subscribeMessages,
  subscribeUserPresence,
} from '../lib/firebaseService.ts';
import type { ChatMessage, Conversation } from '../../shared/types.ts';
import { UnifiedAvatar } from './Avatars.tsx';

interface Props {
  conversation: Conversation;
  currentUserId: string;
  isAdminReadOnly?: boolean;
  onBack: () => void;
  onViewProfile?: (userId: string) => void;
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
  onViewProfile,
  onConversationClosed,
}) => {
  const otherId =
    conversation.participantA === currentUserId
      ? conversation.participantB
      : conversation.participantA;

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [olderCursor, setOlderCursor] = useState<QueryDocumentSnapshot<DocumentData> | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [otherTyping, setOtherTyping] = useState(false);
  const [otherPresence, setOtherPresence] = useState<{ isOnline: boolean; lastSeenAt?: string }>({
    isOnline: Boolean(conversation.otherUser?.isOnline),
    lastSeenAt: conversation.otherUser?.lastSeenAt,
  });
  const [showQuranReminder, setShowQuranReminder] = useState(false);
  const [reportTarget, setReportTarget] = useState<ChatMessage | null>(null);
  const [reportReason, setReportReason] = useState('');
  const [statusNote, setStatusNote] = useState('');
  const [convStatus, setConvStatus] = useState(conversation.status);
  const [menuOpen, setMenuOpen] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(() => isChatSoundEnabled());
  const [speakingMsgId, setSpeakingMsgId] = useState<string | null>(null);
  const [tick, setTick] = useState(0);

  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const typingTimerRef = useRef<number | null>(null);
  const isTypingSentRef = useRef(false);
  const reminderCheckedRef = useRef(false);
  const initialLoadDoneRef = useRef(false);
  const seenMsgIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    setLoading(true);
    setError('');
    setMenuOpen(false);
    reminderCheckedRef.current = false;
    initialLoadDoneRef.current = false;
    seenMsgIdsRef.current = new Set();

    const unsubMsgs = subscribeMessages(
      conversation.id,
      isAdminReadOnly,
      (items, lastDoc, more) => {
        if (!isAdminReadOnly && initialLoadDoneRef.current) {
          const hasNewIncoming = items.some(
            (m) => !seenMsgIdsRef.current.has(m.id) && m.senderId !== currentUserId
          );
          if (hasNewIncoming) {
            playReceiveSound();
          }
        }
        items.forEach((m) => seenMsgIdsRef.current.add(m.id));
        initialLoadDoneRef.current = true;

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

    const unsubPresence = !isAdminReadOnly
      ? subscribeUserPresence(otherId, (p) => setOtherPresence(p))
      : () => {};

    const timer = window.setInterval(() => setTick((t) => t + 1), 15000);
    return () => {
      unsubMsgs();
      unsubMeta();
      unsubPresence();
      stopSpeaking();
      window.clearInterval(timer);
      if (typingTimerRef.current) window.clearTimeout(typingTimerRef.current);
      if (isTypingSentRef.current && !isAdminReadOnly) {
        void setTypingFlag(conversation, false);
      }
    };
  }, [conversation.id, currentUserId, isAdminReadOnly, otherId]);

  const toggleSound = () => {
    const next = !soundEnabled;
    setSoundEnabled(next);
    setChatSoundEnabled(next);
    if (next) playReceiveSound();
  };

  const toggleSpeak = (msg: ChatMessage) => {
    if (speakingMsgId === msg.id) {
      stopSpeaking();
      setSpeakingMsgId(null);
      return;
    }
    setSpeakingMsgId(msg.id);
    speakArabicText(msg.text, () => setSpeakingMsgId(null));
  };

  const loadOlder = async () => {
    if (!olderCursor || loadingMore) return;
    setLoadingMore(true);
    try {
      const res = await loadOlderMessages(conversation.id, olderCursor);
      setMessages((prev) => {
        const seen = new Set(prev.map((m) => m.id));
        const uniqueOlder = res.items.filter((m) => !seen.has(m.id));
        uniqueOlder.forEach((m) => seenMsgIdsRef.current.add(m.id));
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

  const adjustTextareaHeight = () => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 112)}px`;
  };

  // Debounced typing indicator to stay quota-friendly
  const handleTyping = (val: string) => {
    setText(val);
    adjustTextareaHeight();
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

  const submitMessage = async () => {
    if (isAdminReadOnly || !text.trim() || sending || convStatus !== 'active') return;
    const outgoing = text.trim();
    setError('');
    setSending(true);
    try {
      await sendChatMessage(conversation.id, outgoing);
      playSendSound();
      setText('');
      if (inputRef.current) {
        inputRef.current.style.height = 'auto';
        inputRef.current.focus();
      }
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

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    void submitMessage();
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey && !('ontouchstart' in window)) {
      e.preventDefault();
      void submitMessage();
    }
  };

  const handleEndConversation = async () => {
    setMenuOpen(false);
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
    setMenuOpen(false);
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
  const presence = formatPresence(otherPresence.isOnline, otherPresence.lastSeenAt);
  const ttsSupported = canSpeakArabic();

  const shellClass = isAdminReadOnly
    ? 'flex flex-col h-[calc(100vh-140px)] min-h-[520px] bg-[#edf2f7] rounded-[24px] border border-[#e7e9ee] overflow-hidden'
    : 'fixed inset-0 z-40 flex flex-col h-[100dvh] w-full bg-[#edf2f7]';

  return (
    <div className={shellClass}>
      {/* WhatsApp-Style Top Header */}
      <header className="shrink-0 bg-white border-b border-[#dfe5ee] px-2.5 sm:px-4 h-16 flex items-center justify-between gap-2 shadow-2xs relative z-20">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <button
            type="button"
            onClick={() => {
              stopSpeaking();
              onBack();
            }}
            className="w-10 h-10 rounded-full hover:bg-[#f1f4f9] grid place-items-center text-[#111318] shrink-0 cursor-pointer"
            aria-label="رجوع إلى قائمة المحادثات"
          >
            <ArrowRight className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={() => !isAdminReadOnly && onViewProfile?.(otherId)}
            className={`flex items-center gap-2.5 min-w-0 flex-1 text-right py-1 rounded-xl ${
              !isAdminReadOnly && onViewProfile ? 'hover:bg-[#f6f7f9] px-1.5 cursor-pointer' : 'cursor-default'
            }`}
          >
            <div className="relative shrink-0">
              <UnifiedAvatar gender={conversation.otherUser?.gender || 'male'} size={42} />
              {!isAdminReadOnly && presence.isNowOnline && (
                <span
                  className="absolute bottom-0 left-0 w-3 h-3 rounded-full bg-[#16a34a] border-2 border-white"
                  aria-hidden="true"
                />
              )}
            </div>
            <div className="min-w-0">
              <div className="font-bold text-[15px] text-[#111318] truncate leading-tight">
                {isAdminReadOnly
                  ? 'إشراف أمني صامت (للقراءة فقط)'
                  : conversation.otherUser?.displayName || 'محادثة خاصة'}
              </div>
              <div
                className={`text-[11px] truncate mt-0.5 flex items-center gap-1 ${
                  otherTyping
                    ? 'text-[#0a63e0] font-semibold'
                    : presence.isNowOnline && !isAdminReadOnly
                      ? 'text-[#16a34a] font-medium'
                      : 'text-[#5f6470]'
                }`}
              >
                {isAdminReadOnly ? (
                  'مراقبة للقراءة فقط'
                ) : otherTyping ? (
                  'يكتب الآن...'
                ) : (
                  <span>{presence.label}</span>
                )}
              </div>
            </div>
          </button>
        </div>

        {/* Clean Header Icons */}
        <div className="flex items-center gap-1 shrink-0">
          {!isAdminReadOnly && (
            <button
              type="button"
              onClick={toggleSound}
              title={soundEnabled ? 'كتم صوت الإشعارات والردود' : 'تفعيل صوت الإشعارات والردود'}
              aria-label={soundEnabled ? 'كتم الصوت' : 'تفعيل الصوت'}
              className={`w-10 h-10 rounded-full grid place-items-center transition-colors cursor-pointer ${
                soundEnabled ? 'text-[#0a63e0] bg-[#eef4fd]' : 'text-[#5f6470] hover:bg-[#f1f4f9]'
              }`}
            >
              {soundEnabled ? <Volume2 className="w-[18px] h-[18px]" /> : <VolumeX className="w-[18px] h-[18px]" />}
            </button>
          )}

          {!isAdminReadOnly && (
            <div className="relative">
              <button
                type="button"
                onClick={() => setMenuOpen((v) => !v)}
                aria-label="خيارات المحادثة"
                className="w-10 h-10 rounded-full hover:bg-[#f1f4f9] grid place-items-center text-[#111318] cursor-pointer"
              >
                <MoreVertical className="w-5 h-5" />
              </button>

              {menuOpen && (
                <>
                  <div className="fixed inset-0 z-10" onClick={() => setMenuOpen(false)} />
                  <div className="absolute left-0 top-11 z-20 w-52 bg-white rounded-2xl border border-[#e7e9ee] shadow-xl py-1.5 text-sm mithaq-enter">
                    {onViewProfile && (
                      <button
                        type="button"
                        onClick={() => {
                          setMenuOpen(false);
                          onViewProfile(otherId);
                        }}
                        className="w-full px-4 py-2.5 flex items-center gap-2.5 text-[#111318] hover:bg-[#f6f7f9] text-right cursor-pointer"
                      >
                        <UserCircle2 className="w-4 h-4 text-[#0a63e0]" />
                        <span>عرض الملف والملامح</span>
                      </button>
                    )}
                    {convStatus === 'active' && (
                      <>
                        <button
                          type="button"
                          onClick={handleEndConversation}
                          className="w-full px-4 py-2.5 flex items-center gap-2.5 text-[#5f6470] hover:bg-[#f6f7f9] text-right cursor-pointer"
                        >
                          <XCircle className="w-4 h-4" />
                          <span>إنهاء التواصل</span>
                        </button>
                        <button
                          type="button"
                          onClick={handleBlock}
                          className="w-full px-4 py-2.5 flex items-center gap-2.5 text-[#b91c1c] hover:bg-[#fef2f2] text-right cursor-pointer"
                        >
                          <Ban className="w-4 h-4" />
                          <span>حظر المستخدم</span>
                        </button>
                      </>
                    )}
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </header>

      {/* Compact Safety Notice */}
      <div className="shrink-0 px-3 py-1.5 bg-[#f7f9fc] border-b border-[#e3e8f0] flex items-center justify-center gap-1.5 text-[11px] text-[#5f6470] text-center">
        <ShieldAlert className="w-3.5 h-3.5 text-[#0a63e0] shrink-0" />
        <span className="truncate">
          {isAdminReadOnly
            ? 'وضع الإشراف الصامت للقراءة فقط.'
            : 'رسائل نصية تُحذف بعد 60 دقيقة تلقائياً · للإدارة حق الاطلاع الأمني للقراءة فقط'}
        </span>
      </div>

      {/* Quranic Reminder Banner */}
      {showQuranReminder && (
        <div className="shrink-0 px-5 py-3.5 bg-[#0b1a45] text-white text-center mithaq-enter">
          <p className="text-[11px] text-[#f4d58a]">قال تعالى:</p>
          <p className="text-base sm:text-lg font-bold mt-0.5">{QURAN_REMINDER.verse}</p>
          <p className="text-[11px] text-[#c4cdea] mt-0.5">{QURAN_REMINDER.source}</p>
        </div>
      )}

      {statusNote && (
        <div className="shrink-0 px-4 py-2 bg-[#eef4fd] text-[#0a63e0] text-xs text-center font-medium">
          {statusNote}
        </div>
      )}

      {/* Messages Area */}
      <div className="flex-1 overflow-y-auto px-3 sm:px-5 py-3">
        <div className="max-w-3xl mx-auto space-y-2">
          {hasMore && (
            <div className="text-center pb-2">
              <button
                type="button"
                disabled={loadingMore}
                onClick={loadOlder}
                className="px-4 py-1.5 rounded-full bg-white border border-[#dce3ec] text-xs text-[#0a63e0] font-medium shadow-2xs cursor-pointer"
              >
                {loadingMore ? 'جاري التحميل...' : 'تحميل رسائل أقدم'}
              </button>
            </div>
          )}

          {loading ? (
            <div className="py-16 text-center text-sm text-[#5f6470]">جاري تحميل المحادثة...</div>
          ) : messages.length === 0 ? (
            <div className="py-16 px-4 text-center space-y-2 max-w-sm mx-auto">
              <div className="bg-white/90 border border-[#dfe5ee] rounded-2xl p-5 shadow-2xs space-y-1.5">
                <p className="text-sm font-bold text-[#111318]">بدأت المحادثة الرسمية</p>
                <p className="text-xs text-[#5f6470] leading-6">
                  الرسائل نصية فقط وتُحذف نهائياً بعد 60 دقيقة من إرسالها. ابدأ بحديث هادئ ومحترم.
                </p>
              </div>
            </div>
          ) : (
            messages.map((m) => {
              const isMine = !isAdminReadOnly && m.senderId === currentUserId;
              const isSpeaking = speakingMsgId === m.id;
              return (
                <div
                  key={m.id}
                  className={`flex items-end gap-1.5 ${isMine ? 'justify-start' : 'justify-end'}`}
                >
                  <div
                    className={`relative max-w-[85%] sm:max-w-[70%] px-3.5 pt-2 pb-1.5 shadow-2xs break-words ${
                      isMine
                        ? 'bg-[#0a63e0] text-white rounded-2xl rounded-tr-sm'
                        : 'bg-white text-[#111318] border border-[#e0e6ef] rounded-2xl rounded-tl-sm'
                    }`}
                  >
                    {isAdminReadOnly && (
                      <div className="text-[10px] font-bold text-[#0a63e0] mb-0.5">{m.senderId}</div>
                    )}
                    <p className="text-[15px] leading-[1.6] whitespace-pre-wrap">{m.text}</p>
                    <div
                      className={`mt-1 flex items-center justify-end gap-1.5 text-[10px] tabular-nums ${
                        isMine ? 'text-white/80' : 'text-[#6c727f]'
                      }`}
                    >
                      <span className="inline-flex items-center gap-0.5 opacity-90">
                        <Clock className="w-2.5 h-2.5" />
                        {remainingMinutes(m.expiresAt)}
                      </span>
                      <span>
                        {new Date(m.createdAt).toLocaleTimeString('ar-IQ', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                      {isMine &&
                        (m.status === 'read' ? (
                          <CheckCheck className="w-3.5 h-3.5 text-[#a5f3fc]" />
                        ) : (
                          <Check className="w-3.5 h-3.5" />
                        ))}
                    </div>
                  </div>

                  {/* Quick Reply Actions Beside Received Message (Hear Reply + Report) */}
                  {!isMine && !isAdminReadOnly && (
                    <div className="flex flex-col gap-1 shrink-0 pb-0.5">
                      {ttsSupported && (
                        <button
                          type="button"
                          onClick={() => toggleSpeak(m)}
                          title={isSpeaking ? 'إيقاف الاستماع' : 'استماع للرد'}
                          aria-label={isSpeaking ? 'إيقاف الاستماع' : 'استماع للرد'}
                          className={`w-7 h-7 rounded-full grid place-items-center transition-colors cursor-pointer ${
                            isSpeaking
                              ? 'bg-[#0a63e0] text-white'
                              : 'bg-white/90 text-[#0a63e0] border border-[#dfe5ee] hover:bg-[#eef4fd]'
                          }`}
                        >
                          {isSpeaking ? (
                            <Square className="w-3 h-3 fill-current" />
                          ) : (
                            <Volume2 className="w-3.5 h-3.5" />
                          )}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setReportTarget(m)}
                        title="الإبلاغ عن هذه الرسالة"
                        aria-label="الإبلاغ عن هذه الرسالة"
                        className="w-7 h-7 rounded-full bg-white/80 text-[#7c8391] border border-[#e3e8f0] hover:text-[#dc2626] grid place-items-center cursor-pointer"
                      >
                        <Flag className="w-3 h-3" />
                      </button>
                    </div>
                  )}
                </div>
              );
            })
          )}
          <div ref={bottomRef} />
        </div>
      </div>

      {error && (
        <div className="shrink-0 px-4 py-2 bg-[#fef2f2] border-t border-[#fecaca] text-[#991b1b] text-xs text-center leading-6">
          {error}
        </div>
      )}

      {/* WhatsApp-Exact Bottom Composer Bar */}
      {!isAdminReadOnly && (
        convStatus === 'active' ? (
          <form
            onSubmit={handleSend}
            className="shrink-0 bg-[#f0f3f7] border-t border-[#dce2ec] px-2.5 sm:px-4 pt-2 pb-[max(0.6rem,env(safe-area-inset-bottom))]"
          >
            <div className="max-w-3xl mx-auto flex items-end gap-2 w-full">
              <div className="flex-1 min-w-0 bg-white rounded-[26px] border border-[#d6dde8] px-4 py-2 flex items-end shadow-2xs focus-within:border-[#0a63e0] transition-colors">
                <textarea
                  ref={inputRef}
                  rows={1}
                  maxLength={1500}
                  value={text}
                  onChange={(e) => handleTyping(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder="اكتب رسالة..."
                  className="w-full max-h-28 text-[15px] leading-6 text-[#111318] placeholder:text-[#868e9c] bg-transparent resize-none focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={sending || !text.trim()}
                className="w-12 h-12 rounded-full bg-[#0a63e0] text-white grid place-items-center shrink-0 shadow-sm disabled:opacity-45 hover:bg-[#0852ba] active:scale-95 transition-all cursor-pointer"
                aria-label="إرسال الرسالة"
              >
                <Send className="w-5 h-5 -scale-x-100" />
              </button>
            </div>
          </form>
        ) : (
          <div className="shrink-0 p-4 pb-[max(1rem,env(safe-area-inset-bottom))] text-center text-xs text-[#5f6470] bg-[#f0f3f7] border-t border-[#dce2ec]">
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
