import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Bell,
  Bookmark,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  Filter,
  HeartHandshake,
  HelpCircle,
  Inbox,
  Layers,
  LayoutGrid,
  Lock,
  LogOut,
  Menu,
  MessageSquare,
  RotateCcw,
  Scale,
  Search,
  Settings,
  Shield,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  User,
  UserX,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  CHILDREN_TIMING_OPTIONS,
  EDUCATION_LEVELS,
  HOBBIES,
  IRAQI_GOVERNORATES,
  LINEAGE_OPTIONS,
  MARITAL_STATUS_FEMALE,
  MARITAL_STATUS_MALE,
  MARRIAGE_READINESS_OPTIONS,
  RELIGIONS,
  RELIGIOSITY_SELF,
  SMOKING_OPTIONS,
  isShiaSect,
} from '../../shared/constants.ts';
import {
  blockUser,
  changeUserPassword,
  createReport,
  deleteOwnAccount,
  discoverProfiles,
  formatPresence,
  getProfileCardById,
  isCurrentAccountHandlePassword,
  listMyBlocks,
  listMyConversations,
  listMyFeatureRequests,
  listMyMarriageRequests,
  markNotificationRead,
  replyToNotification,
  requestFeatureView,
  respondToFeatureRequest,
  respondToMarriageRequest,
  saveUserProfile,
  sendMarriageRequest,
  subscribeMyConversations,
  subscribeMyNotifications,
  unblockUser,
  updateMyPresence,
} from '../lib/firebaseService.ts';
import { isChatSoundEnabled, playReceiveSound, setChatSoundEnabled } from '../lib/chatSound.ts';
import type {
  BlockRecord,
  Conversation,
  FeatureRequest,
  MarriageRequest,
  NotificationItem,
  PlatformSettings,
  PublicProfileCard,
  UserProfile,
} from '../../shared/types.ts';
import { BrandLogo, UnifiedAvatar } from './Avatars.tsx';
import { ChatView } from './ChatView.tsx';
import { CompatibilityRingMini } from './CompatibilityShowcase.tsx';
import { ProfileDetailModal } from './ProfileDetailModal.tsx';

type SectionView =
  | 'discover'
  | 'profile'
  | 'privacy'
  | 'account'
  | 'blocks'
  | 'requests'
  | 'inbox'
  | 'notifications'
  | 'admin_messages'
  | 'chat';

interface Props {
  profile: UserProfile;
  handle: string;
  settings: Partial<PlatformSettings>;
  onProfileUpdated: (next: UserProfile) => void;
  onEditFullProfile: () => void;
  onOpenLegal: (tab: 'privacy' | 'terms' | 'contribution' | 'help') => void;
  onLogout: () => void;
}

