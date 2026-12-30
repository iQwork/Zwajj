import React, { useEffect, useRef, useState } from 'react';
import type { DocumentData, QueryDocumentSnapshot } from 'firebase/firestore';
import {
  AlertTriangle,
  ArrowRight,
  Ban,
  Check,
  CheckCheck,
  ChevronDown,
  Clock,
  Flag,
  Loader2,
  MoreVertical,
  Send,
  ShieldCheck,
  UserCircle2,
  Volume2,
  VolumeX,
  X,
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
  useExternalMeta?: boolean;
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

function formatDayLabel(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const now = new Date();
  const sameDay = (a: Date, b: Date) =>
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate();
  if (sameDay(d, now)) return 'اليوم';
  const yest = new Date(now);
  yest.setDate(now.getDate() - 1);
  if (sameDay(d, yest)) return 'أمس';
  return d.toLocaleDateString('ar-IQ', { weekday: 'short', month: 'short', day: 'numeric' });
}

function dayKey(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

export const ChatView: React.FC<Props> = ({
  conversation,
  currentUserId,
  isAdminReadOnly = false,
  useExternalMeta = false,
  onBack,
  onViewProfile,
  onConversationClosed,
}) => {
  const amA = conversation.participantA === currentUserId;
  const myTypingField: 'typingA' | 'typingB' = amA ? 'typingA' : 'typingB';
  const otherId = amA ? conversation.participantB : conversation.participantA;

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [olderCursor, setOlderCursor] = useState<QueryDocumentSnapshot<DocumentData> | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [moderationWarning, setModerationWarning] = useState<{
    message: string;
    category?: string;
    severity?: number;
    count: number;
  } | null>(null);
  const warningCountRef = useRef(0);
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
  const [showScrollDown, setShowScrollDown] = useState(false);
  const [tick, setTick] = useState(0);

  const scrollAreaRef = useRef<HTMLDivElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const typingStartTimerRef = useRef<number | null>(null);
  const typingStopTimerRef = useRef<number | null>(null);
  const isTypingSentRef = useRef(false);
  const lastTypingWriteMsRef = useRef(0);
  const reminderCheckedRef = useRef(false);
  const initialLoadDoneRef = useRef(false);
  const seenMsgIdsRef = useRef<Set<string>>(new Set());
  const nearBottomRef = useRef(true);

  const scrollToBottom = (behavior: ScrollBehavior = 'smooth') => {
    bottomRef.current?.scrollIntoView({ behavior });
  };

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
        const wasInitial = !initialLoadDoneRef.current;
        if (!isAdminReadOnly && !wasInitial) {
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
        if (wasInitial || nearBottomRef.current) {
          setTimeout(() => scrollToBottom(wasInitial ? 'auto' : 'smooth'), 35);
        }
      },
      (msg) => {
        setError(msg);
        setLoading(false);
      }
    );

    const unsubMeta =
      useExternalMeta && !isAdminReadOnly
        ? () => {}
        : subscribeConversationMeta(conversation.id, (meta) => {
            setConvStatus(meta.status);
            setOtherTyping(!isAdminReadOnly && (amA ? meta.typingB : meta.typingA));

            if (!isAdminReadOnly && !reminderCheckedRef.current) {
              reminderCheckedRef.current = true;
              const seen = amA ? meta.hasSeenReminderA : meta.hasSeenReminderB;
              if (!seen) {
                setShowQuranReminder(true);
                void markReminderSeen(conversation);
                setTimeout(() => setShowQuranReminder(false), 7000);
              }
            }
          });

    const unsubPresence = !isAdminReadOnly
      ? subscribeUserPresence(otherId, (p) => setOtherPresence(p))
      : () => {};

    const timer = window.setInterval(() => setTick((t) => t + 1), 20_000);
    return () => {
      unsubMsgs();
      unsubMeta();
      unsubPresence();
      stopSpeaking();
      window.clearInterval(timer);
      if (typingStartTimerRef.current) window.clearTimeout(typingStartTimerRef.current);
      if (typingStopTimerRef.current) window.clearTimeout(typingStopTimerRef.current);
      if (isTypingSentRef.current && !isAdminReadOnly) {
        isTypingSentRef.current = false;
        void setTypingFlag(conversation, false);
      }
    };
  }, [conversation.id, currentUserId, isAdminReadOnly, useExternalMeta, otherId, amA]);

  // Sync live status, typing & reminder directly from MainWorkspace's subscribeMyConversations stream (0 duplicate listeners!)
  useEffect(() => {
    if (!useExternalMeta || isAdminReadOnly) return;
    setConvStatus(conversation.status);
    setOtherTyping(Boolean(amA ? conversation.typingB : conversation.typingA));
    if (!reminderCheckedRef.current) {
      reminderCheckedRef.current = true;
      const seen = amA ? conversation.hasSeenReminderA : conversation.hasSeenReminderB;
      if (!seen) {
        setShowQuranReminder(true);
        void markReminderSeen(conversation);
        setTimeout(() => setShowQuranReminder(false), 7000);
      }
    }
  }, [
    useExternalMeta,
    isAdminReadOnly,
    amA,
    conversation,
    conversation.status,
    conversation.typingA,
    conversation.typingB,
    conversation.hasSeenReminderA,
    conversation.hasSeenReminderB,
  ]);

  const handleScroll = () => {
    const el = scrollAreaRef.current;
    if (!el) return;
    const distance = el.scrollHeight - el.scrollTop - el.clientHeight;
    const isNear = distance < 140;
    nearBottomRef.current = isNear;
    setShowScrollDown(!isNear && messages.length > 4);
  };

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
    el.style.height = `${Math.min(el.scrollHeight, 120)}px`;
  };

  // Quota-smart typing indicator:
  // - Delays typing=true write by 650ms (ignores accidental single taps)
  // - Throttles repeat writes cleanly (keeps true active without spamming Firestore)
  // - Clears typing=false inside the sendChatMessage writeBatch (0 extra write!)
  const handleTyping = (val: string) => {
    setText(val);
    if (moderationWarning) setModerationWarning(null);
    adjustTextareaHeight();
    if (isAdminReadOnly) return;

    const trimmed = val.trim();
    if (!trimmed) {
      if (typingStartTimerRef.current) {
        window.clearTimeout(typingStartTimerRef.current);
        typingStartTimerRef.current = null;
      }
      if (isTypingSentRef.current) {
        isTypingSentRef.current = false;
        void setTypingFlag(conversation, false);
      }
      return;
    }

    const now = Date.now();
    if (!isTypingSentRef.current && trimmed.length >= 2 && !typingStartTimerRef.current) {
      typingStartTimerRef.current = window.setTimeout(() => {
        typingStartTimerRef.current = null;
        if (!isTypingSentRef.current && Date.now() - lastTypingWriteMsRef.current > 2500) {
          isTypingSentRef.current = true;
          lastTypingWriteMsRef.current = Date.now();
          void setTypingFlag(conversation, true);
        }
      }, 650);
    } else if (isTypingSentRef.current && now - lastTypingWriteMsRef.current > 18_000) {
      lastTypingWriteMsRef.current = now;
    }

    if (typingStopTimerRef.current) window.clearTimeout(typingStopTimerRef.current);
    typingStopTimerRef.current = window.setTimeout(() => {
      if (typingStartTimerRef.current) {
        window.clearTimeout(typingStartTimerRef.current);
        typingStartTimerRef.current = null;
      }
      if (isTypingSentRef.current) {
        isTypingSentRef.current = false;
        void setTypingFlag(conversation, false);
      }
    }, 3800);
  };

  const handleComposerBlur = () => {
    if (typingStartTimerRef.current) {
      window.clearTimeout(typingStartTimerRef.current);
      typingStartTimerRef.current = null;
    }
    if (isTypingSentRef.current && !isAdminReadOnly) {
      isTypingSentRef.current = false;
      void setTypingFlag(conversation, false);
    }
  };

  const submitMessage = async () => {
    if (isAdminReadOnly || !text.trim() || sending || convStatus !== 'active') return;
    const outgoing = text.trim();
    const shouldClearTyping = isTypingSentRef.current;
    if (typingStartTimerRef.current) {
      window.clearTimeout(typingStartTimerRef.current);
      typingStartTimerRef.current = null;
    }
    if (typingStopTimerRef.current) {
      window.clearTimeout(typingStopTimerRef.current);
      typingStopTimerRef.current = null;
    }
    isTypingSentRef.current = false;
    setError('');
    setModerationWarning(null);
    setSending(true);
    try {
      await sendChatMessage(
        conversation.id,
        outgoing,
        shouldClearTyping ? myTypingField : undefined
      );
      playSendSound();
      setText('');
      if (inputRef.current) {
        inputRef.current.style.height = 'auto';
        inputRef.current.focus();
      }
      setTimeout(() => scrollToBottom('smooth'), 40);
    } catch (err: any) {
      if (err?.isModerationWarning) {
        warningCountRef.current += 1;
        setModerationWarning({
          message: err.message || 'يُمنع بسبب سياسة المنصة.',
          category: err.category,
          severity: err.severity,
          count: warningCountRef.current,
        });
      } else {
        setError(err.message || 'تعذر إرسال الرسالة.');
      }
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
  const hasOutgoing = text.trim().length > 0;

  const shellClass = isAdminReadOnly
    ? 'flex flex-col h-[calc(100vh-140px)] min-h-[540px] mithaq-chat-bg rounded-[28px] border border-[#dce4f0] overflow-hidden shadow-sm'
    : 'fixed inset-y-0 left-1/2 -translate-x-1/2 z-40 flex flex-col h-[100dvh] w-full max-w-[480px] mithaq-chat-bg shadow-[0_0_50px_-20px_rgba(11,26,69,0.28)]';

  return (
    <div className={shellClass}>
      {/* Floating Glass Header */}
      <header className="shrink-0 bg-white/88 backdrop-blur-xl border-b border-[#dde5f1] px-2.5 sm:px-5 h-16 flex items-center justify-between gap-2 relative z-20 shadow-[0_2px_14px_-8px_rgba(11,26,69,0.18)]">
        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 flex-1">
          <button
            type="button"
            onClick={() => {
              stopSpeaking();
              onBack();
            }}
            className="mithaq-icon-btn w-11 h-11 rounded-full hover:bg-[#eef3fa] grid place-items-center text-[#0b1a45] shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#0a63e0]"
            aria-label="رجوع إلى قائمة المحادثات"
          >
            <ArrowRight className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={() => !isAdminReadOnly && onViewProfile?.(otherId)}
            className={`group flex items-center gap-2.5 min-w-0 flex-1 text-right py-1.5 px-1.5 rounded-2xl transition-colors ${
              !isAdminReadOnly && onViewProfile
                ? 'hover:bg-[#f2f6fc] active:scale-[0.99] cursor-pointer'
                : 'cursor-default'
            }`}
          >
            <div className="relative shrink-0">
              <div
                className={`rounded-full p-[2px] transition-colors ${
                  !isAdminReadOnly && (otherTyping || presence.isNowOnline)
                    ? 'bg-gradient-to-tr from-[#0a63e0] to-[#35b6ff]'
                    : 'bg-[#e3e9f2]'
                }`}
              >
                <div className="rounded-full bg-white p-[1px]">
                  <UnifiedAvatar gender={conversation.otherUser?.gender || 'male'} size={38} />
                </div>
              </div>
              {!isAdminReadOnly && presence.isNowOnline && (
                <span
                  className="absolute bottom-0 left-0 w-3 h-3 rounded-full bg-[#16a34a] border-2 border-white"
                  aria-hidden="true"
                />
              )}
            </div>
            <div className="min-w-0">
              <div className="font-bold text-[15px] text-[#0b1a45] truncate leading-tight group-hover:text-[#0a63e0] transition-colors">
                {isAdminReadOnly
                  ? 'إشراف أمني صامت (للقراءة فقط)'
                  : conversation.otherUser?.displayName || 'محادثة خاصة'}
              </div>
              <div
                className={`text-[11px] truncate mt-0.5 flex items-center gap-1.5 ${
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
                  <span className="inline-flex items-center gap-1.5">
                    <span>يكتب الآن</span>
                    <span className="inline-flex items-center gap-0.5" aria-hidden="true">
                      <span className="w-1 h-1 rounded-full bg-[#0a63e0] mithaq-typing-dot" />
                      <span className="w-1 h-1 rounded-full bg-[#0a63e0] mithaq-typing-dot" />
                      <span className="w-1 h-1 rounded-full bg-[#0a63e0] mithaq-typing-dot" />
                    </span>
                  </span>
                ) : (
                  <span>{presence.label}</span>
                )}
              </div>
            </div>
          </button>
        </div>

        {/* Animated Header Controls */}
        <div className="flex items-center gap-1 shrink-0">
          {!isAdminReadOnly && (
            <button
              type="button"
              onClick={toggleSound}
              title={soundEnabled ? 'كتم صوت الإشعارات والردود' : 'تفعيل صوت الإشعارات والردود'}
              aria-label={soundEnabled ? 'كتم الصوت' : 'تفعيل الصوت'}
              className={`mithaq-icon-btn w-11 h-11 rounded-full grid place-items-center cursor-pointer focus-visible:outline-2 focus-visible:outline-[#0a63e0] ${
                soundEnabled
                  ? 'text-[#0a63e0] bg-[#eef4fd] shadow-[inset_0_0_0_1px_rgba(10,99,224,0.16)]'
                  : 'text-[#5f6470] hover:bg-[#f1f4f9]'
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
                className={`mithaq-icon-btn w-11 h-11 rounded-full grid place-items-center text-[#0b1a45] cursor-pointer focus-visible:outline-2 focus-visible:outline-[#0a63e0] ${
                  menuOpen ? 'bg-[#eef3fa]' : 'hover:bg-[#f1f4f9]'
                }`}
              >
                <MoreVertical
                  className={`w-5 h-5 transition-transform duration-200 ${menuOpen ? 'rotate-90' : ''}`}
                />
              </button>

              {menuOpen && (
                <>
                  <div className="fixed inset-0 z-10" onClick={() => setMenuOpen(false)} />
                  <div className="mithaq-pop-in absolute left-0 top-12 z-20 w-56 bg-white/95 backdrop-blur-xl rounded-2xl border border-[#dce4f0] shadow-[0_18px_40px_-14px_rgba(11,26,69,0.28)] py-1.5 text-sm">
                    {onViewProfile && (
                      <button
                        type="button"
                        onClick={() => {
                          setMenuOpen(false);
                          onViewProfile(otherId);
                        }}
                        className="w-full px-4 py-3 flex items-center gap-3 text-[#0b1a45] hover:bg-[#f2f6fc] text-right transition-colors cursor-pointer"
                      >
                        <UserCircle2 className="w-4 h-4 text-[#0a63e0]" />
                        <span className="font-medium">عرض الملف والملامح</span>
                      </button>
                    )}
                    {convStatus === 'active' && (
                      <>
                        <button
                          type="button"
                          onClick={handleEndConversation}
                          className="w-full px-4 py-3 flex items-center gap-3 text-[#5f6470] hover:bg-[#f6f7f9] text-right transition-colors cursor-pointer"
                        >
                          <XCircle className="w-4 h-4" />
                          <span>إنهاء التواصل</span>
                        </button>
                        <div className="my-1 border-t border-[#eef1f6]" />
                        <button
                          type="button"
                          onClick={handleBlock}
                          className="w-full px-4 py-3 flex items-center gap-3 text-[#b91c1c] hover:bg-[#fef2f2] text-right transition-colors cursor-pointer"
                        >
                          <Ban className="w-4 h-4" />
                          <span className="font-medium">حظر المستخدم</span>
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

      {/* Slim Unboxed Safety Notice */}
      <div className="shrink-0 px-3 py-1.5 bg-white/60 backdrop-blur-sm border-b border-[#e2e8f2] flex items-center justify-center gap-1.5 text-[11px] text-[#5f6470] text-center">
        <ShieldCheck className="w-3.5 h-3.5 text-[#0a63e0] shrink-0" />
        <span className="truncate">
          {isAdminReadOnly
            ? 'وضع الإشراف الصامت للقراءة فقط'
            : 'رسائل نصية تُحذف تلقائياً بعد 60 دقيقة'}
        </span>
      </div>

      {/* Elevated Quranic Welcome Card */}
      {showQuranReminder && (
        <div className="shrink-0 px-4 pt-3 z-10">
          <div className="max-w-2xl mx-auto mithaq-pop-in relative rounded-2xl bg-gradient-to-l from-[#0b1a45] via-[#102561] to-[#0a368a] text-white px-5 py-3.5 text-center shadow-[0_12px_28px_-14px_rgba(11,26,69,0.5)]">
            <button
              type="button"
              onClick={() => setShowQuranReminder(false)}
              aria-label="إغلاق التذكير"
              className="mithaq-icon-btn absolute top-2 left-2 w-7 h-7 rounded-full text-white/70 hover:text-white hover:bg-white/10 grid place-items-center cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
            <p className="text-[11px] text-[#f4d58a]">قال تعالى:</p>
            <p className="text-base sm:text-lg font-bold mt-0.5 leading-relaxed">{QURAN_REMINDER.verse}</p>
            <p className="text-[11px] text-[#c4cdea] mt-0.5">{QURAN_REMINDER.source}</p>
          </div>
        </div>
      )}

      {statusNote && (
        <div className="shrink-0 px-4 py-2 bg-[#eef4fd] border-b border-[#d4e3fb] text-[#0a63e0] text-xs text-center font-medium mithaq-pop-in">
          {statusNote}
        </div>
      )}

      {/* Messages Stream */}
      <div
        ref={scrollAreaRef}
        onScroll={handleScroll}
        className="flex-1 overflow-y-auto px-3 sm:px-6 py-4 relative"
      >
        <div className="max-w-3xl mx-auto">
          {hasMore && (
            <div className="text-center pb-3">
              <button
                type="button"
                disabled={loadingMore}
                onClick={loadOlder}
                className="mithaq-icon-btn inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white/95 border border-[#d7e0ed] text-xs text-[#0a63e0] font-semibold shadow-sm hover:bg-[#eef4fd] cursor-pointer disabled:opacity-60"
              >
                {loadingMore && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>{loadingMore ? 'جاري التحميل...' : 'تحميل رسائل أقدم'}</span>
              </button>
            </div>
          )}

          {loading ? (
            <div className="py-20 flex flex-col items-center gap-3 text-[#5f6470]">
              <Loader2 className="w-6 h-6 animate-spin text-[#0a63e0]" />
              <span className="text-sm">جاري تحميل المحادثة...</span>
            </div>
          ) : messages.length === 0 ? (
            <div className="py-16 px-4 flex justify-center">
              <div className="mithaq-pop-in max-w-sm w-full bg-white/90 backdrop-blur-md border border-[#dce4f0] rounded-3xl p-6 text-center shadow-[0_14px_34px_-18px_rgba(11,26,69,0.2)] space-y-2">
                <div className="w-12 h-12 mx-auto rounded-2xl bg-gradient-to-br from-[#eef4fd] to-[#dceaff] grid place-items-center text-[#0a63e0]">
                  <ShieldCheck className="w-6 h-6" />
                </div>
                <p className="text-base font-bold text-[#0b1a45]">بدأت المحادثة الرسمية</p>
                <p className="text-xs text-[#5f6470] leading-6">
                  تعارف هادئ ومحترم. جميع الرسائل نصية فقط وتُحذف نهائياً بعد مرور 60 دقيقة من إرسالها.
                </p>
              </div>
            </div>
          ) : (
            messages.map((m, idx) => {
              const prev = idx > 0 ? messages[idx - 1] : null;
              const next = idx < messages.length - 1 ? messages[idx + 1] : null;
              const isMine = !isAdminReadOnly && m.senderId === currentUserId;
              const samePrev = Boolean(prev && prev.senderId === m.senderId && dayKey(prev.createdAt) === dayKey(m.createdAt));
              const sameNext = Boolean(next && next.senderId === m.senderId && dayKey(next.createdAt) === dayKey(m.createdAt));
              const showDayDivider = !prev || dayKey(prev.createdAt) !== dayKey(m.createdAt);
              const isSpeaking = speakingMsgId === m.id;

              const bubbleShape = isMine
                ? `${samePrev ? 'rounded-tr-md' : 'rounded-tr-2xl'} ${sameNext ? 'rounded-br-md' : 'rounded-br-[5px]'} rounded-l-2xl`
                : `${samePrev ? 'rounded-tl-md' : 'rounded-tl-2xl'} ${sameNext ? 'rounded-bl-md' : 'rounded-bl-[5px]'} rounded-r-2xl`;

              return (
                <React.Fragment key={m.id}>
                  {showDayDivider && (
                    <div className="my-4 flex items-center gap-3 text-[11px] text-[#6d7688]">
                      <span className="flex-1 h-px bg-[#dbe2ee]" />
                      <span className="font-medium whitespace-nowrap">{formatDayLabel(m.createdAt)}</span>
                      <span className="flex-1 h-px bg-[#dbe2ee]" />
                    </div>
                  )}

                  <div
                    className={`flex items-end gap-2 ${samePrev ? 'mt-1' : 'mt-3'} ${
                      isMine ? 'justify-start mithaq-msg-out' : 'justify-end mithaq-msg-in'
                    }`}
                  >
                    <div
                      className={`relative max-w-[85%] sm:max-w-[70%] px-4 pt-2.5 pb-2 break-words transition-shadow ${bubbleShape} ${
                        isMine
                          ? 'bg-gradient-to-br from-[#0e72ff] via-[#0a63e0] to-[#084db3] text-white shadow-[0_6px_18px_-8px_rgba(10,99,224,0.6)]'
                          : 'bg-white text-[#111318] border border-[#dfe6f1] shadow-[0_4px_14px_-8px_rgba(11,26,69,0.16)]'
                      }`}
                    >
                      {isAdminReadOnly && (
                        <div className="text-[10px] font-bold text-[#0a63e0] mb-0.5">{m.senderId}</div>
                      )}
                      <p className="text-[15px] leading-[1.65] whitespace-pre-wrap">{m.text}</p>
                      <div
                        className={`mt-1.5 flex items-center justify-end gap-1.5 text-[10px] tabular-nums ${
                          isMine ? 'text-white/80' : 'text-[#6c7484]'
                        }`}
                      >
                        <span className="inline-flex items-center gap-0.5 opacity-90">
                          <Clock className="w-2.5 h-2.5" />
                          {remainingMinutes(m.expiresAt)}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {new Date(m.createdAt).toLocaleTimeString('ar-IQ', {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                        {isMine &&
                          (m.status === 'read' ? (
                            <CheckCheck className="w-3.5 h-3.5 text-[#a5f3fc]" aria-label="مقروءة" />
                          ) : (
                            <Check className="w-3.5 h-3.5" aria-label="مرسلة" />
                          ))}
                      </div>
                    </div>

                    {/* Animated Action Controls Beside Received Message */}
                    {!isMine && !isAdminReadOnly && (
                      <div className="flex flex-col gap-1 shrink-0 pb-0.5">
                        {ttsSupported && (
                          <button
                            type="button"
                            onClick={() => toggleSpeak(m)}
                            title={isSpeaking ? 'إيقاف الاستماع' : 'استماع للرد'}
                            aria-label={isSpeaking ? 'إيقاف الاستماع' : 'استماع للرد'}
                            className={`mithaq-icon-btn w-8 h-8 rounded-full grid place-items-center cursor-pointer focus-visible:outline-2 focus-visible:outline-[#0a63e0] ${
                              isSpeaking
                                ? 'bg-gradient-to-br from-[#0e72ff] to-[#084db3] text-white shadow-[0_6px_14px_-4px_rgba(10,99,224,0.55)]'
                                : 'bg-white/95 text-[#0a63e0] border border-[#dce4f0] hover:bg-[#eef4fd]'
                            }`}
                          >
                            {isSpeaking ? (
                              <span className="flex items-end gap-[2px] h-3.5" aria-hidden="true">
                                <span className="w-[2.5px] h-full rounded-full bg-white mithaq-eq-bar" />
                                <span className="w-[2.5px] h-full rounded-full bg-white mithaq-eq-bar" />
                                <span className="w-[2.5px] h-full rounded-full bg-white mithaq-eq-bar" />
                              </span>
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
                          className="mithaq-icon-btn w-8 h-8 rounded-full bg-white/90 text-[#7c8496] border border-[#e2e8f2] hover:text-[#dc2626] hover:border-[#fecaca] hover:bg-[#fef2f2] grid place-items-center cursor-pointer focus-visible:outline-2 focus-visible:outline-[#dc2626]"
                        >
                          <Flag className="w-3 h-3" />
                        </button>
                      </div>
                    )}
                  </div>
                </React.Fragment>
              );
            })
          )}

          {/* Animated Live Typing Bubble */}
          {otherTyping && !isAdminReadOnly && (
            <div className="mt-3 flex items-end justify-end mithaq-msg-in">
              <div className="bg-white border border-[#dfe6f1] rounded-2xl rounded-bl-[5px] px-4 py-3 shadow-[0_4px_14px_-8px_rgba(11,26,69,0.16)] flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-[#0a63e0] mithaq-typing-dot" />
                <span className="w-2 h-2 rounded-full bg-[#0a63e0] mithaq-typing-dot" />
                <span className="w-2 h-2 rounded-full bg-[#0a63e0] mithaq-typing-dot" />
              </div>
            </div>
          )}

          <div ref={bottomRef} className="h-2" />
        </div>
      </div>

      {/* Floating Scroll-to-Bottom Button */}
      {showScrollDown && (
        <div className={`pointer-events-none z-30 ${isAdminReadOnly ? 'fixed bottom-24 left-6' : 'absolute bottom-24 left-4'}`}>
          <button
            type="button"
            onClick={() => scrollToBottom('smooth')}
            aria-label="الانتقال إلى أحدث رسالة"
            className="pointer-events-auto mithaq-pop-in mithaq-icon-btn w-11 h-11 rounded-full bg-white/95 backdrop-blur-md border border-[#d6e0ee] shadow-[0_10px_24px_-10px_rgba(11,26,69,0.35)] text-[#0a63e0] grid place-items-center cursor-pointer"
          >
            <ChevronDown className="w-5 h-5" />
          </button>
        </div>
      )}

      {moderationWarning && (
        <div
          role="alert"
          className="shrink-0 px-3 sm:px-5 pt-2 bg-[#eef2f8]"
        >
          <div className="max-w-3xl mx-auto rounded-2xl border border-[#fcd34d] bg-[#fffbeb] px-4 py-3 text-[#92400e] shadow-[0_6px_18px_-10px_rgba(146,64,14,0.25)] flex items-start gap-3 mithaq-pop-in">
            <AlertTriangle className="w-5 h-5 text-[#d97706] shrink-0 mt-0.5" />
            <div className="flex-1 min-w-0 text-xs sm:text-[13px] leading-6">
              <div className="flex flex-wrap items-center gap-2 font-bold text-[#78350f]">
                <span>تنبيه — يُمنع بسبب سياسة المنصة</span>
                <span className="px-2 py-0.5 rounded-full bg-[#fef3c7] border border-[#fde68a] text-[10px] font-semibold">
                  إنذار #{moderationWarning.count}
                </span>
                {moderationWarning.category && (
                  <span className="text-[11px] font-medium text-[#b45309]">
                    ({moderationWarning.category})
                  </span>
                )}
              </div>
              <p className="mt-0.5 text-[#92400e]">
                لم تُرسل هذه الرسالة إلى الطرف الآخر نهائياً. هذا مجرد إنذار تذكيري فقط — يرجى تعديل الصياغة قبل الإرسال.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setModerationWarning(null)}
              aria-label="إغلاق الإنذار"
              className="w-7 h-7 rounded-full hover:bg-[#fef3c7] grid place-items-center text-[#b45309] shrink-0 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {error && (
        <div className="shrink-0 px-4 py-2 bg-[#fef2f2] border-t border-[#fecaca] text-[#991b1b] text-xs text-center leading-6 mithaq-pop-in">
          {error}
        </div>
      )}

      {/* Floating Tactile Bottom Composer */}
      {!isAdminReadOnly && (
        convStatus === 'active' ? (
          <form
            onSubmit={handleSend}
            className="shrink-0 bg-gradient-to-t from-[#eef2f8] via-[#eef2f8]/95 to-transparent px-2.5 sm:px-5 pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
          >
            <div className="max-w-3xl mx-auto flex items-end gap-2.5 w-full">
              <div className="flex-1 min-w-0 bg-white/95 backdrop-blur-md rounded-[26px] border border-[#d5deec] px-4 py-2.5 flex items-end gap-2 shadow-[0_6px_20px_-10px_rgba(11,26,69,0.18)] focus-within:border-[#0a63e0] focus-within:ring-4 focus-within:ring-[#0a63e0]/10 transition-all">
                <textarea
                  ref={inputRef}
                  rows={1}
                  maxLength={1500}
                  value={text}
                  onChange={(e) => handleTyping(e.target.value)}
                  onBlur={handleComposerBlur}
                  onKeyDown={handleKeyDown}
                  placeholder="اكتب رسالتك باحترام..."
                  className="w-full max-h-28 text-[15px] leading-6 text-[#111318] placeholder:text-[#8690a2] bg-transparent resize-none focus:outline-none"
                />
                {text.length > 1100 && (
                  <span className="text-[10px] text-[#8690a2] tabular-nums shrink-0 pb-1">
                    {1500 - text.length}
                  </span>
                )}
              </div>

              <button
                type="submit"
                disabled={sending || !hasOutgoing}
                className={`group w-12 h-12 rounded-full grid place-items-center shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0a63e0] ${
                  sending || hasOutgoing
                    ? 'mithaq-send-active text-white'
                    : 'bg-[#dde4f0] text-[#7e889b] cursor-not-allowed transition-colors'
                }`}
                aria-label="إرسال الرسالة"
              >
                {sending ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : (
                  <Send className="w-5 h-5 -scale-x-100 transition-transform duration-200 group-hover:-translate-x-0.5 group-hover:-translate-y-0.5" />
                )}
              </button>
            </div>
          </form>
        ) : (
          <div className="shrink-0 p-4 pb-[max(1rem,env(safe-area-inset-bottom))] text-center text-xs text-[#5f6470] bg-white/80 backdrop-blur-md border-t border-[#dde5f0]">
            انتهت هذه المحادثة ولا يمكن إرسال رسائل جديدة.
          </div>
        )
      )}

      {/* Animated Report Modal / Bottom Sheet */}
      {reportTarget && (
        <div
          className="fixed inset-y-0 left-1/2 -translate-x-1/2 w-full max-w-[480px] z-50 bg-[#050b1f]/50 backdrop-blur-xs flex items-end justify-center p-0"
          onClick={() => setReportTarget(null)}
        >
          <div
            className="mithaq-pop-in w-full bg-white rounded-t-[28px] p-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-1 bg-[#dce3ef] rounded-full mx-auto" aria-hidden="true" />
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-lg text-[#0b1a45]">الإبلاغ عن رسالة مخالفة</h3>
              <button
                type="button"
                onClick={() => setReportTarget(null)}
                className="mithaq-icon-btn w-9 h-9 rounded-full hover:bg-[#f2f5fa] grid place-items-center text-[#5f6470] cursor-pointer"
                aria-label="إغلاق"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-[#5f6470] p-3 rounded-2xl bg-[#f5f7fb] border border-[#e6ebf3] line-clamp-3 leading-6">
              “{reportTarget.text}”
            </p>
            <textarea
              rows={3}
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value)}
              placeholder="اكتب سبب البلاغ باختصار..."
              className="w-full p-3.5 rounded-2xl bg-[#f5f7fb] border border-[#e0e6f0] text-sm focus:outline-none focus:border-[#0a63e0] focus:ring-4 focus:ring-[#0a63e0]/10 transition-all"
            />
            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={submitReport}
                className="mithaq-icon-btn flex-1 py-3 rounded-full bg-[#dc2626] hover:bg-[#b91c1c] text-white text-sm font-semibold cursor-pointer"
              >
                إرسال البلاغ
              </button>
              <button
                type="button"
                onClick={() => setReportTarget(null)}
                className="mithaq-icon-btn px-5 py-3 rounded-full bg-[#f2f5fa] text-[#111318] text-sm font-medium cursor-pointer"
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