export const MainWorkspace: React.FC<Props> = ({
  profile,
  handle,
  settings,
  onProfileUpdated,
  onEditFullProfile,
  onOpenLegal,
  onLogout,
}) => {
  const [section, setSection] = useState<SectionView>('discover');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Discover state (hidden behind primary CTA until clicked)
  const [discoverStarted, setDiscoverStarted] = useState(false);
  const [viewMode, setViewMode] = useState<'layers' | 'grid'>('layers');
  const [layerIdx, setLayerIdx] = useState(0);
  const [layerExit, setLayerExit] = useState<'left' | 'right' | null>(null);
  const [savedIds, setSavedIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem('mithaq_saved_cards');
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });
  const [showSavedOnly, setShowSavedOnly] = useState(false);

  const [cards, setCards] = useState<PublicProfileCard[]>([]);
  const [totalCards, setTotalCards] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loadingDiscover, setLoadingDiscover] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [selectedCard, setSelectedCard] = useState<PublicProfileCard | null>(null);
  const [selectedCardFocusFeatures, setSelectedCardFocusFeatures] = useState(false);
  const [selectedCardFeatureReqId, setSelectedCardFeatureReqId] = useState<string | undefined>(undefined);
  const [loadingProfileId, setLoadingProfileId] = useState<string | null>(null);
  const [presenceTick, setPresenceTick] = useState(0);

  // Filters (strictly opposite gender enforced both here and in firebaseService)
  const [filters, setFilters] = useState({
    gender: 'opposite',
    governorate: '',
    maritalStatus: '',
    hasChildren: '',
    marriageReadiness: '',
    education: '',
    religion: '',
    religiosity: '',
    lineage: '',
    smoking: '',
    childrenTiming: '',
    query: '',
    hobby: '',
    ageMin: '18',
    ageMax: '60',
    minMatch: '0',
    sort: 'compatibility',
  });

  // Requests, Conversations, Blocks, Notifications
  const [incomingReqs, setIncomingReqs] = useState<MarriageRequest[]>([]);
  const [outgoingReqs, setOutgoingReqs] = useState<MarriageRequest[]>([]);
  const [featureReqs, setFeatureReqs] = useState<FeatureRequest[]>([]);
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConv, setActiveConv] = useState<Conversation | null>(null);
  const [blocks, setBlocks] = useState<BlockRecord[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});

  // Real-time inbox alert, sound toggle & read tracking
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => isChatSoundEnabled());
  const [inboxAlertTick, setInboxAlertTick] = useState(0);
  const [arrivedConvIds, setArrivedConvIds] = useState<string[]>([]);
  const [lastReadAtByConv, setLastReadAtByConv] = useState<Record<string, string>>(() => {
    try {
      const raw = localStorage.getItem('mithaq_conv_read_at');
      return raw ? JSON.parse(raw) : {};
    } catch {
      return {};
    }
  });
  const prevLastMsgRef = useRef<Record<string, string>>({});
  const convInitRef = useRef(false);
  const activeConvIdRef = useRef<string | null>(null);
  const sectionRef = useRef<SectionView>(section);
  const lastSecondaryLoadMsRef = useRef(0);
  const lastDiscoverLoadMsRef = useRef(0);
  const conversationsRef = useRef<Conversation[]>([]);

  useEffect(() => {
    conversationsRef.current = conversations;
  }, [conversations]);

  useEffect(() => {
    activeConvIdRef.current = activeConv?.id ?? null;
  }, [activeConv]);
  useEffect(() => {
    sectionRef.current = section;
  }, [section]);

  const markConvRead = useCallback((convId: string, stamp?: string) => {
    const readStamp = stamp || new Date().toISOString();
    setLastReadAtByConv((prev) => {
      const next = { ...prev, [convId]: readStamp };
      try {
        localStorage.setItem('mithaq_conv_read_at', JSON.stringify(next));
      } catch {
        // ignore storage quota
      }
      return next;
    });
    setArrivedConvIds((prev) => prev.filter((id) => id !== convId));
  }, []);

  const toggleSound = () => {
    setSoundEnabled((prev) => {
      const next = !prev;
      setChatSoundEnabled(next);
      return next;
    });
  };

  // Account & Privacy state
  const [oldPw, setOldPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [toast, setToast] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const showToast = (type: 'ok' | 'err', text: string) => {
    setToast({ type, text });
    setTimeout(() => setToast(null), 3800);
  };

  // Real-time notifications via Firestore onSnapshot
  useEffect(() => {
    const unsub = subscribeMyNotifications(profile.id, (items) => {
      setNotifications(items);
    });
    return () => unsub();
  }, [profile.id]);

  // Real-time conversations & inbox updates (zero refresh needed + chime + animation!)
  useEffect(() => {
    convInitRef.current = false;
    prevLastMsgRef.current = {};
    const unsub = subscribeMyConversations(profile.id, (nextConvs) => {
      setConversations(nextConvs);
      // Keep active chat header synced if open
      const openId = activeConvIdRef.current;
      if (openId) {
        const updatedOpen = nextConvs.find((c) => c.id === openId);
        if (updatedOpen) {
          setActiveConv(updatedOpen);
          if (sectionRef.current === 'chat' && updatedOpen.lastMessageAt) {
            markConvRead(openId, updatedOpen.lastMessageAt);
          }
        }
      }

      if (!convInitRef.current) {
        const map: Record<string, string> = {};
        for (const c of nextConvs) {
          if (c.lastMessageAt) map[c.id] = c.lastMessageAt;
        }
        prevLastMsgRef.current = map;
        convInitRef.current = true;
        return;
      }

      const newlyArrived: string[] = [];
      for (const c of nextConvs) {
        const prevStamp = prevLastMsgRef.current[c.id] || '';
        const curStamp = c.lastMessageAt || '';
        if (curStamp && curStamp !== prevStamp) {
          prevLastMsgRef.current[c.id] = curStamp;
          const isOpenNow = sectionRef.current === 'chat' && activeConvIdRef.current === c.id;
          if (!isOpenNow) {
            newlyArrived.push(c.id);
          }
        }
      }

      if (newlyArrived.length > 0) {
        playReceiveSound();
        setInboxAlertTick((t) => t + 1);
        setArrivedConvIds((prev) => Array.from(new Set([...newlyArrived, ...prev])));
        const firstConv = nextConvs.find((c) => c.id === newlyArrived[0]);
        if (firstConv && sectionRef.current !== 'inbox') {
          showToast(
            'ok',
            `رسالة جديدة من ${firstConv.otherUser?.displayName || 'محادثة خاصة'}`
          );
        }
      }
    });
    return () => unsub();
  }, [profile.id, markConvRead]);

  // Live Presence heartbeat (ultra quota-friendly: 5-min interval while visible + tiny ~90-byte doc + cross-tab lock)
  useEffect(() => {
    void updateMyPresence(true, true);
    const onVisibility = () => {
      void updateMyPresence(document.visibilityState === 'visible');
    };
    const onPageHide = () => {
      void updateMyPresence(false, true);
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', onPageHide);
    const hb = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void updateMyPresence(true);
      }
      setPresenceTick((t) => t + 1);
    }, 300_000);
    const uiTick = window.setInterval(() => setPresenceTick((t) => t + 1), 30_000);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', onPageHide);
      window.clearInterval(hb);
      window.clearInterval(uiTick);
    };
  }, [profile.id]);

  const openUserProfile = async (
    targetUserId: string,
    opts?: { focusFeatures?: boolean; pendingFeatureRequestId?: string }
  ) => {
    setLoadingProfileId(targetUserId);
    try {
      const card = await getProfileCardById(profile, targetUserId);
      if (!card) {
        showToast('err', 'تعذر تحميل هذا الملف حالياً (ربما أخفاه صاحبه).');
        return;
      }
      setSelectedCardFocusFeatures(Boolean(opts?.focusFeatures));
      setSelectedCardFeatureReqId(opts?.pendingFeatureRequestId);
      setSelectedCard(card);
    } catch {
      showToast('err', 'تعذر تحميل تفاصيل الملف.');
    } finally {
      setLoadingProfileId(null);
    }
  };

  const loadDiscover = useCallback(
    async (targetPage = page, overrideFilters?: typeof filters) => {
      setLoadingDiscover(true);
      try {
        const res = await discoverProfiles(profile, {
          ...(overrideFilters || filters),
          page: targetPage,
          pageSize: 18,
        });
        setCards(res.items);
        setTotalCards(res.total);
        setTotalPages(res.totalPages);
        setLayerIdx(0);
        lastDiscoverLoadMsRef.current = Date.now();
      } catch (err: any) {
        showToast('err', err.message || 'تعذر تحميل النتائج.');
      } finally {
        setLoadingDiscover(false);
      }
    },
    [filters, page, profile]
  );

  const toggleSaveCard = (cardId: string) => {
    setSavedIds((prev) => {
      const next = prev.includes(cardId) ? prev.filter((id) => id !== cardId) : [...prev, cardId];
      try {
        localStorage.setItem('mithaq_saved_cards', JSON.stringify(next));
      } catch {
        // ignore storage quota errors
      }
      showToast('ok', prev.includes(cardId) ? 'تمت إزالة الملف من المحفوظات.' : 'تم حفظ الملف للرجوع إليه لاحقاً.');
      return next;
    });
  };

  const stepLayer = (direction: 'next' | 'prev', maxLen: number) => {
    if (maxLen <= 1) return;
    setLayerExit(direction === 'next' ? 'left' : 'right');
    window.setTimeout(() => {
      setLayerIdx((cur) => {
        if (direction === 'next') return (cur + 1) % maxLen;
        return (cur - 1 + maxLen) % maxLen;
      });
      setLayerExit(null);
    }, 190);
  };

  const loadSecondaryData = useCallback(async (force = false) => {
    const now = Date.now();
    if (!force && lastSecondaryLoadMsRef.current > 0 && now - lastSecondaryLoadMsRef.current < 45_000) {
      return;
    }
    try {
      // Conversations are streamed live via subscribeMyConversations — no redundant listMyConversations read!
      const [reqs, freqs, blks] = await Promise.all([
        listMyMarriageRequests(),
        listMyFeatureRequests(),
        listMyBlocks(),
      ]);
      setIncomingReqs(reqs.incoming);
      setOutgoingReqs(reqs.outgoing);
      setFeatureReqs(freqs);
      setBlocks(blks);
      lastSecondaryLoadMsRef.current = Date.now();
    } catch {
      // silent retry on tab switch
    }
  }, []);

  useEffect(() => {
    void loadSecondaryData();
  }, [loadSecondaryData]);

  useEffect(() => {
    if (discoverStarted) {
      void loadDiscover(1);
    }
    // Intentionally trigger only when discoverStarted flips true or filters change via button
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [discoverStarted]);

  const unreadNotifCount = notifications.filter((n) => !n.isRead).length;
  const adminMsgs = notifications.filter((n) => n.senderType !== 'system');
  const unreadAdminCount = adminMsgs.filter((n) => !n.isRead).length;
  const pendingIncomingCount = incomingReqs.filter((r) => r.status === 'pending').length;
  const pendingFeatureCount = featureReqs.filter((r) => r.targetId === profile.id && r.status === 'pending').length;
  const unreadConvCount = conversations.filter(
    (c) =>
      c.lastMessageAt &&
      (!lastReadAtByConv[c.id] || c.lastMessageAt > lastReadAtByConv[c.id])
  ).length;
  const viewerIsShia = isShiaSect(profile.sect);

  const openChatById = async (conversationId: string) => {
    let found = conversationsRef.current.find((c) => c.id === conversationId);
    if (!found) {
      const convs = await listMyConversations();
      setConversations(convs);
      found = convs.find((c) => c.id === conversationId);
    }
    if (found) {
      markConvRead(found.id, found.lastMessageAt);
      setActiveConv(found);
      setSelectedCard(null);
      setSection('chat');
    }
  };

  const handleTogglePrivacy = async (patch: Partial<UserProfile>) => {
    try {
      const saved = await saveUserProfile({ ...profile, ...patch });
      onProfileUpdated(saved);
      showToast('ok', 'تم تحديث إعدادات الخصوصية.');
    } catch (err: any) {
      showToast('err', err.message);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await changeUserPassword(handle, oldPw, newPw);
      setOldPw('');
      setNewPw('');
      showToast('ok', 'تم تحديث كلمة المرور بنجاح.');
    } catch (err: any) {
      showToast('err', err.message);
    }
  };

  const handleDeleteAccount = async () => {
    try {
      await deleteOwnAccount();
      onLogout();
    } catch (err: any) {
      showToast('err', err.message);
    }
  };

  const navTo = (view: SectionView) => {
    setSection(view);
    setSidebarOpen(false);
    if (view === 'discover') {
      if (discoverStarted && Date.now() - lastDiscoverLoadMsRef.current > 90_000) {
        void loadDiscover(1);
      }
    } else if (view !== 'inbox' && view !== 'chat' && view !== 'notifications' && view !== 'admin_messages') {
      void loadSecondaryData();
    }
  };

  const governorates = settings.governorates?.length ? settings.governorates : IRAQI_GOVERNORATES;
  const religions = settings.religions?.length ? settings.religions : RELIGIONS;
  const educations = settings.educationLevels?.length ? settings.educationLevels : EDUCATION_LEVELS;
  const incomingFeaturePending = featureReqs.filter((f) => f.targetId === profile.id && f.status === 'pending');
  const approvedFeaturesForMe = featureReqs.filter((f) => f.requesterId === profile.id && f.status === 'approved');
  const approvedFeaturesByMe = featureReqs.filter((f) => f.targetId === profile.id && f.status === 'approved');
  const sentFeatureOther = featureReqs.filter((f) => f.requesterId === profile.id && f.status !== 'approved');
  void presenceTick;

  return (
    <div className="min-h-[100dvh] bg-[#f6f7f9] flex flex-col w-full">
      {/* Compact Phone Top Bar */}
      <header className="sticky top-0 z-30 h-14 px-3 bg-white/92 backdrop-blur-xl border-b border-[#e7e9ee] flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={() => setSidebarOpen((v) => !v)}
            className="w-9 h-9 rounded-full bg-[#f6f7f9] grid place-items-center text-[#111318] shrink-0 cursor-pointer"
            aria-label="القائمة"
          >
            <Menu className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => navTo('discover')}
            className="flex items-center gap-2 min-w-0 cursor-pointer"
          >
            <BrandLogo logoUrl={settings.logoUrl} size={28} />
            <span className="font-bold text-sm text-[#111318] truncate">
              {settings.platformName || 'ميثاق الرحمة'}
            </span>
          </button>
        </div>

        <div className="flex items-center gap-0.5 shrink-0">
          <button
            type="button"
            onClick={toggleSound}
            title={soundEnabled ? 'كتم صوت التنبيهات' : 'تشغيل صوت التنبيهات'}
            aria-label={soundEnabled ? 'كتم صوت التنبيهات' : 'تشغيل صوت التنبيهات'}
            className={`w-8 h-8 rounded-full grid place-items-center transition-colors cursor-pointer ${
              soundEnabled ? 'bg-[#f6f7f9] text-[#0a63e0] hover:bg-[#eef4fd]' : 'bg-[#f6f7f9] text-[#9aa3b2]'
            }`}
          >
            {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
          </button>

          <button
            key={inboxAlertTick > 0 ? `inbox-${inboxAlertTick}` : 'inbox-base'}
            type="button"
            onClick={() => navTo('inbox')}
            title="صندوق الوارد"
            aria-label="صندوق الوارد"
            className={`relative w-9 h-9 rounded-full grid place-items-center transition-colors cursor-pointer ${
              inboxAlertTick > 0 && unreadConvCount > 0 ? 'mithaq-inbox-pulse ' : ''
            }${
              section === 'inbox' || section === 'chat'
                ? 'bg-[#eef4fd] text-[#0a63e0]'
                : unreadConvCount > 0
                  ? 'bg-[#eef4fd]/80 text-[#0a63e0]'
                  : 'text-[#5f6470] hover:bg-[#f6f7f9]'
            }`}
          >
            <Inbox
              className={`w-[18px] h-[18px] ${inboxAlertTick > 0 && unreadConvCount > 0 ? 'mithaq-bell-ring' : ''}`}
            />
            {unreadConvCount > 0 && (
              <span className="mithaq-badge-pop absolute -top-0.5 -left-0.5 inline-flex items-center justify-center min-w-[16px] h-[16px] px-1 rounded-full bg-[#0a63e0] text-white text-[9px] font-bold tabular-nums">
                {unreadConvCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => navTo('requests')}
            title="طلبات المراسلة والزواج"
            aria-label="طلبات المراسلة والزواج"
            className={`relative w-9 h-9 rounded-full grid place-items-center transition-colors cursor-pointer ${
              section === 'requests' ? 'bg-[#eef4fd] text-[#0a63e0]' : 'text-[#5f6470] hover:bg-[#f6f7f9]'
            }`}
          >
            <MessageSquare className="w-[18px] h-[18px]" />
            {pendingIncomingCount + pendingFeatureCount > 0 && (
              <span className="absolute -top-0.5 -left-0.5 min-w-[16px] h-[16px] px-1 rounded-full bg-[#0a63e0] text-white text-[9px] font-bold grid place-items-center tabular-nums">
                {pendingIncomingCount + pendingFeatureCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => navTo('admin_messages')}
            title="رسائل الإدارة"
            aria-label="رسائل الإدارة"
            className={`relative w-9 h-9 rounded-full grid place-items-center transition-colors cursor-pointer ${
              section === 'admin_messages' ? 'bg-[#eef4fd] text-[#0a63e0]' : 'text-[#5f6470] hover:bg-[#f6f7f9]'
            }`}
          >
            <Shield className="w-[18px] h-[18px]" />
            {unreadAdminCount > 0 && (
              <span className="absolute -top-0.5 -left-0.5 min-w-[16px] h-[16px] px-1 rounded-full bg-[#d97706] text-white text-[9px] font-bold grid place-items-center tabular-nums">
                {unreadAdminCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => navTo('notifications')}
            title="الإشعارات"
            aria-label="الإشعارات"
            className={`relative w-9 h-9 rounded-full grid place-items-center transition-colors cursor-pointer ${
              section === 'notifications' ? 'bg-[#eef4fd] text-[#0a63e0]' : 'text-[#5f6470] hover:bg-[#f6f7f9]'
            }`}
          >
            <Bell className="w-[18px] h-[18px]" />
            {unreadNotifCount > 0 && (
              <span className="absolute -top-0.5 -left-0.5 min-w-[16px] h-[16px] px-1 rounded-full bg-[#dc2626] text-white text-[9px] font-bold grid place-items-center tabular-nums">
                {unreadNotifCount}
              </span>
            )}
          </button>
        </div>
      </header>

      {toast && (
        <div
          className={`fixed bottom-4 left-1/2 -translate-x-1/2 w-[calc(100%-24px)] max-w-[440px] z-50 px-4 py-3 rounded-2xl text-xs font-medium border shadow-lg text-center mithaq-enter ${
            toast.type === 'ok'
              ? 'bg-[#0b1a45] text-white border-[#0b1a45]'
              : 'bg-[#fef2f2] text-[#991b1b] border-[#fecaca]'
          }`}
        >
          {toast.text}
        </div>
      )}

      {/* Slide-over phone drawer scoped cleanly inside 480px frame */}
      {sidebarOpen && (
        <div className="fixed inset-y-0 left-1/2 -translate-x-1/2 w-full max-w-[480px] z-40">
          <div
            className="absolute inset-0 bg-black/40 backdrop-blur-[1px]"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="absolute top-0 right-0 h-[100dvh] w-[min(280px,84%)] bg-white border-l border-[#e7e9ee] p-4 pt-5 flex flex-col justify-between shadow-2xl mithaq-enter">
            <div className="space-y-4 overflow-y-auto">
              <div className="flex items-center justify-between gap-2 pb-1">
                <div className="flex items-center gap-2.5 p-2.5 rounded-2xl bg-[#f6f7f9] flex-1 min-w-0">
                  <UnifiedAvatar gender={profile.gender} size={38} />
                  <div className="min-w-0">
                    <div className="font-bold text-sm text-[#111318] truncate">{profile.displayName}</div>
                    <div dir="ltr" className="text-[11px] text-[#5f6470] truncate text-right">{handle}</div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSidebarOpen(false)}
                  aria-label="إغلاق القائمة"
                  className="w-8 h-8 rounded-full bg-[#f6f7f9] grid place-items-center text-[#5f6470] shrink-0 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <nav className="space-y-1 text-sm">
                {[
                  { id: 'discover', label: 'تصفح الملفات المتوافقة', icon: Search, action: () => navTo('discover') },
                  { id: 'profile', label: 'الملف الشخصي', icon: User, action: () => navTo('profile') },
                  { id: 'edit', label: 'تعديل المعلومات', icon: SlidersHorizontal, action: onEditFullProfile },
                  { id: 'requests', label: 'طلبات الزواج', icon: HeartHandshake, action: () => navTo('requests') },
                  { id: 'prefs', label: 'تفضيلات البحث', icon: Filter, action: () => { setSection('discover'); setSidebarOpen(false); setDiscoverStarted(true); setShowFilters(true); } },
                  { id: 'privacy', label: 'إعدادات الخصوصية', icon: Lock, action: () => navTo('privacy') },
                  { id: 'account', label: 'إعدادات الحساب', icon: Settings, action: () => navTo('account') },
                  { id: 'blocks', label: 'المحظورون', icon: UserX, action: () => navTo('blocks') },
                  { id: 'help', label: 'المساعدة', icon: HelpCircle, action: () => onOpenLegal('help') },
                  { id: 'policy', label: 'سياسة الخصوصية', icon: Shield, action: () => onOpenLegal('privacy') },
                ].map((item) => {
                  const Icon = item.icon;
                  const active = section === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={item.action}
                      className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl font-medium transition-colors cursor-pointer ${
                        active ? 'bg-[#eef4fd] text-[#0a63e0]' : 'text-[#383c47] hover:bg-[#f6f7f9]'
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </button>
                  );
                })}
              </nav>
            </div>

            <button
              type="button"
              onClick={onLogout}
              className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium text-[#b91c1c] hover:bg-[#fef2f2] transition-colors cursor-pointer mt-3"
            >
              <LogOut className="w-4 h-4" />
              <span>تسجيل الخروج</span>
            </button>
          </aside>
        </div>
      )}

      <div className="flex flex-1 w-full">
        <main className="flex-1 min-w-0 p-3.5">
          {/* ---------- DISCOVER (Hidden Launcher -> Animated Search -> Layered Stack) ---------- */}
          {section === 'discover' && (() => {
            const visibleCards = showSavedOnly
              ? cards.filter((c) => savedIds.includes(c.id))
              : cards;
            const safeIdx = visibleCards.length > 0 ? layerIdx % visibleCards.length : 0;
            const activeCard = visibleCards[safeIdx];
            const stackNext1 = visibleCards.length > 1 ? visibleCards[(safeIdx + 1) % visibleCards.length] : null;
            const stackNext2 = visibleCards.length > 2 ? visibleCards[(safeIdx + 2) % visibleCards.length] : null;
            const lineageCount = [
              profile.lineage && profile.lineage !== 'أفضل عدم الإجابة' ? profile.lineage : null,
              profile.globalLifestyle?.communicationStyle,
              profile.globalLifestyle?.childrenTiming,
              profile.globalLifestyle?.financialStyle,
            ].filter(Boolean).length;

            const startSearchWith = (nextGender?: string) => {
              const updated = nextGender ? { ...filters, gender: nextGender } : filters;
              if (nextGender) setFilters(updated);
              setShowSavedOnly(false);
              setPage(1);
              setDiscoverStarted(true);
              if (discoverStarted) {
                void loadDiscover(1, updated);
              }
            };

            const resetAllFilters = () => {
              const cleared = {
                gender: 'opposite',
                governorate: '',
                maritalStatus: '',
                hasChildren: '',
                marriageReadiness: '',
                education: '',
                religion: '',
                religiosity: '',
                lineage: '',
                smoking: '',
                childrenTiming: '',
                query: '',
                hobby: '',
                ageMin: '18',
                ageMax: '60',
                minMatch: '0',
                sort: 'compatibility',
              };
              setFilters(cleared);
              setShowSavedOnly(false);
              setPage(1);
              void loadDiscover(1, cleared);
            };

            if (!discoverStarted) {
              return (
                <div className="min-h-[calc(100dvh-100px)] flex items-center justify-center py-4">
                  <div className="mithaq-enter w-full bg-white rounded-[28px] border border-[#e0e7f2] p-5 text-center space-y-6 shadow-[0_20px_50px_-30px_rgba(11,26,69,0.28)] relative overflow-hidden">
                    <div
                      className="absolute -top-24 -left-24 w-48 h-48 rounded-full bg-[#35b6ff]/12 blur-3xl pointer-events-none"
                      aria-hidden="true"
                    />
                    <div
                      className="absolute -bottom-24 -right-24 w-48 h-48 rounded-full bg-[#d8b25a]/14 blur-3xl pointer-events-none"
                      aria-hidden="true"
                    />

                    <div className="relative space-y-3.5">
                      <div className="w-16 h-16 mx-auto rounded-2xl bg-gradient-to-br from-[#0b1a45] via-[#0a63e0] to-[#35b6ff] text-white grid place-items-center shadow-[0_14px_30px_-10px_rgba(10,99,224,0.55)] mithaq-float">
                        <Layers className="w-8 h-8" />
                      </div>
                      <div className="space-y-2">
                        <h1 className="text-2xl font-bold text-[#0b1a45] tracking-tight">
                          اكتشف الأنسب لك
                        </h1>
                        <p className="text-sm text-[#5f6470] leading-7">
                          {profile.gender === 'male'
                            ? 'تصفّح ملفات النساء المتوافقة معك بهدوء وخصوصية عبر طبقات توافق متبادلة مبنية على القيم وأسلوب الحياة — بدون صور شخصية.'
                            : 'تصفّحي ملفات الرجال المتوافقة معك بهدوء وخصوصية عبر طبقات توافق متبادلة مبنية على القيم وأسلوب الحياة — بدون صور شخصية.'}
                        </p>
                      </div>
                    </div>

                    <div className="relative flex flex-col items-stretch justify-center gap-2.5 pt-1">
                      <button
                        type="button"
                        onClick={() => startSearchWith('opposite')}
                        className="mithaq-btn-primary w-full px-6 py-3.5 rounded-full bg-[#0a63e0] text-white font-bold text-sm flex items-center justify-center gap-2 shadow-[0_14px_32px_-12px_rgba(10,99,224,0.65)] cursor-pointer"
                      >
                        <Sparkles className="w-4 h-4" />
                        <span>ابدأ البحث عن الأنسب لي</span>
                      </button>
                      <button
                        type="button"
                        onClick={onEditFullProfile}
                        className="w-full px-6 py-3.5 rounded-full bg-[#f6f7f9] border border-[#e7e9ee] text-[#111318] text-sm font-semibold hover:border-[#0a63e0]/40 transition-colors cursor-pointer"
                      >
                        {lineageCount >= 3 ? 'تحديث معايير الدقة' : 'أكمل القيم والتصنيفات'}
                      </button>
                    </div>

                    <div className="relative grid grid-cols-3 gap-2 pt-4 border-t border-[#eef2f8] text-[11px] text-[#5f6470]">
                      <div>
                        <div className="font-bold text-[#0b1a45] text-xs">6 محاور</div>
                        <div className="mt-0.5">تحليل دقيق</div>
                      </div>
                      <div>
                        <div className="font-bold text-[#0b1a45] text-xs">طبقات هادئة</div>
                        <div className="mt-0.5">بطاقة تلو الأخرى</div>
                      </div>
                      <div>
                        <div className="font-bold text-[#0b1a45] text-xs">
                          {profile.gender === 'male' ? 'نساء فقط' : 'رجال فقط'}
                        </div>
                        <div className="mt-0.5">توافق حصري</div>
                      </div>
                    </div>
                  </div>
                </div>
              );
            }

            return (
              <div className="space-y-4">
                {/* Animated Search Bar & Controls */}
                <div className="mithaq-search-reveal bg-white rounded-[24px] border border-[#dfe6f2] p-3.5 shadow-[0_12px_32px_-24px_rgba(11,26,69,0.28)] space-y-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <div
                      className={`flex-1 min-w-0 flex items-center gap-2 px-3.5 py-2.5 rounded-full bg-[#f4f7fc] border border-[#dbe4f3] focus-within:bg-white focus-within:border-[#0a63e0] transition-all ${
                        loadingDiscover ? 'mithaq-search-scan' : ''
                      }`}
                    >
                      <Search className="w-4 h-4 text-[#0a63e0] shrink-0" />
                      <input
                        type="text"
                        value={filters.query}
                        onChange={(e) => setFilters((f) => ({ ...f, query: e.target.value }))}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            setPage(1);
                            void loadDiscover(1);
                          }
                        }}
                        placeholder="ابحث بالاسم، المحافظة، العمل، الهواية، أو النسب..."
                        className="w-full bg-transparent text-sm text-[#111318] placeholder:text-[#7c8596] focus:outline-none"
                      />
                      {filters.query && (
                        <button
                          type="button"
                          onClick={() => {
                            const updated = { ...filters, query: '' };
                            setFilters(updated);
                            void loadDiscover(1, updated);
                          }}
                          aria-label="مسح البحث"
                          className="text-[#7c8596] hover:text-[#111318] cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setPage(1);
                        void loadDiscover(1);
                      }}
                      className="mithaq-icon-btn px-6 py-3 rounded-full bg-[#0a63e0] text-white text-sm font-semibold cursor-pointer shrink-0"
                    >
                      {loadingDiscover ? 'جاري البحث...' : 'بحث'}
                    </button>

                    <button
                      type="button"
                      onClick={() => setShowFilters((v) => !v)}
                      className={`mithaq-icon-btn px-4 py-3 rounded-full border text-sm font-semibold flex items-center gap-1.5 cursor-pointer shrink-0 ${
                        showFilters
                          ? 'bg-[#0b1a45] text-white border-[#0b1a45]'
                          : 'bg-white border-[#e7e9ee] text-[#111318] hover:border-[#0a63e0]'
                      }`}
                    >
                      <Filter className="w-4 h-4" />
                      <span className="hidden sm:inline">فلاتر</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setDiscoverStarted(false);
                        setShowFilters(false);
                      }}
                      title="إخفاء البحث والطبقات"
                      aria-label="إخفاء البحث والطبقات"
                      className="mithaq-icon-btn w-11 h-11 rounded-full bg-[#f6f7f9] border border-[#e7e9ee] text-[#5f6470] grid place-items-center cursor-pointer shrink-0"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Strictly Opposite-Gender Scope, Shia-only Lineage Quick Filter & View Toggle */}
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#eef4fd] border border-[#cfe0fa] text-[#0a63e0] text-xs font-bold whitespace-nowrap">
                        <HeartHandshake className="w-3.5 h-3.5" />
                        <span>{profile.gender === 'male' ? 'توافق مع النساء فقط' : 'توافق مع الرجال فقط'}</span>
                      </span>

                      {viewerIsShia && (
                        <div className="inline-flex p-1 bg-[#f6f7f9] border border-[#e7e9ee] rounded-full text-xs">
                          {[
                            { id: '', label: 'كل النسب' },
                            { id: 'سادة', label: 'سادة' },
                            { id: 'عوام', label: 'عوام' },
                          ].map((ln) => (
                            <button
                              key={ln.id || 'all'}
                              type="button"
                              onClick={() => {
                                const updated = { ...filters, lineage: ln.id };
                                setFilters(updated);
                                setPage(1);
                                void loadDiscover(1, updated);
                              }}
                              className={`px-3 py-1.5 rounded-full font-medium whitespace-nowrap transition-colors cursor-pointer ${
                                filters.lineage === ln.id ? 'bg-[#0b1a45] text-white' : 'text-[#5f6470]'
                              }`}
                            >
                              {ln.label}
                            </button>
                          ))}
                        </div>
                      )}

                      {savedIds.length > 0 && (
                        <button
                          type="button"
                          onClick={() => {
                            setShowSavedOnly((v) => !v);
                            setLayerIdx(0);
                          }}
                          className={`px-3.5 py-2 rounded-full text-xs font-semibold border flex items-center gap-1.5 cursor-pointer transition-colors ${
                            showSavedOnly
                              ? 'bg-[#d8b25a] border-[#d8b25a] text-[#0b1a45]'
                              : 'bg-white border-[#e7e9ee] text-[#5f6470]'
                          }`}
                        >
                          <Bookmark className="w-3.5 h-3.5" />
                          <span>المحفوظات ({savedIds.length})</span>
                        </button>
                      )}
                    </div>

                    <div className="flex items-center gap-2 text-xs">
                      <span className="text-[#5f6470] tabular-nums hidden sm:inline">
                        {visibleCards.length} / {totalCards} نتيجة
                      </span>
                      <div className="inline-flex p-1 bg-[#f4f7fc] border border-[#e3eaf5] rounded-full">
                        <button
                          type="button"
                          onClick={() => setViewMode('layers')}
                          className={`px-3 py-1.5 rounded-full font-semibold flex items-center gap-1 cursor-pointer transition-colors ${
                            viewMode === 'layers' ? 'bg-[#0b1a45] text-white' : 'text-[#5f6470]'
                          }`}
                        >
                          <Layers className="w-3.5 h-3.5" />
                          <span>طبقات</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setViewMode('grid')}
                          className={`px-3 py-1.5 rounded-full font-semibold flex items-center gap-1 cursor-pointer transition-colors ${
                            viewMode === 'grid' ? 'bg-[#0b1a45] text-white' : 'text-[#5f6470]'
                          }`}
                        >
                          <LayoutGrid className="w-3.5 h-3.5" />
                          <span>شبكة</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Expandable Advanced Filters */}
                {showFilters && (
                  <div className="bg-white rounded-[24px] border border-[#e7e9ee] p-4 grid grid-cols-1 gap-3.5 mithaq-search-reveal">
                    <label className="space-y-1">
                      <span className="text-xs font-medium text-[#5f6470]">المحافظة</span>
                      <select
                        value={filters.governorate}
                        onChange={(e) => setFilters({ ...filters, governorate: e.target.value })}
                        className="w-full px-3 py-2.5 rounded-xl bg-[#f6f7f9] border border-[#e7e9ee] text-sm"
                      >
                        <option value="">الكل</option>
                        {governorates.map((g) => (
                          <option key={g} value={g}>{g}</option>
                        ))}
                      </select>
                    </label>
                    {viewerIsShia && (
                      <label className="space-y-1">
                        <span className="text-xs font-medium text-[#5f6470]">النسب (شيعة)</span>
                        <select
                          value={filters.lineage}
                          onChange={(e) => setFilters({ ...filters, lineage: e.target.value })}
                          className="w-full px-3 py-2.5 rounded-xl bg-[#f6f7f9] border border-[#e7e9ee] text-sm"
                        >
                          <option value="">الكل</option>
                          {LINEAGE_OPTIONS.filter((x) => x !== 'أفضل عدم الإجابة').map((ln) => (
                            <option key={ln} value={ln}>{ln}</option>
                          ))}
                        </select>
                      </label>
                    )}
                    <label className="space-y-1">
                      <span className="text-xs font-medium text-[#5f6470]">الحالة الاجتماعية</span>
                      <select
                        value={filters.maritalStatus}
                        onChange={(e) => setFilters({ ...filters, maritalStatus: e.target.value })}
                        className="w-full px-3 py-2.5 rounded-xl bg-[#f6f7f9] border border-[#e7e9ee] text-sm"
                      >
                        <option value="">الكل</option>
                        {(profile.gender === 'male' ? MARITAL_STATUS_FEMALE : MARITAL_STATUS_MALE).map((m) => (
                          <option key={m} value={m}>{m}</option>
                        ))}
                      </select>
                    </label>
                    <label className="space-y-1">
                      <span className="text-xs font-medium text-[#5f6470]">الأولاد</span>
                      <select
                        value={filters.hasChildren}
                        onChange={(e) => setFilters({ ...filters, hasChildren: e.target.value })}
                        className="w-full px-3 py-2.5 rounded-xl bg-[#f6f7f9] border border-[#e7e9ee] text-sm"
                      >
                        <option value="">الكل</option>
                        <option value="no">بدون أولاد</option>
                        <option value="yes">لديه/لديها أولاد</option>
                      </select>
                    </label>
                    <label className="space-y-1">
                      <span className="text-xs font-medium text-[#5f6470]">الاستعداد للزواج الحقيقي بعد الموافقة</span>
                      <select
                        value={filters.marriageReadiness}
                        onChange={(e) => setFilters({ ...filters, marriageReadiness: e.target.value })}
                        className="w-full px-3 py-2.5 rounded-xl bg-[#f6f7f9] border border-[#e7e9ee] text-sm"
                      >
                        <option value="">الكل</option>
                        {MARRIAGE_READINESS_OPTIONS.map((r) => (
                          <option key={r} value={r}>{r}</option>
                        ))}
                      </select>
                    </label>
                    <label className="space-y-1">
                      <span className="text-xs font-medium text-[#5f6470]">التحصيل الدراسي</span>
                      <select
                        value={filters.education}
                        onChange={(e) => setFilters({ ...filters, education: e.target.value })}
                        className="w-full px-3 py-2.5 rounded-xl bg-[#f6f7f9] border border-[#e7e9ee] text-sm"
                      >
                        <option value="">الكل</option>
                        {educations.map((ed) => (
                          <option key={ed} value={ed}>{ed}</option>
                        ))}
                      </select>
                    </label>
                    <label className="space-y-1">
                      <span className="text-xs font-medium text-[#5f6470]">الاهتمامات</span>
                      <select
                        value={filters.hobby}
                        onChange={(e) => setFilters({ ...filters, hobby: e.target.value })}
                        className="w-full px-3 py-2.5 rounded-xl bg-[#f6f7f9] border border-[#e7e9ee] text-sm"
                      >
                        <option value="">الكل</option>
                        {HOBBIES.map((h) => (
                          <option key={h} value={h}>{h}</option>
                        ))}
                      </select>
                    </label>
                    <label className="space-y-1">
                      <span className="text-xs font-medium text-[#5f6470]">الديانة</span>
                      <select
                        value={filters.religion}
                        onChange={(e) => setFilters({ ...filters, religion: e.target.value })}
                        className="w-full px-3 py-2.5 rounded-xl bg-[#f6f7f9] border border-[#e7e9ee] text-sm"
                      >
                        <option value="">الكل</option>
                        {religions.map((r) => (
                          <option key={r} value={r}>{r}</option>
                        ))}
                      </select>
                    </label>
                    <label className="space-y-1">
                      <span className="text-xs font-medium text-[#5f6470]">الالتزام الديني</span>
                      <select
                        value={filters.religiosity}
                        onChange={(e) => setFilters({ ...filters, religiosity: e.target.value })}
                        className="w-full px-3 py-2.5 rounded-xl bg-[#f6f7f9] border border-[#e7e9ee] text-sm"
                      >
                        <option value="">الكل</option>
                        {RELIGIOSITY_SELF.map((r) => (
                          <option key={r} value={r}>{r}</option>
                        ))}
                      </select>
                    </label>
                    <label className="space-y-1">
                      <span className="text-xs font-medium text-[#5f6470]">التدخين</span>
                      <select
                        value={filters.smoking}
                        onChange={(e) => setFilters({ ...filters, smoking: e.target.value })}
                        className="w-full px-3 py-2.5 rounded-xl bg-[#f6f7f9] border border-[#e7e9ee] text-sm"
                      >
                        <option value="">الكل</option>
                        {SMOKING_OPTIONS.map((s) => (
                          <option key={s} value={s}>{s}</option>
                        ))}
                      </select>
                    </label>
                    <label className="space-y-1">
                      <span className="text-xs font-medium text-[#5f6470]">توقيت الأطفال وتخطيط الأسرة</span>
                      <select
                        value={filters.childrenTiming}
                        onChange={(e) => setFilters({ ...filters, childrenTiming: e.target.value })}
                        className="w-full px-3 py-2.5 rounded-xl bg-[#f6f7f9] border border-[#e7e9ee] text-sm"
                      >
                        <option value="">الكل</option>
                        {CHILDREN_TIMING_OPTIONS.map((c) => (
                          <option key={c} value={c}>{c}</option>
                        ))}
                      </select>
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <label className="space-y-1">
                        <span className="text-xs font-medium text-[#5f6470]">العمر من</span>
                        <input
                          type="number"
                          min={18}
                          max={99}
                          value={filters.ageMin}
                          onChange={(e) => setFilters({ ...filters, ageMin: e.target.value })}
                          className="w-full px-3 py-2.5 rounded-xl bg-[#f6f7f9] border border-[#e7e9ee] text-sm tabular-nums"
                        />
                      </label>
                      <label className="space-y-1">
                        <span className="text-xs font-medium text-[#5f6470]">إلى</span>
                        <input
                          type="number"
                          min={18}
                          max={99}
                          value={filters.ageMax}
                          onChange={(e) => setFilters({ ...filters, ageMax: e.target.value })}
                          className="w-full px-3 py-2.5 rounded-xl bg-[#f6f7f9] border border-[#e7e9ee] text-sm tabular-nums"
                        />
                      </label>
                    </div>
                    <label className="space-y-1">
                      <span className="text-xs font-medium text-[#5f6470]">الترتيب حسب الأولوية</span>
                      <select
                        value={filters.sort}
                        onChange={(e) => setFilters({ ...filters, sort: e.target.value })}
                        className="w-full px-3 py-2.5 rounded-xl bg-[#f6f7f9] border border-[#e7e9ee] text-sm"
                      >
                        <option value="compatibility">أعلى توافق متبادل</option>
                        <option value="intellectual">أعلى توافق فكري</option>
                        <option value="lifestyle">أعلى توافق بنمط الحياة</option>
                        <option value="age_asc">الأصغر سناً</option>
                      </select>
                    </label>

                    <div className="flex flex-col gap-3 pt-2 border-t border-[#e7e9ee]">
                      <label className="flex items-center gap-3 text-xs text-[#5f6470]">
                        <span>الحد الأدنى لنسبة التوافق:</span>
                        <input
                          type="range"
                          min={0}
                          max={90}
                          step={5}
                          value={Number(filters.minMatch)}
                          onChange={(e) => setFilters({ ...filters, minMatch: e.target.value })}
                          className="accent-[#0a63e0]"
                        />
                        <span className="font-bold text-[#0a63e0] tabular-nums">{filters.minMatch}%</span>
                      </label>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={resetAllFilters}
                          className="px-4 py-2 rounded-full bg-[#f6f7f9] text-xs font-medium cursor-pointer flex items-center gap-1"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>إعادة ضبط</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setPage(1);
                            setShowFilters(false);
                            void loadDiscover(1);
                          }}
                          className="px-6 py-2 rounded-full bg-[#0a63e0] text-white text-xs font-semibold cursor-pointer"
                        >
                          تطبيق الفلاتر
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {loadingDiscover ? (
                  <div className="max-w-xl mx-auto space-y-3 py-6">
                    <div className="h-[340px] rounded-[28px] bg-white border border-[#e0e7f2] mithaq-search-scan p-5 flex flex-col justify-between">
                      <div className="flex items-center gap-3">
                        <div className="w-14 h-14 rounded-full bg-[#eef2f8]" />
                        <div className="space-y-2 flex-1">
                          <div className="h-4 w-1/2 rounded-full bg-[#eef2f8]" />
                          <div className="h-3 w-1/3 rounded-full bg-[#eef2f8]" />
                        </div>
                      </div>
                      <div className="text-center text-xs text-[#5f6470]">
                        جاري ترتيب الطبقات وفق التوافق المتبادل الدقيق...
                      </div>
                      <div className="grid grid-cols-3 gap-2">
                        <div className="h-11 rounded-full bg-[#eef2f8]" />
                        <div className="h-11 rounded-full bg-[#eef2f8]" />
                        <div className="h-11 rounded-full bg-[#eef2f8]" />
                      </div>
                    </div>
                  </div>
                ) : visibleCards.length === 0 ? (
                  <div className="bg-white rounded-[32px] border border-[#e7e9ee] py-20 px-6 text-center mithaq-enter">
                    <div className="w-16 h-16 rounded-full bg-[#eef4fd] text-[#0a63e0] mx-auto grid place-items-center mb-5 mithaq-float">
                      <Search className="w-7 h-7" />
                    </div>
                    <h3 className="text-2xl font-bold text-[#111318] mb-2">ماكو نتائج مطابقة حالياً</h3>
                    <p className="text-sm text-[#5f6470] max-w-md mx-auto leading-7 mb-5">
                      جرّب توسع خيارات البحث أو مسح كلمة البحث حتى تظهر إلك طبقات أكثر.
                    </p>
                    <button
                      type="button"
                      onClick={resetAllFilters}
                      className="px-6 py-2.5 rounded-full bg-[#0a63e0] text-white text-sm font-semibold cursor-pointer"
                    >
                      عرض جميع النتائج المتاحة
                    </button>
                  </div>
                ) : viewMode === 'layers' && activeCard ? (
                  /* ---------- LAYERED STACK VIEW ---------- */
                  <div className="space-y-4 pt-1">
                    <div className="flex items-center justify-between text-xs text-[#5f6470] px-1">
                      <span className="font-semibold text-[#0b1a45] tabular-nums">
                        الطبقة {safeIdx + 1} من {visibleCards.length}
                      </span>
                      <span>اضغط على أزرار الطبقة</span>
                    </div>

                    <div className="relative pb-6 pt-1">
                      {/* Back Layer 2 */}
                      {stackNext2 && (
                        <div
                          className="absolute inset-x-5 top-5 bottom-0 rounded-[28px] bg-[#edf2fa] border border-[#d6e0f0] pointer-events-none transition-all duration-300"
                          aria-hidden="true"
                        />
                      )}
                      {/* Back Layer 1 */}
                      {stackNext1 && (
                        <div
                          className="absolute inset-x-2.5 top-2.5 bottom-2.5 rounded-[28px] bg-[#f8faff] border border-[#d8e3f4] pointer-events-none shadow-sm transition-all duration-300"
                          aria-hidden="true"
                        />
                      )}

                      {/* Active Front Layer Card */}
                      <article
                        key={activeCard.id}
                        className={`relative z-10 mithaq-layer-front bg-white rounded-[28px] border border-[#d7e1f1] p-4 shadow-[0_22px_50px_-28px_rgba(11,26,69,0.34)] space-y-4 ${
                          layerExit === 'left'
                            ? 'mithaq-layer-exit-left'
                            : layerExit === 'right'
                              ? 'mithaq-layer-exit-right'
                              : ''
                        }`}
                      >
                        {/* Layer Header */}
                        <div className="flex items-start justify-between gap-2.5">
                          <div className="flex items-center gap-3.5 min-w-0">
                            <div className="relative shrink-0">
                              <UnifiedAvatar gender={activeCard.gender} size={62} />
                              {formatPresence(activeCard.isOnline, activeCard.lastSeenAt).isNowOnline && (
                                <span
                                  className="absolute bottom-0 left-0 w-3.5 h-3.5 rounded-full bg-[#16a34a] border-2 border-white"
                                  aria-hidden="true"
                                />
                              )}
                            </div>
                            <div className="min-w-0">
                              <h2 className="text-xl sm:text-2xl font-bold text-[#0b1a45] truncate">
                                {activeCard.displayName}
                              </h2>
                              <p className="text-xs sm:text-sm text-[#5f6470] mt-0.5 tabular-nums">
                                {activeCard.age} سنة · {activeCard.governorate} · {activeCard.maritalStatus}
                                {activeCard.hasChildren === true
                                  ? ` (${activeCard.childrenCount ? `${activeCard.childrenCount} ولد` : 'يوجد أولاد'})`
                                  : ''}
                              </p>
                              <p className="text-xs text-[#383c47] mt-1">
                                {activeCard.education} · {activeCard.occupation}
                                {activeCard.lineage ? ` · ${activeCard.lineage}` : ''}
                                {activeCard.marriageReadiness ? ` · ${activeCard.marriageReadiness}` : ''}
                              </p>
                            </div>
                          </div>

                          <div className="shrink-0 flex flex-col items-center gap-1 bg-[#f8fbff] border border-[#dce6f7] rounded-2xl px-3 py-2 shadow-[0_6px_16px_-10px_rgba(10,99,224,0.28)]">
                            <CompatibilityRingMini
                              score={activeCard.compatibility.overall}
                              meetsMandatory={activeCard.compatibility.meetsMandatory}
                              size={58}
                              strokeWidth={5.5}
                            />
                            <div className="text-[10px] font-bold text-[#0b1a45] whitespace-nowrap">التوافق</div>
                          </div>
                        </div>

                        {/* 6-Pillar Compact Bar Preview */}
                        {activeCard.compatibility.pillars && activeCard.compatibility.pillars.length > 0 && (
                          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 pt-3 border-t border-[#eef2f8]">
                            {activeCard.compatibility.pillars.map((p) => (
                              <div key={p.key} className="p-2.5 rounded-2xl bg-[#f6f8fc] border border-[#e7edf6] space-y-1">
                                <div className="flex items-center justify-between text-[11px] gap-1">
                                  <span className="text-[#5f6470] truncate">{p.label}</span>
                                  <strong className="text-[#0b1a45] tabular-nums">{p.score}%</strong>
                                </div>
                                <div className="h-1.5 rounded-full bg-[#e3eaf5] overflow-hidden">
                                  <div
                                    className={`h-full rounded-full ${
                                      p.score >= 80 ? 'bg-[#0a63e0]' : p.score >= 60 ? 'bg-[#35b6ff]' : 'bg-[#d97706]'
                                    }`}
                                    style={{ width: `${p.score}%` }}
                                  />
                                </div>
                              </div>
                            ))}
                          </div>
                        )}

                        {activeCard.summaryNote && (
                          <p className="text-sm text-[#383c47] leading-7 line-clamp-3 bg-[#f6f7f9] p-4 rounded-2xl">
                            {activeCard.summaryNote}
                          </p>
                        )}

                        {/* Quick Compatibility vs Differences Peek */}
                        <div className="grid sm:grid-cols-2 gap-2.5 text-xs leading-6">
                          <div className="p-3 rounded-2xl bg-[#f0fdf4] border border-[#dcfce7] text-[#166534]">
                            <div className="font-bold mb-0.5">نقاط التوافق</div>
                            <div>
                              {activeCard.compatibility.reasons[0] || 'انسجام عام بناءً على القيم والتفضيلات.'}
                            </div>
                          </div>
                          <div className="p-3 rounded-2xl bg-[#fffdf5] border border-[#fde68a] text-[#92400e]">
                            <div className="font-bold mb-0.5">
                              أهم اختلاف ({activeCard.compatibility.detailedDifferences?.length || activeCard.compatibility.differences.length})
                            </div>
                            <div>
                              {activeCard.compatibility.detailedDifferences?.[0]?.category ||
                                activeCard.compatibility.differences[0] ||
                                'لا توجد خلافات جوهرية مسجلة'}
                            </div>
                          </div>
                        </div>

                        {/* Creative Interactive Action Bar right on the Layer */}
                        <div className="pt-3 border-t border-[#eef2f8] space-y-2.5">
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                            <button
                              type="button"
                              onClick={() => stepLayer('next', visibleCards.length)}
                              className="mithaq-icon-btn py-3 px-3 rounded-2xl bg-[#f6f7f9] border border-[#e7e9ee] text-[#111318] text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                            >
                              <ChevronLeft className="w-4 h-4" />
                              <span>تخطي / التالي</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => toggleSaveCard(activeCard.id)}
                              className={`mithaq-icon-btn py-3 px-3 rounded-2xl border text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${
                                savedIds.includes(activeCard.id)
                                  ? 'bg-[#fef9e7] border-[#d8b25a] text-[#8a6510]'
                                  : 'bg-[#f6f7f9] border-[#e7e9ee] text-[#111318]'
                              }`}
                            >
                              <Bookmark className="w-4 h-4" />
                              <span>{savedIds.includes(activeCard.id) ? 'محفوظ' : 'حفظ'}</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                setSelectedCardFocusFeatures(false);
                                setSelectedCardFeatureReqId(undefined);
                                setSelectedCard(activeCard);
                              }}
                              className="mithaq-icon-btn py-3 px-3 rounded-2xl bg-[#eef4fd] border border-[#cfe0fa] text-[#0a63e0] text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                            >
                              <Scale className="w-4 h-4" />
                              <span>التوافق والفروقات</span>
                            </button>

                            <button
                              type="button"
                              onClick={async () => {
                                if (activeCard.featureRequestStatus === 'approved' || activeCard.featureRequestStatus === 'direct') {
                                  setSelectedCardFocusFeatures(true);
                                  setSelectedCard(activeCard);
                                  return;
                                }
                                if (activeCard.featureRequestStatus === 'pending') {
                                  showToast('ok', 'تم إرسال طلب معرفة الملامح مسبقاً وبانتظار الموافقة.');
                                  return;
                                }
                                try {
                                  await requestFeatureView(activeCard.id, profile.displayName, activeCard.displayName);
                                  showToast('ok', 'تم إرسال طلب معرفة الملامح المحايدة بنجاح.');
                                  void loadDiscover(page);
                                } catch (err: any) {
                                  showToast('err', err.message || 'تعذر إرسال الطلب.');
                                }
                              }}
                              className="mithaq-icon-btn py-3 px-3 rounded-2xl bg-[#f7f6f2] border border-[#ddd7c9] text-[#0b1a45] text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                            >
                              <Sparkles className="w-4 h-4 text-[#0a63e0]" />
                              <span>
                                {activeCard.featureRequestStatus === 'approved' || activeCard.featureRequestStatus === 'direct'
                                  ? 'عرض الملامح'
                                  : activeCard.featureRequestStatus === 'pending'
                                    ? 'بانتظار الرد'
                                    : 'طلب الملامح'}
                              </span>
                            </button>
                          </div>

                          <div className="flex items-center gap-2">
                            {visibleCards.length > 1 && (
                              <button
                                type="button"
                                onClick={() => stepLayer('prev', visibleCards.length)}
                                title="الطبقة السابقة"
                                aria-label="الطبقة السابقة"
                                className="mithaq-icon-btn w-12 h-12 rounded-2xl bg-[#f6f7f9] border border-[#e7e9ee] text-[#111318] grid place-items-center shrink-0 cursor-pointer"
                              >
                                <ChevronRight className="w-5 h-5" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedCardFocusFeatures(false);
                                setSelectedCardFeatureReqId(undefined);
                                setSelectedCard(activeCard);
                              }}
                              className="mithaq-btn-primary flex-1 h-12 rounded-2xl bg-[#0a63e0] text-white text-sm font-bold flex items-center justify-center gap-2 cursor-pointer"
                            >
                              <HeartHandshake className="w-4 h-4" />
                              <span>
                                {activeCard.marriageRequestStatus === 'accepted'
                                  ? 'متابعة المحادثة الخاصة'
                                  : activeCard.marriageRequestStatus === 'sent_pending'
                                    ? 'تم إرسال طرقة الباب (عرض التفاصيل)'
                                    : 'طرقة باب جادة وعرض الملف الكامل'}
                              </span>
                            </button>
                          </div>
                        </div>
                      </article>
                    </div>
                  </div>
                ) : (
                  /* ---------- GRID VIEW ---------- */
                  <div className="grid grid-cols-1 gap-3.5">
                    {visibleCards.map((card, i) => (
                      <article
                        key={card.id}
                        style={{ animationDelay: `${Math.min(i * 40, 280)}ms` }}
                        onClick={() => setSelectedCard(card)}
                        className="mithaq-enter group bg-white rounded-[24px] border border-[#e7e9ee] p-4 flex flex-col gap-3.5 hover:border-[#0a63e0]/45 transition-all cursor-pointer"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <UnifiedAvatar gender={card.gender} size={52} />
                            <div className="min-w-0">
                              <h3 className="font-bold text-lg text-[#111318] truncate">{card.displayName}</h3>
                              <p className="text-xs text-[#5f6470] tabular-nums">
                                {card.age} سنة · {card.governorate}
                              </p>
                            </div>
                          </div>
                          <CompatibilityRingMini
                            score={card.compatibility.overall}
                            meetsMandatory={card.compatibility.meetsMandatory}
                            size={50}
                            strokeWidth={5}
                          />
                        </div>

                        <div className="text-xs text-[#5f6470] leading-6">
                          {card.maritalStatus}
                          {card.hasChildren === true
                            ? ` (${card.childrenCount ? `${card.childrenCount} ولد` : 'يوجد أولاد'})`
                            : ''}
                          {' · '}
                          {card.education} · {card.occupation}
                          {card.lineage ? ` · ${card.lineage}` : ''}
                        </div>

                        <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-[11px] text-[#5f6470] pt-3 border-t border-[#e7e9ee] tabular-nums">
                          <div className="flex justify-between">
                            <span>الفكري</span>
                            <strong className="text-[#111318]">{card.compatibility.intellectual}%</strong>
                          </div>
                          <div className="flex justify-between">
                            <span>الاجتماعي</span>
                            <strong className="text-[#111318]">{card.compatibility.social}%</strong>
                          </div>
                          <div className="flex justify-between">
                            <span>نمط الحياة</span>
                            <strong className="text-[#111318]">{card.compatibility.lifestyle}%</strong>
                          </div>
                          <div className="flex justify-between">
                            <span>المواصفات</span>
                            <strong className="text-[#111318]">{card.compatibility.specs}%</strong>
                          </div>
                        </div>

                        <div className="mt-auto pt-2 flex items-center justify-between text-xs font-semibold text-[#0a63e0]">
                          <span>عرض التوافق والاختلافات</span>
                          <span>←</span>
                        </div>
                      </article>
                    ))}
                  </div>
                )}

                {totalPages > 1 && !showSavedOnly && (
                  <div className="flex justify-center gap-2 pt-3">
                    {Array.from({ length: totalPages }).map((_, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => {
                          setPage(idx + 1);
                          void loadDiscover(idx + 1);
                        }}
                        className={`w-9 h-9 rounded-full text-sm font-medium tabular-nums cursor-pointer ${
                          page === idx + 1 ? 'bg-[#0a63e0] text-white' : 'bg-white border border-[#e7e9ee]'
                        }`}
                      >
                        {idx + 1}
                      </button>
                    ))}
                  </div>
                )}

                <p className="text-[11px] text-[#5f6470] text-center pt-1">
                  نسبة التوافق هي نتيجة حسابية دقيقة مبنية على البيانات المدخلة والتفضيلات المتبادلة، وليست ضماناً للتوافق الحقيقي.
                </p>
              </div>
            );
          })()}

          {/* ---------- PROFILE ---------- */}
          {section === 'profile' && (() => {
            const completionItems = [
              Boolean(profile.displayName),
              Boolean(profile.age && profile.governorate && profile.maritalStatus),
              Boolean(profile.education && profile.occupation),
              Boolean(profile.marriageReadiness),
              Boolean(profile.housingType),
              Boolean(profile.incomeStability),
              Boolean(profile.religiosity && profile.religion),
              Boolean(profile.hobbies.length > 0),
              Boolean(profile.globalLifestyle && Object.values(profile.globalLifestyle).some((v) => (Array.isArray(v) ? v.length > 0 : Boolean(v)))),
              Boolean(profile.preferences?.priorities?.length > 0),
            ];
            const completionPct = Math.round(
              (completionItems.filter(Boolean).length / completionItems.length) * 100
            );
            const sortedPriorities = [...(profile.preferences?.priorities || [])].sort(
              (a, b) => a.rank - b.rank
            );
            return (
              <div className="space-y-4">
                {/* 0. Hero Summary & Quick Animated Actions */}
                <div className="mithaq-enter rounded-[26px] bg-gradient-to-l from-[#0b1a45] via-[#102561] to-[#0a49b5] text-white p-5 shadow-[0_18px_40px_-22px_rgba(11,26,69,0.55)] space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="flex items-center gap-4 min-w-0">
                      <div className="p-1 rounded-full bg-white/15 ring-2 ring-white/25 shrink-0">
                        <UnifiedAvatar gender={profile.gender} size={72} />
                      </div>
                      <div className="min-w-0">
                        <h2 className="text-2xl sm:text-3xl font-bold truncate">{profile.displayName}</h2>
                        <p className="text-sm text-white/80 mt-1 tabular-nums">
                          {profile.age} سنة · {profile.governorate} · {profile.maritalStatus}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={onEditFullProfile}
                        className="mithaq-btn-primary px-5 py-2.5 rounded-full bg-white text-[#0b1a45] text-sm font-bold hover:bg-[#eef4fd] cursor-pointer shadow-sm"
                      >
                        تعديل الملف الكامل
                      </button>
                      <button
                        type="button"
                        onClick={() => setSection('discover')}
                        className="mithaq-icon-btn px-4 py-2.5 rounded-full bg-white/15 border border-white/25 text-white text-xs font-semibold hover:bg-white/25 cursor-pointer flex items-center gap-1.5"
                      >
                        <Sparkles className="w-4 h-4" />
                        <span>الأنسب لي</span>
                      </button>
                    </div>
                  </div>

                  {/* Completion Meter */}
                  <div className="pt-4 border-t border-white/15 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-white/85 font-medium">نسبة اكتمال الملف الشخصي</span>
                      <span className="font-bold tabular-nums">{completionPct}%</span>
                    </div>
                    <div className="h-2 rounded-full bg-white/15 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-l from-[#60a5fa] to-[#f4d58a] transition-all duration-700 ease-out"
                        style={{ width: `${completionPct}%` }}
                      />
                    </div>
                  </div>
                </div>

                {/* 1. Basic Identity */}
                <section className="mithaq-enter bg-white rounded-[28px] border border-[#e7e9ee] p-5 sm:p-6 space-y-4">
                  <div className="flex items-center gap-2.5">
                    <span className="w-7 h-7 rounded-full bg-[#eef4fd] text-[#0a63e0] text-xs font-bold grid place-items-center tabular-nums">1</span>
                    <h3 className="text-base font-bold text-[#111318]">المعلومات الأساسية والهوية</h3>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-sm">
                    <div className="p-3.5 rounded-2xl bg-[#f6f7f9] border border-[#eceff4] transition-transform hover:-translate-y-0.5">
                      <div className="text-[11px] text-[#5f6470]">العمر</div>
                      <div className="font-bold text-[#111318] mt-1 tabular-nums">{profile.age} سنة</div>
                    </div>
                    <div className="p-3.5 rounded-2xl bg-[#f6f7f9] border border-[#eceff4] transition-transform hover:-translate-y-0.5">
                      <div className="text-[11px] text-[#5f6470]">المحافظة</div>
                      <div className="font-bold text-[#111318] mt-1">{profile.governorate}</div>
                    </div>
                    <div className="p-3.5 rounded-2xl bg-[#f6f7f9] border border-[#eceff4] transition-transform hover:-translate-y-0.5">
                      <div className="text-[11px] text-[#5f6470]">الحالة الاجتماعية</div>
                      <div className="font-bold text-[#111318] mt-1">{profile.maritalStatus}</div>
                    </div>
                    {profile.ethnicity && (
                      <div className="p-3.5 rounded-2xl bg-[#f6f7f9] border border-[#eceff4] transition-transform hover:-translate-y-0.5">
                        <div className="text-[11px] text-[#5f6470]">القومية</div>
                        <div className="font-bold text-[#111318] mt-1">{profile.ethnicity}</div>
                      </div>
                    )}
                    {profile.hasChildren === true && (
                      <div className="p-3.5 rounded-2xl bg-[#fff7ed] border border-[#fed7aa] sm:col-span-2 transition-transform hover:-translate-y-0.5">
                        <div className="text-[11px] text-[#b45309]">الأولاد</div>
                        <div className="font-bold text-[#9a3412] mt-1 tabular-nums">
                          {profile.childrenCount ? `${profile.childrenCount} ولد` : 'يوجد أولاد'}
                          {profile.childrenCustody ? ` · ${profile.childrenCustody}` : ''}
                        </div>
                      </div>
                    )}
                  </div>
                </section>

                {/* 2. Education, Work & Stability */}
                <section className="mithaq-enter bg-white rounded-[28px] border border-[#e7e9ee] p-5 sm:p-6 space-y-4">
                  <div className="flex items-center gap-2.5">
                    <span className="w-7 h-7 rounded-full bg-[#eef4fd] text-[#0a63e0] text-xs font-bold grid place-items-center tabular-nums">2</span>
                    <h3 className="text-base font-bold text-[#111318]">التعليم والعمل والاستعداد للزواج</h3>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                    <div className="p-3.5 rounded-2xl bg-[#f6f7f9] border border-[#eceff4]">
                      <div className="text-[11px] text-[#5f6470]">التحصيل الدراسي</div>
                      <div className="font-bold text-[#111318] mt-1">{profile.education}</div>
                    </div>
                    <div className="p-3.5 rounded-2xl bg-[#f6f7f9] border border-[#eceff4]">
                      <div className="text-[11px] text-[#5f6470]">العمل</div>
                      <div className="font-bold text-[#111318] mt-1">{profile.occupation}</div>
                    </div>
                    {profile.incomeStability && (
                      <div className="p-3.5 rounded-2xl bg-[#f6f7f9] border border-[#eceff4]">
                        <div className="text-[11px] text-[#5f6470]">الاستقرار المادي</div>
                        <div className="font-bold text-[#111318] mt-1">{profile.incomeStability}</div>
                      </div>
                    )}
                    {profile.housingType && (
                      <div className="p-3.5 rounded-2xl bg-[#f6f7f9] border border-[#eceff4]">
                        <div className="text-[11px] text-[#5f6470]">وضع السكن</div>
                        <div className="font-bold text-[#111318] mt-1">{profile.housingType}</div>
                      </div>
                    )}
                    {profile.marriageReadiness && (
                      <div className="p-3.5 rounded-2xl bg-[#eef4fd] border border-[#cfe0fa] sm:col-span-2">
                        <div className="text-[11px] text-[#0a63e0] font-medium">الاستعداد للزواج الحقيقي بعد الموافقة</div>
                        <div className="font-bold text-[#0b1a45] mt-1">{profile.marriageReadiness}</div>
                      </div>
                    )}
                  </div>
                </section>

                {/* 3. Personal & Religious Traits */}
                <section className="mithaq-enter bg-white rounded-[28px] border border-[#e7e9ee] p-5 sm:p-6 space-y-4">
                  <div className="flex items-center gap-2.5">
                    <span className="w-7 h-7 rounded-full bg-[#eef4fd] text-[#0a63e0] text-xs font-bold grid place-items-center tabular-nums">3</span>
                    <h3 className="text-base font-bold text-[#111318]">المواصفات الشخصية والدينية</h3>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-sm">
                    <div className="p-3.5 rounded-2xl bg-[#f6f7f9] border border-[#eceff4]">
                      <div className="text-[11px] text-[#5f6470]">الطول</div>
                      <div className="font-bold text-[#111318] mt-1 tabular-nums">{profile.heightCm} سم</div>
                    </div>
                    <div className="p-3.5 rounded-2xl bg-[#f6f7f9] border border-[#eceff4]">
                      <div className="text-[11px] text-[#5f6470]">الديانة</div>
                      <div className="font-bold text-[#111318] mt-1">{profile.religion}</div>
                    </div>
                    <div className="p-3.5 rounded-2xl bg-[#f6f7f9] border border-[#eceff4]">
                      <div className="text-[11px] text-[#5f6470]">الالتزام الديني</div>
                      <div className="font-bold text-[#111318] mt-1">{profile.religiosity}</div>
                    </div>
                    {viewerIsShia && profile.lineage && (
                      <div className="p-3.5 rounded-2xl bg-[#eef4fd] border border-[#cfe0fa]">
                        <div className="text-[11px] text-[#0a63e0]">النسب</div>
                        <div className="font-bold text-[#0b1a45] mt-1">{profile.lineage}</div>
                      </div>
                    )}
                    {profile.gender === 'female' && profile.hijabStyle && (
                      <div className="p-3.5 rounded-2xl bg-[#f6f7f9] border border-[#eceff4] col-span-2 sm:col-span-2">
                        <div className="text-[11px] text-[#5f6470]">طبيعة الحجاب</div>
                        <div className="font-bold text-[#111318] mt-1">{profile.hijabStyle}</div>
                      </div>
                    )}
                  </div>
                </section>

                {/* 4. Values & Lifestyle */}
                {profile.globalLifestyle && Object.values(profile.globalLifestyle).some((v) => (Array.isArray(v) ? v.length > 0 : Boolean(v))) && (
                  <section className="mithaq-enter bg-white rounded-[28px] border border-[#e7e9ee] p-5 sm:p-6 space-y-4">
                    <div className="flex items-center gap-2.5">
                      <span className="w-7 h-7 rounded-full bg-[#eef4fd] text-[#0a63e0] text-xs font-bold grid place-items-center tabular-nums">4</span>
                      <h3 className="text-base font-bold text-[#111318]">القيم ونمط الحياة</h3>
                    </div>
                    <div className="grid sm:grid-cols-2 gap-2.5 text-xs">
                      {profile.globalLifestyle.communicationStyle && (
                        <div className="p-3 rounded-2xl bg-[#f6f7f9] border border-[#eceff4]">
                          <div className="text-[10px] text-[#5f6470]">أسلوب التواصل</div>
                          <div className="font-semibold text-[#111318] mt-0.5">{profile.globalLifestyle.communicationStyle}</div>
                        </div>
                      )}
                      {profile.globalLifestyle.conflictResolution && (
                        <div className="p-3 rounded-2xl bg-[#f6f7f9] border border-[#eceff4]">
                          <div className="text-[10px] text-[#5f6470]">إدارة الخلافات</div>
                          <div className="font-semibold text-[#111318] mt-0.5">{profile.globalLifestyle.conflictResolution}</div>
                        </div>
                      )}
                      {profile.globalLifestyle.financialStyle && (
                        <div className="p-3 rounded-2xl bg-[#f6f7f9] border border-[#eceff4]">
                          <div className="text-[10px] text-[#5f6470]">الإدارة المالية</div>
                          <div className="font-semibold text-[#111318] mt-0.5">{profile.globalLifestyle.financialStyle}</div>
                        </div>
                      )}
                      {profile.globalLifestyle.childrenTiming && (
                        <div className="p-3 rounded-2xl bg-[#f6f7f9] border border-[#eceff4]">
                          <div className="text-[10px] text-[#5f6470]">توقيت الأطفال</div>
                          <div className="font-semibold text-[#111318] mt-0.5">{profile.globalLifestyle.childrenTiming}</div>
                        </div>
                      )}
                      {profile.globalLifestyle.smokingHabit && (
                        <div className="p-3 rounded-2xl bg-[#f6f7f9] border border-[#eceff4]">
                          <div className="text-[10px] text-[#5f6470]">التدخين</div>
                          <div className="font-semibold text-[#111318] mt-0.5">{profile.globalLifestyle.smokingHabit}</div>
                        </div>
                      )}
                      {profile.globalLifestyle.languages && profile.globalLifestyle.languages.length > 0 && (
                        <div className="p-3 rounded-2xl bg-[#f6f7f9] border border-[#eceff4] sm:col-span-2">
                          <div className="text-[10px] text-[#5f6470]">اللغات</div>
                          <div className="font-semibold text-[#111318] mt-0.5">{profile.globalLifestyle.languages.join(' · ')}</div>
                        </div>
                      )}
                    </div>
                  </section>
                )}

                {/* 5. Hobbies & Priorities */}
                {(profile.hobbies.length > 0 || sortedPriorities.length > 0) && (
                  <section className="mithaq-enter bg-white rounded-[28px] border border-[#e7e9ee] p-5 sm:p-6 space-y-5">
                    {profile.hobbies.length > 0 && (
                      <div className="space-y-2.5">
                        <div className="flex items-center gap-2.5">
                          <span className="w-7 h-7 rounded-full bg-[#eef4fd] text-[#0a63e0] text-xs font-bold grid place-items-center tabular-nums">5</span>
                          <h3 className="text-base font-bold text-[#111318]">الهوايات والاهتمامات</h3>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {profile.hobbies.map((h) => (
                            <span
                              key={h}
                              className="px-3 py-1.5 rounded-xl bg-[#f6f7f9] border border-[#e7e9ee] text-xs font-medium text-[#111318]"
                            >
                              {h}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                    {sortedPriorities.length > 0 && (
                      <div className={`space-y-2.5 ${profile.hobbies.length > 0 ? 'pt-4 border-t border-[#e7e9ee]' : ''}`}>
                        <div className="flex items-center gap-2.5">
                          <span className="w-7 h-7 rounded-full bg-[#eef4fd] text-[#0a63e0] text-xs font-bold grid place-items-center tabular-nums">
                            {profile.hobbies.length > 0 ? 6 : 5}
                          </span>
                          <h3 className="text-base font-bold text-[#111318]">
                            {profile.gender === 'female' ? 'ترتيب أولويات صفات الزوج المطلوب' : 'ترتيب أولويات مواصفات الزوجة المطلوبة'}
                          </h3>
                        </div>
                        <div className="space-y-2">
                          {sortedPriorities.map((item, idx) => {
                            const lvl = item.priorityLevel ?? (item.mandatory ? 'essential' : 'preferred');
                            const label = lvl === 'essential' ? 'شرط أساسي' : lvl === 'secondary' ? 'ثانوي' : 'تفضيلي';
                            const badgeCls =
                              lvl === 'essential'
                                ? 'bg-[#0b1a45] text-white'
                                : lvl === 'secondary'
                                  ? 'bg-[#0a63e0] text-white'
                                  : 'bg-[#eef2f7] text-[#383c47]';
                            return (
                              <div
                                key={item.key}
                                className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-2xl bg-[#f6f7f9] border border-[#eceff4]"
                              >
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <span className="w-6 h-6 rounded-full bg-white border border-[#d6deec] text-[11px] font-bold text-[#0a63e0] grid place-items-center tabular-nums shrink-0">
                                    {idx + 1}
                                  </span>
                                  <span className="text-sm font-semibold text-[#111318] break-words">{item.label}</span>
                                </div>
                                <span className={`px-2.5 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap shrink-0 ${badgeCls}`}>
                                  {label}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </section>
                )}

                {/* Account Status & Animated Footer Actions */}
                <section className="mithaq-enter bg-white rounded-[28px] border border-[#e7e9ee] p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
                  <div className="space-y-0.5">
                    <div className="text-xs text-[#5f6470]">حالة استقبال الطلبات</div>
                    <div className={`text-sm font-bold ${profile.acceptingRequests ? 'text-[#15803d]' : 'text-[#b45309]'}`}>
                      {profile.acceptingRequests ? 'مفتوحة — يظهر ملفك للجنس الآخر فقط' : 'متوقفة مؤقتاً'}
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setSection('privacy')}
                      className="mithaq-icon-btn px-4 py-2.5 rounded-full bg-[#f6f7f9] border border-[#e2e8f2] text-xs font-semibold text-[#111318] hover:bg-[#eef4fd] hover:text-[#0a63e0] cursor-pointer flex items-center gap-1.5"
                    >
                      <Shield className="w-4 h-4" />
                      <span>إعدادات الخصوصية</span>
                    </button>
                    <button
                      type="button"
                      onClick={onEditFullProfile}
                      className="mithaq-btn-primary px-5 py-2.5 rounded-full bg-[#0a63e0] text-white text-xs font-semibold hover:bg-[#0852ba] cursor-pointer"
                    >
                      تحديث بياناتي
                    </button>
                  </div>
                </section>
              </div>
            );
          })()}

          {/* ---------- MARRIAGE & FEATURE REQUESTS ---------- */}
          {section === 'requests' && (
            <div className="max-w-3xl space-y-6">
              <h1 className="text-2xl font-bold">طلبات الزواج والملامح</h1>

              {/* 1. Incoming Marriage Requests with full profile preview before decision */}
              <div className="bg-white rounded-[28px] border border-[#e7e9ee] p-5 sm:p-6 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-bold text-base">طلبات التعارف الواردة</h2>
                  {pendingIncomingCount > 0 && (
                    <span className="text-xs font-bold text-[#0a63e0] tabular-nums">
                      {pendingIncomingCount} بانتظار قرارك
                    </span>
                  )}
                </div>
                {incomingReqs.length === 0 ? (
                  <p className="text-sm text-[#5f6470]">لا توجد طلبات واردة حالياً.</p>
                ) : (
                  incomingReqs.map((r) => (
                    <div key={r.id} className="p-4 rounded-2xl bg-[#f6f7f9] border border-[#e7e9ee] space-y-3">
                      <div className="flex items-start gap-3">
                        <UnifiedAvatar gender={r.fromUser?.gender || 'male'} size={48} />
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="font-bold text-[15px] text-[#111318]">
                            {r.fromUser?.displayName || 'مستخدم'}
                          </div>
                          <div className="text-xs text-[#5f6470] leading-6">
                            {r.fromUser?.age} سنة · {r.fromUser?.governorate}
                            {r.fromUser?.maritalStatus ? ` · ${r.fromUser.maritalStatus}` : ''}
                            {r.fromUser?.education ? ` · ${r.fromUser.education}` : ''}
                            {r.fromUser?.occupation ? ` · ${r.fromUser.occupation}` : ''}
                            {r.fromUser?.heightCm ? ` · ${r.fromUser.heightCm} سم` : ''}
                          </div>
                          {r.fromUser?.summaryNote && (
                            <p className="text-xs text-[#383c47] leading-6 line-clamp-2">
                              {r.fromUser.summaryNote}
                            </p>
                          )}
                          {r.note && (
                            <p className="text-xs text-[#0b1a45] bg-[#eef4fd] rounded-xl px-3 py-2 leading-6">
                              رسالة التعريف: “{r.note}”
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <button
                          type="button"
                          disabled={loadingProfileId === r.fromUserId}
                          onClick={() => void openUserProfile(r.fromUserId)}
                          className="px-4 py-2 rounded-full bg-white border border-[#cfe0fa] text-[#0a63e0] text-xs font-semibold flex items-center gap-1.5 hover:bg-[#eef4fd] cursor-pointer disabled:opacity-50"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>{loadingProfileId === r.fromUserId ? 'جاري التحميل...' : 'معاينة الملف الكامل'}</span>
                        </button>

                        {r.status === 'pending' ? (
                          <>
                            <button
                              type="button"
                              onClick={async () => {
                                const res = await respondToMarriageRequest(r.id, 'accepted');
                                showToast('ok', 'تم القبول وفتح المحادثة الخاصة.');
                                await loadSecondaryData(true);
                                if (res.conversationId) void openChatById(res.conversationId);
                              }}
                              className="px-4 py-2 rounded-full bg-[#0a63e0] text-white text-xs font-semibold cursor-pointer"
                            >
                              قبول وفتح محادثة
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                await respondToMarriageRequest(r.id, 'rejected');
                                showToast('ok', 'تم الرد بالاعتذار.');
                                await loadSecondaryData(true);
                              }}
                              className="px-4 py-2 rounded-full bg-white border border-[#e7e9ee] text-xs font-medium text-[#5f6470] cursor-pointer"
                            >
                              رفض
                            </button>
                          </>
                        ) : r.status === 'accepted' && r.conversationId ? (
                          <button
                            type="button"
                            onClick={() => openChatById(r.conversationId!)}
                            className="px-4 py-2 rounded-full bg-[#eef4fd] text-[#0a63e0] text-xs font-semibold cursor-pointer"
                          >
                            فتح المحادثة
                          </button>
                        ) : (
                          <span className="text-xs text-[#5f6470] px-2">
                            {r.status === 'rejected' ? 'مرفوض' : 'ملغي'}
                          </span>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>

              {/* 2. Feature Reveal Requests — Clear 3-part layout */}
              <div className="bg-white rounded-[28px] border border-[#e7e9ee] p-5 sm:p-6 space-y-5">
                <h2 className="font-bold text-base flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[#0a63e0]" />
                  <span>طلبات معرفة الملامح</span>
                </h2>

                {/* 2a: Incoming pending feature requests (preview requester BEFORE approving!) */}
                <div className="space-y-3">
                  <h3 className="text-xs font-bold text-[#5f6470]">طلبات واردة بانتظار موافقتك</h3>
                  {incomingFeaturePending.length === 0 ? (
                    <p className="text-sm text-[#5f6470]">لا توجد طلبات جديدة بانتظار ردك حالياً.</p>
                  ) : (
                    incomingFeaturePending.map((fr) => (
                      <div key={fr.id} className="p-4 rounded-2xl bg-[#f6f7f9] border border-[#e7e9ee] space-y-3">
                        <div className="flex items-start gap-3">
                          <UnifiedAvatar gender={fr.requesterPreview?.gender || 'male'} size={44} />
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="text-sm text-[#111318]">
                              <strong>{fr.requesterPreview?.displayName || fr.requesterName}</strong> مهتم بمعرفة وصف الملامح المحايد الخاص بك.
                            </div>
                            {fr.requesterPreview && (
                              <div className="text-xs text-[#5f6470] leading-6">
                                {fr.requesterPreview.age} سنة · {fr.requesterPreview.governorate}
                                {fr.requesterPreview.maritalStatus ? ` · ${fr.requesterPreview.maritalStatus}` : ''}
                                {fr.requesterPreview.education ? ` · ${fr.requesterPreview.education}` : ''}
                                {fr.requesterPreview.occupation ? ` · ${fr.requesterPreview.occupation}` : ''}
                              </div>
                            )}
                          </div>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            disabled={loadingProfileId === fr.requesterId}
                            onClick={() =>
                              void openUserProfile(fr.requesterId, { pendingFeatureRequestId: fr.id })
                            }
                            className="px-4 py-2 rounded-full bg-white border border-[#cfe0fa] text-[#0a63e0] text-xs font-semibold flex items-center gap-1.5 hover:bg-[#eef4fd] cursor-pointer disabled:opacity-50"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>{loadingProfileId === fr.requesterId ? 'جاري التحميل...' : 'معاينة الملف قبل القرار'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await respondToFeatureRequest(fr.id, 'approved');
                              showToast('ok', 'تمت الموافقة! أصبحت ملامحك متاحة لهذا العضو.');
                              await loadSecondaryData(true);
                            }}
                            className="px-4 py-2 rounded-full bg-[#0a63e0] text-white text-xs font-semibold cursor-pointer"
                          >
                            موافقة
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await respondToFeatureRequest(fr.id, 'rejected');
                              showToast('ok', 'تم رفض الطلب.');
                              await loadSecondaryData(true);
                            }}
                            className="px-4 py-2 rounded-full bg-white border border-[#e7e9ee] text-xs text-[#5f6470] cursor-pointer"
                          >
                            رفض
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                {/* 2b: Approved features ready to VIEW! */}
                {(approvedFeaturesForMe.length > 0 || approvedFeaturesByMe.length > 0) && (
                  <div className="space-y-3 pt-4 border-t border-[#e7e9ee]">
                    <h3 className="text-xs font-bold text-[#15803d] flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4" />
                      <span>الملامح الموافق عليها (مكان العرض المباشر)</span>
                    </h3>

                    {approvedFeaturesForMe.map((fr) => (
                      <div key={fr.id} className="p-4 rounded-2xl bg-[#f0fdf4] border border-[#bbf7d0] flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <UnifiedAvatar gender={fr.targetPreview?.gender || 'female'} size={42} />
                          <div className="min-w-0">
                            <div className="font-bold text-sm text-[#111318] truncate">
                              {fr.targetPreview?.displayName || fr.targetName}
                            </div>
                            <div className="text-xs text-[#166534]">
                              تمت الموافقة — يمكنك الآن مشاهدة وصف الملامح الكامل
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={loadingProfileId === fr.targetId}
                          onClick={() => void openUserProfile(fr.targetId, { focusFeatures: true })}
                          className="px-4 py-2 rounded-full bg-[#0a63e0] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                          <span>{loadingProfileId === fr.targetId ? 'جاري الفتح...' : 'مشاهدة الملامح الآن'}</span>
                        </button>
                      </div>
                    ))}

                    {approvedFeaturesByMe.map((fr) => (
                      <div key={fr.id} className="p-4 rounded-2xl bg-[#f6f7f9] border border-[#e7e9ee] flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <UnifiedAvatar gender={fr.requesterPreview?.gender || 'male'} size={42} />
                          <div className="min-w-0">
                            <div className="font-bold text-sm text-[#111318] truncate">
                              {fr.requesterPreview?.displayName || fr.requesterName}
                            </div>
                            <div className="text-xs text-[#5f6470]">
                              وافقت على عرض ملامحك لهذا العضو
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={loadingProfileId === fr.requesterId}
                          onClick={() => void openUserProfile(fr.requesterId)}
                          className="px-4 py-2 rounded-full bg-white border border-[#e7e9ee] text-[#111318] text-xs font-medium cursor-pointer disabled:opacity-50"
                        >
                          عرض ملفه
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {/* 2c: My pending / rejected feature requests */}
                {sentFeatureOther.length > 0 && (
                  <div className="space-y-2.5 pt-4 border-t border-[#e7e9ee]">
                    <h3 className="text-xs font-bold text-[#5f6470]">طلبات ملامح أرسلتها</h3>
                    {sentFeatureOther.map((fr) => (
                      <div key={fr.id} className="p-3.5 rounded-2xl bg-[#f6f7f9] flex flex-wrap items-center justify-between gap-2 text-sm">
                        <span className="truncate font-medium">
                          {fr.targetPreview?.displayName || fr.targetName}
                          {fr.targetPreview?.governorate ? ` · ${fr.targetPreview.governorate}` : ''}
                        </span>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="text-xs text-[#5f6470]">
                            {fr.status === 'pending' ? 'بانتظار الموافقة' : 'مرفوض'}
                          </span>
                          <button
                            type="button"
                            onClick={() => void openUserProfile(fr.targetId)}
                            className="text-xs font-semibold text-[#0a63e0] cursor-pointer"
                          >
                            عرض الملف
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* 3. Outgoing Marriage Requests */}
              <div className="bg-white rounded-[28px] border border-[#e7e9ee] p-5 sm:p-6 space-y-3">
                <h2 className="font-bold text-base">طلبات التعارف التي أرسلتها</h2>
                {outgoingReqs.length === 0 ? (
                  <p className="text-sm text-[#5f6470]">لم ترسل أي طلبات تعارف بعد.</p>
                ) : (
                  outgoingReqs.map((r) => (
                    <div key={r.id} className="p-3.5 rounded-2xl bg-[#f6f7f9] flex flex-wrap items-center justify-between gap-2 text-sm">
                      <div className="min-w-0">
                        <div className="font-semibold text-[#111318] truncate">
                          {r.toUser?.displayName || 'مستخدم'} · {r.toUser?.governorate}
                        </div>
                        <div className="text-xs text-[#5f6470]">
                          {r.status === 'pending' ? 'بانتظار الرد' : r.status === 'accepted' ? 'مقبول' : r.status === 'rejected' ? 'مرفوض' : 'ملغي'}
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => void openUserProfile(r.toUserId)}
                          className="px-3 py-1.5 rounded-full bg-white border border-[#e7e9ee] text-xs font-medium cursor-pointer"
                        >
                          عرض الملف
                        </button>
                        {r.status === 'accepted' && r.conversationId && (
                          <button
                            type="button"
                            onClick={() => void openChatById(r.conversationId!)}
                            className="px-3.5 py-1.5 rounded-full bg-[#eef4fd] text-[#0a63e0] text-xs font-semibold cursor-pointer"
                          >
                            فتح المحادثة
                          </button>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* ---------- INBOX (Live Auto-Updating + Animated Incoming Highlight) ---------- */}
          {section === 'inbox' && (
            <div className="max-w-2xl mx-auto space-y-4">
              <div className="flex flex-wrap items-end justify-between gap-2 px-1">
                <div>
                  <h1 className="text-2xl font-bold text-[#0b1a45] flex items-center gap-2">
                    <span>المحادثات</span>
                    {unreadConvCount > 0 && (
                      <span className="mithaq-badge-pop inline-flex items-center justify-center min-w-[24px] h-6 px-2 rounded-full bg-[#0a63e0] text-white text-xs font-bold tabular-nums">
                        {unreadConvCount} جديد
                      </span>
                    )}
                  </h1>
                  <p className="text-xs text-[#5f6470] mt-0.5">تحديث تلقائي فوري بدون إعادة تحميل · تُحذف الرسائل بعد 60 دقيقة</p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={toggleSound}
                    className={`px-3 py-1.5 rounded-full text-xs font-medium border flex items-center gap-1.5 cursor-pointer transition-colors ${
                      soundEnabled
                        ? 'bg-[#eef4fd] border-[#cfe0fa] text-[#0a63e0]'
                        : 'bg-white border-[#e7e9ee] text-[#5f6470]'
                    }`}
                  >
                    {soundEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
                    <span>{soundEnabled ? 'الصوت مفعّل' : 'الصوت مكتوم'}</span>
                  </button>
                  <span className="text-xs text-[#5f6470] tabular-nums whitespace-nowrap">
                    {conversations.length} محادثة
                  </span>
                </div>
              </div>
              <div className="bg-white rounded-[28px] border border-[#e0e7f2] divide-y divide-[#eef2f8] overflow-hidden shadow-[0_12px_34px_-22px_rgba(11,26,69,0.22)]">
                {conversations.length === 0 ? (
                  <div className="p-14 text-center space-y-3">
                    <div className="w-14 h-14 mx-auto rounded-2xl bg-[#eef4fd] grid place-items-center text-[#0a63e0]">
                      <MessageSquare className="w-7 h-7" />
                    </div>
                    <p className="text-sm font-bold text-[#0b1a45]">لا توجد محادثات مفتوحة حالياً</p>
                    <p className="text-xs text-[#5f6470] leading-6 max-w-xs mx-auto">
                      تبدأ المحادثة الخاصة فقط بعد قبول طلب التعارف الجاد من الطرف الثاني.
                    </p>
                  </div>
                ) : (
                  conversations.map((c) => {
                    const p = formatPresence(c.otherUser?.isOnline, c.otherUser?.lastSeenAt);
                    const isUnread = Boolean(
                      c.lastMessageAt &&
                        (!lastReadAtByConv[c.id] || c.lastMessageAt > lastReadAtByConv[c.id])
                    );
                    const justArrived = arrivedConvIds.includes(c.id);
                    return (
                      <button
                        key={`${c.id}-${justArrived ? inboxAlertTick : 0}`}
                        type="button"
                        onClick={() => {
                          markConvRead(c.id, c.lastMessageAt);
                          setActiveConv(c);
                          setSection('chat');
                        }}
                        className={`group w-full min-h-[78px] px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3 text-right transition-all duration-200 cursor-pointer active:scale-[0.995] ${
                          justArrived
                            ? 'mithaq-conv-arrived bg-[#eef5ff]'
                            : isUnread
                              ? 'bg-[#f4f9ff] hover:bg-[#eaf3ff]'
                              : 'hover:bg-[#f4f8fe] active:bg-[#e8f1fd]'
                        }`}
                      >
                        <div className="flex items-center gap-3.5 min-w-0 flex-1">
                          <div className="relative shrink-0">
                            <div
                              className={`rounded-full p-[2px] transition-colors ${
                                isUnread || (p.isNowOnline && c.status === 'active')
                                  ? 'bg-gradient-to-tr from-[#0a63e0] to-[#35b6ff]'
                                  : 'bg-[#e7ecf4]'
                              }`}
                            >
                              <div className="rounded-full bg-white p-[1px]">
                                <UnifiedAvatar gender={c.otherUser?.gender || 'male'} size={46} />
                              </div>
                            </div>
                            {p.isNowOnline && c.status === 'active' && (
                              <span
                                className="absolute bottom-0 left-0 w-3.5 h-3.5 rounded-full bg-[#16a34a] border-2 border-white"
                                aria-hidden="true"
                              />
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <span
                                className={`text-[15px] truncate transition-colors ${
                                  isUnread
                                    ? 'font-extrabold text-[#0a63e0]'
                                    : 'font-bold text-[#0b1a45] group-hover:text-[#0a63e0]'
                                }`}
                              >
                                {c.otherUser?.displayName || 'محادثة خاصة'}
                              </span>
                              <span className={`text-[11px] tabular-nums shrink-0 ${isUnread ? 'text-[#0a63e0] font-bold' : 'text-[#828c9f]'}`}>
                                {c.lastMessageAt
                                  ? new Date(c.lastMessageAt).toLocaleTimeString('ar-IQ', {
                                      hour: '2-digit',
                                      minute: '2-digit',
                                    })
                                  : ''}
                              </span>
                            </div>
                            <div className="flex items-center justify-between gap-2 mt-1">
                              <span className={`text-xs truncate ${isUnread ? 'text-[#0b1a45] font-semibold' : 'text-[#5f6470]'}`}>
                                {c.lastMessagePreview || 'بدأت محادثة رسمية جديدة'}
                              </span>
                              <div className="flex items-center gap-1.5 shrink-0">
                                {isUnread && (
                                  <span
                                    className="mithaq-badge-pop w-2.5 h-2.5 rounded-full bg-[#0a63e0] shadow-[0_0_0_4px_rgba(10,99,224,0.16)]"
                                    aria-label="رسالة غير مقروءة"
                                  />
                                )}
                                <span
                                  className={`text-[10px] whitespace-nowrap ${
                                    c.status !== 'active'
                                      ? 'text-[#868e9c]'
                                      : p.isNowOnline
                                        ? 'text-[#16a34a] font-semibold'
                                        : 'text-[#868e9c]'
                                  }`}
                                >
                                  {c.status !== 'active' ? 'مغلقة' : p.isNowOnline ? 'متصل الآن' : ''}
                                </span>
                              </div>
                            </div>
                          </div>
                        </div>
                        <ChevronLeft className="w-4 h-4 text-[#a8b2c4] group-hover:text-[#0a63e0] group-hover:-translate-x-0.5 transition-all shrink-0" />
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {/* ---------- ACTIVE CHAT (Layer 2: Full-Screen WhatsApp View) ---------- */}
          {section === 'chat' && activeConv && (
            <ChatView
              conversation={activeConv}
              currentUserId={profile.id}
              useExternalMeta
              onBack={() => navTo('inbox')}
              onViewProfile={(userId) => void openUserProfile(userId)}
              onConversationClosed={() => void loadSecondaryData(true)}
            />
          )}

          {/* ---------- NOTIFICATIONS & ADMIN MESSAGES ---------- */}
          {(section === 'notifications' || section === 'admin_messages') && (
            <div className="max-w-3xl space-y-4">
              <h1 className="text-2xl font-bold">
                {section === 'admin_messages' ? 'رسائل الإدارة والتنبيهات المهمة' : 'الإشعارات'}
              </h1>
              <p className="text-xs text-[#5f6470]">
                تختفي الإشعارات الإدارية والعامة تلقائياً بعد مرور 24 ساعة من إرسالها.
              </p>

              {(section === 'admin_messages' ? adminMsgs : notifications).length === 0 ? (
                <div className="bg-white rounded-[28px] border border-[#e7e9ee] p-12 text-center text-sm text-[#5f6470]">
                  لا توجد إشعارات في الوقت الحالي.
                </div>
              ) : (
                (section === 'admin_messages' ? adminMsgs : notifications).map((n) => (
                  <div key={n.id} className="bg-white rounded-[24px] border border-[#e7e9ee] p-5 space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="text-xs font-semibold text-[#0a63e0] mb-1">
                          من: {n.senderLabel} · {new Date(n.createdAt).toLocaleTimeString('ar-IQ', { hour: '2-digit', minute: '2-digit' })}
                        </div>
                        <h3 className="font-bold text-base text-[#111318]">{n.title}</h3>
                      </div>
                      {!n.isRead && (
                        <button
                          type="button"
                          onClick={() => void markNotificationRead(n.id)}
                          className="text-xs text-[#0a63e0] font-medium cursor-pointer shrink-0"
                        >
                          تحديد كمقروء
                        </button>
                      )}
                    </div>
                    <p className="text-sm text-[#383c47] leading-7 whitespace-pre-line">{n.body}</p>

                    {n.replies && n.replies.length > 0 && (
                      <div className="space-y-2 pt-2 border-t border-[#e7e9ee]">
                        {n.replies.map((rp) => (
                          <div key={rp.id} className="p-3 rounded-xl bg-[#f6f7f9] text-xs">
                            <span className="font-bold">{rp.senderLabel}: </span>
                            {rp.text}
                          </div>
                        ))}
                      </div>
                    )}

                    {n.allowReply && (
                      <div className="flex gap-2 pt-2">
                        <input
                          type="text"
                          value={replyDrafts[n.id] || ''}
                          onChange={(e) => setReplyDrafts({ ...replyDrafts, [n.id]: e.target.value })}
                          placeholder="اكتب ردك هنا إذا كان التنبيه مهماً..."
                          className="flex-1 px-3.5 py-2.5 rounded-xl bg-[#f6f7f9] border border-[#e7e9ee] text-sm"
                        />
                        <button
                          type="button"
                          onClick={async () => {
                            const txt = (replyDrafts[n.id] || '').trim();
                            if (!txt) return;
                            await replyToNotification(n, profile.displayName, txt);
                            setReplyDrafts({ ...replyDrafts, [n.id]: '' });
                            showToast('ok', 'تم إرسال ردك بنجاح.');
                          }}
                          className="px-5 py-2.5 rounded-xl bg-[#0a63e0] text-white text-xs font-semibold cursor-pointer"
                        >
                          رد
                        </button>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          )}

          {/* ---------- PRIVACY SETTINGS ---------- */}
          {section === 'privacy' && (
            <div className="bg-white rounded-[26px] border border-[#e7e9ee] p-4 space-y-4">
              <h1 className="text-xl font-bold">إعدادات الخصوصية</h1>
              {[
                { key: 'isHidden', label: 'إخفاء ملفي من نتائج البحث', desc: 'لن يظهر ملفك في البحث العام حتى تعيد إظهاره.' },
                { key: 'acceptingRequests', label: 'استقبال طلبات الزواج الجديدة', desc: 'أوقف هذا الخيار مؤقتاً إذا كنت لا ترغب بتلقي طلبات جديدة.' },
                { key: 'hideWeight', label: 'إخفاء الوزن عن الآخرين', desc: 'يبقى محفوظاً لديك فقط ولا يظهر في البطاقة العامة.' },
                { key: 'hideSect', label: 'إخفاء المذهب عن الآخرين', desc: 'لا يظهر المذهب إلا إذا رغبت بإظهاره.' },
                ...(viewerIsShia
                  ? [{ key: 'hideLineage', label: 'إخفاء النسب عن الآخرين', desc: 'يبقى محفوظاً لحساب التوافق فقط ولا يظهر في البطاقة العامة.' }]
                  : []),
              ].map((item) => {
                const val = Boolean(profile[item.key as keyof UserProfile]);
                return (
                  <label key={item.key} className="flex items-start justify-between gap-4 py-3 border-b border-[#e7e9ee] last:border-0 cursor-pointer">
                    <div>
                      <div className="font-semibold text-sm text-[#111318]">{item.label}</div>
                      <div className="text-xs text-[#5f6470] mt-0.5">{item.desc}</div>
                    </div>
                    <input
                      type="checkbox"
                      checked={val}
                      onChange={(e) => void handleTogglePrivacy({ [item.key]: e.target.checked })}
                      className="w-5 h-5 mt-1 accent-[#0a63e0]"
                    />
                  </label>
                );
              })}
            </div>
          )}

          {/* ---------- BLOCKED USERS ---------- */}
          {section === 'blocks' && (
            <div className="bg-white rounded-[26px] border border-[#e7e9ee] p-4 space-y-3.5">
              <h1 className="text-xl font-bold">الحسابات المحظورة</h1>
              {blocks.length === 0 ? (
                <p className="text-sm text-[#5f6470]">لا توجد حسابات محظورة حالياً.</p>
              ) : (
                blocks.map((b) => (
                  <div key={b.id} className="flex items-center justify-between p-4 rounded-2xl bg-[#f6f7f9]">
                    <span className="font-medium text-sm">{b.blockedName}</span>
                    <button
                      type="button"
                      onClick={async () => {
                        await unblockUser(b.blockedId);
                        showToast('ok', 'تم إلغاء الحظر.');
                        await loadSecondaryData(true);
                      }}
                      className="px-4 py-1.5 rounded-full bg-white border border-[#e7e9ee] text-xs cursor-pointer"
                    >
                      فك الحظر
                    </button>
                  </div>
                ))
              )}
            </div>
          )}

          {/* ---------- ACCOUNT SETTINGS ---------- */}
          {section === 'account' && (
            <div className="space-y-4">
              {isCurrentAccountHandlePassword() ? (
                <form onSubmit={handleChangePassword} className="bg-white rounded-[26px] border border-[#e7e9ee] p-4 space-y-3.5">
                  <h1 className="text-xl font-bold">تغيير كلمة المرور</h1>
                  <p className="text-xs text-[#5f6470]">
                    المعرّف الخاص بك: <span dir="ltr" className="font-mono font-bold text-[#111318]">{handle}</span>
                  </p>
                  <input
                    type="password"
                    dir="ltr"
                    required
                    value={oldPw}
                    onChange={(e) => setOldPw(e.target.value)}
                    placeholder="كلمة المرور الحالية"
                    className="w-full px-4 py-3 rounded-2xl bg-[#f6f7f9] border border-[#e7e9ee] text-left"
                  />
                  <input
                    type="password"
                    dir="ltr"
                    required
                    value={newPw}
                    onChange={(e) => setNewPw(e.target.value)}
                    placeholder="كلمة المرور الجديدة (قوية)"
                    className="w-full px-4 py-3 rounded-2xl bg-[#f6f7f9] border border-[#e7e9ee] text-left"
                  />
                  <button
                    type="submit"
                    className="w-full px-7 py-3 rounded-full bg-[#0a63e0] text-white text-sm font-semibold cursor-pointer"
                  >
                    حفظ كلمة المرور
                  </button>
                </form>
              ) : (
                <div className="bg-white rounded-[26px] border border-[#e7e9ee] p-4 space-y-2.5">
                  <h1 className="text-xl font-bold">أمان الحساب</h1>
                  <p className="text-sm text-[#5f6470]">
                    المعرّف الخاص بك داخل المنصة: <span dir="ltr" className="font-mono font-bold text-[#111318]">{handle}</span>
                  </p>
                  <p className="text-xs text-[#5f6470] leading-6">
                    حسابك مؤمّن مباشرة عبر Firebase Authentication و Google، ولا يُخزَّن أو يُعرض بريدك الإلكتروني في ملفك الشخصي لأي مستخدم.
                  </p>
                </div>
              )}

              <div className="bg-white rounded-[26px] border border-[#fecaca] p-4 space-y-3">
                <h2 className="text-base font-bold text-[#991b1b]">حذف الحساب نهائياً</h2>
                <p className="text-xs text-[#5f6470] leading-6">
                  سيؤدي هذا الإجراء إلى حذف حسابك وملفك الشخصي من Firebase نهائياً ولا يمكن التراجع عنه.
                </p>
                {!confirmDelete ? (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#dc2626] text-white text-sm font-medium cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                    <span>حذف حسابي نهائياً</span>
                  </button>
                ) : (
                  <div className="flex flex-wrap items-center gap-2.5 pt-1">
                    <button
                      type="button"
                      onClick={() => void handleDeleteAccount()}
                      className="px-5 py-2.5 rounded-full bg-[#991b1b] text-white text-sm font-semibold cursor-pointer"
                    >
                      تأكيد الحذف النهائي
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(false)}
                      className="px-5 py-2.5 rounded-full bg-[#f6f7f9] text-[#111318] text-sm cursor-pointer"
                    >
                      تراجع
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </main>
      </div>

      {selectedCard && (
        <ProfileDetailModal
          card={selectedCard}
          noseShapes={settings.noseShapes}
          focusFeatures={selectedCardFocusFeatures}
          pendingFeatureRequestId={selectedCardFeatureReqId}
          onClose={() => {
            setSelectedCard(null);
            setSelectedCardFocusFeatures(false);
            setSelectedCardFeatureReqId(undefined);
          }}
          onSendMarriageRequest={async (toUserId, note) => {
            await sendMarriageRequest(toUserId, note);
            await Promise.all([loadDiscover(page), loadSecondaryData(true)]);
          }}
          onRequestFeatures={async (targetId) => {
            await requestFeatureView(targetId, profile.displayName, selectedCard.displayName);
            setSelectedCard((prev) =>
              prev && prev.id === targetId
                ? { ...prev, featureRequestStatus: 'pending' }
                : prev
            );
            await Promise.all([loadDiscover(page), loadSecondaryData(true)]);
          }}
          onRespondMarriageRequest={async (reqId, status) => {
            const res = await respondToMarriageRequest(reqId, status);
            await loadSecondaryData(true);
            if (status === 'accepted' && res.conversationId) {
              showToast('ok', 'تم القبول وفتح المحادثة الخاصة.');
              void openChatById(res.conversationId);
            } else {
              showToast('ok', 'تم الرد بالاعتذار.');
              setSelectedCard(null);
            }
          }}
          onRespondFeatureRequest={async (reqId, status) => {
            await respondToFeatureRequest(reqId, status);
            await loadSecondaryData();
            setSelectedCardFeatureReqId(undefined);
            showToast(
              'ok',
              status === 'approved'
                ? 'تمت الموافقة! أصبحت ملامحك متاحة لهذا العضو.'
                : 'تم رفض طلب معرفة الملامح.'
            );
          }}
          onOpenChat={(convId) => void openChatById(convId)}
          onBlock={async (targetId) => {
            await blockUser(targetId);
            showToast('ok', 'تم حظر المستخدم.');
            await Promise.all([loadDiscover(page), loadSecondaryData()]);
          }}
          onReport={async (targetId, reason) => {
            await createReport({ reportedUserId: targetId, reason });
          }}
        />
      )}
    </div>
  );
};
