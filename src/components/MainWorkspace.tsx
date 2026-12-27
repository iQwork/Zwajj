import React, { useCallback, useEffect, useState } from 'react';
import {
  Bell,
  CheckCircle2,
  ChevronLeft,
  Eye,
  Filter,
  HeartHandshake,
  HelpCircle,
  Inbox,
  Lock,
  LogOut,
  Menu,
  MessageSquare,
  Search,
  Settings,
  Shield,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  User,
  UserX,
} from 'lucide-react';
import {
  EDUCATION_LEVELS,
  HOBBIES,
  IRAQI_GOVERNORATES,
  MARITAL_STATUS_FEMALE,
  MARITAL_STATUS_MALE,
  RELIGIONS,
  RELIGIOSITY_SELF,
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
  subscribeMyNotifications,
  unblockUser,
  updateMyPresence,
} from '../lib/firebaseService.ts';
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

  // Discover state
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

  // Filters
  const [filters, setFilters] = useState({
    gender: 'opposite',
    governorate: '',
    maritalStatus: '',
    education: '',
    religion: '',
    religiosity: '',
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

  // Live Presence heartbeat (quota-friendly: 60s interval only while tab is visible)
  useEffect(() => {
    void updateMyPresence(true, true);
    const onVisibility = () => {
      void updateMyPresence(document.visibilityState === 'visible', true);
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
    }, 60_000);
    const uiTick = window.setInterval(() => setPresenceTick((t) => t + 1), 20_000);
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
    async (targetPage = page) => {
      setLoadingDiscover(true);
      try {
        const res = await discoverProfiles(profile, { ...filters, page: targetPage, pageSize: 12 });
        setCards(res.items);
        setTotalCards(res.total);
        setTotalPages(res.totalPages);
      } catch (err: any) {
        showToast('err', err.message || 'تعذر تحميل النتائج.');
      } finally {
        setLoadingDiscover(false);
      }
    },
    [filters, page, profile]
  );

  const loadSecondaryData = useCallback(async () => {
    try {
      const [reqs, freqs, convs, blks] = await Promise.all([
        listMyMarriageRequests(),
        listMyFeatureRequests(),
        listMyConversations(),
        listMyBlocks(),
      ]);
      setIncomingReqs(reqs.incoming);
      setOutgoingReqs(reqs.outgoing);
      setFeatureReqs(freqs);
      setConversations(convs);
      setBlocks(blks);
    } catch {
      // silent retry on tab switch
    }
  }, []);

  useEffect(() => {
    void loadDiscover(1);
    void loadSecondaryData();
  }, [loadDiscover, loadSecondaryData]);

  const unreadNotifCount = notifications.filter((n) => !n.isRead).length;
  const adminMsgs = notifications.filter((n) => n.senderType !== 'system');
  const unreadAdminCount = adminMsgs.filter((n) => !n.isRead).length;
  const pendingIncomingCount = incomingReqs.filter((r) => r.status === 'pending').length;
  const pendingFeatureCount = featureReqs.filter((r) => r.targetId === profile.id && r.status === 'pending').length;

  const openChatById = async (conversationId: string) => {
    const convs = await listMyConversations();
    setConversations(convs);
    const found = convs.find((c) => c.id === conversationId);
    if (found) {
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
    if (view === 'discover') void loadDiscover(1);
    else void loadSecondaryData();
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
    <div className="min-h-screen bg-[#f6f7f9] flex flex-col">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 h-16 px-4 md:px-6 bg-white/90 backdrop-blur-xl border-b border-[#e7e9ee] flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setSidebarOpen((v) => !v)}
            className="lg:hidden w-9 h-9 rounded-full bg-[#f6f7f9] grid place-items-center text-[#111318] cursor-pointer"
            aria-label="القائمة"
          >
            <Menu className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => navTo('discover')}
            className="flex items-center gap-2.5 cursor-pointer"
          >
            <BrandLogo logoUrl={settings.logoUrl} size={34} />
            <span className="font-bold text-base text-[#111318] whitespace-nowrap">
              {settings.platformName || 'ميثاق الرحمة'}
            </span>
          </button>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={() => navTo('inbox')}
            title="صندوق الوارد"
            className={`relative px-3 py-2 rounded-full text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer ${
              section === 'inbox' || section === 'chat' ? 'bg-[#eef4fd] text-[#0a63e0]' : 'text-[#5f6470] hover:bg-[#f6f7f9]'
            }`}
          >
            <Inbox className="w-4 h-4" />
            <span className="hidden md:inline">صندوق الوارد</span>
          </button>

          <button
            type="button"
            onClick={() => navTo('requests')}
            title="طلبات المراسلة والزواج"
            className={`relative px-3 py-2 rounded-full text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer ${
              section === 'requests' ? 'bg-[#eef4fd] text-[#0a63e0]' : 'text-[#5f6470] hover:bg-[#f6f7f9]'
            }`}
          >
            <MessageSquare className="w-4 h-4" />
            <span className="hidden md:inline">طلبات المراسلة</span>
            {pendingIncomingCount + pendingFeatureCount > 0 && (
              <span className="text-[11px] font-bold text-[#0a63e0] tabular-nums">
                ({pendingIncomingCount + pendingFeatureCount})
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => navTo('admin_messages')}
            title="رسائل الإدارة"
            className={`relative px-3 py-2 rounded-full text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer ${
              section === 'admin_messages' ? 'bg-[#eef4fd] text-[#0a63e0]' : 'text-[#5f6470] hover:bg-[#f6f7f9]'
            }`}
          >
            <Shield className="w-4 h-4" />
            <span className="hidden md:inline">رسائل الإدارة</span>
            {unreadAdminCount > 0 && (
              <span className="text-[11px] font-bold text-[#d97706] tabular-nums">({unreadAdminCount})</span>
            )}
          </button>

          <button
            type="button"
            onClick={() => navTo('notifications')}
            title="الإشعارات"
            className={`relative px-3 py-2 rounded-full text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer ${
              section === 'notifications' ? 'bg-[#eef4fd] text-[#0a63e0]' : 'text-[#5f6470] hover:bg-[#f6f7f9]'
            }`}
          >
            <Bell className="w-4 h-4" />
            <span className="hidden md:inline">الإشعارات</span>
            {unreadNotifCount > 0 && (
              <span className="text-[11px] font-bold text-[#dc2626] tabular-nums">({unreadNotifCount})</span>
            )}
          </button>
        </div>
      </header>

      {toast && (
        <div
          className={`fixed bottom-5 left-5 z-50 px-5 py-3 rounded-2xl text-sm font-medium border shadow-lg mithaq-enter ${
            toast.type === 'ok'
              ? 'bg-[#0b1a45] text-white border-[#0b1a45]'
              : 'bg-[#fef2f2] text-[#991b1b] border-[#fecaca]'
          }`}
        >
          {toast.text}
        </div>
      )}

      <div className="flex flex-1 max-w-[1440px] w-full mx-auto">
        {sidebarOpen && (
          <div
            className="fixed inset-0 bg-black/35 z-30 lg:hidden"
            onClick={() => setSidebarOpen(false)}
          />
        )}
        <aside
          className={`fixed lg:sticky top-16 right-0 z-40 h-[calc(100vh-64px)] w-68 bg-white border-l border-[#e7e9ee] p-4 flex flex-col justify-between transition-transform duration-200 lg:translate-x-0 ${
            sidebarOpen ? 'translate-x-0' : 'translate-x-full'
          }`}
        >
          <div className="space-y-4 overflow-y-auto">
            <div className="flex items-center gap-3 p-3 rounded-2xl bg-[#f6f7f9]">
              <UnifiedAvatar gender={profile.gender} size={42} />
              <div className="min-w-0">
                <div className="font-bold text-sm text-[#111318] truncate">{profile.displayName}</div>
                <div dir="ltr" className="text-[11px] text-[#5f6470] truncate text-right">{handle}</div>
              </div>
            </div>

            <nav className="space-y-1 text-sm">
              {[
                { id: 'discover', label: 'تصفح الملفات المتوافقة', icon: Search, action: () => navTo('discover') },
                { id: 'profile', label: 'الملف الشخصي', icon: User, action: () => navTo('profile') },
                { id: 'edit', label: 'تعديل المعلومات', icon: SlidersHorizontal, action: onEditFullProfile },
                { id: 'requests', label: 'طلبات الزواج', icon: HeartHandshake, action: () => navTo('requests') },
                { id: 'prefs', label: 'تفضيلات البحث', icon: Filter, action: () => { navTo('discover'); setShowFilters(true); } },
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
            className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium text-[#b91c1c] hover:bg-[#fef2f2] transition-colors cursor-pointer mt-4"
          >
            <LogOut className="w-4 h-4" />
            <span>تسجيل الخروج</span>
          </button>
        </aside>

        <main className="flex-1 min-w-0 p-4 md:p-6 lg:p-8">
          {/* ---------- DISCOVER ---------- */}
          {section === 'discover' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <h1 className="text-2xl md:text-3xl font-bold text-[#111318]">
                    التوافقات المقترحة لك
                  </h1>
                  <p className="text-sm text-[#5f6470] mt-1">
                    مرتبة وفق خوارزمية التوافق المتبادل متعدد المستويات · {totalCards} نتيجة متاحة
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowFilters((v) => !v)}
                  className="px-5 py-2.5 rounded-full bg-white border border-[#e7e9ee] text-sm font-semibold text-[#111318] flex items-center gap-2 hover:border-[#0a63e0] transition-colors cursor-pointer"
                >
                  <Filter className="w-4 h-4 text-[#0a63e0]" />
                  <span>{showFilters ? 'إخفاء الفلاتر' : 'بحث وفلترة متقدمة'}</span>
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex p-1 bg-white border border-[#e7e9ee] rounded-full text-xs">
                  {[
                    { id: 'opposite', label: 'الأنسب لي' },
                    { id: 'female', label: 'نساء فقط' },
                    { id: 'male', label: 'رجال فقط' },
                    { id: 'all', label: 'جميع النتائج المتاحة' },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        setFilters((f) => ({ ...f, gender: opt.id }));
                        setPage(1);
                      }}
                      className={`px-4 py-2 rounded-full font-medium whitespace-nowrap transition-colors cursor-pointer ${
                        filters.gender === opt.id ? 'bg-[#0a63e0] text-white' : 'text-[#5f6470]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {showFilters && (
                <div className="bg-white rounded-[28px] border border-[#e7e9ee] p-5 md:p-6 grid sm:grid-cols-2 lg:grid-cols-4 gap-4 mithaq-enter">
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
                  <label className="space-y-1">
                    <span className="text-xs font-medium text-[#5f6470]">الحالة الاجتماعية</span>
                    <select
                      value={filters.maritalStatus}
                      onChange={(e) => setFilters({ ...filters, maritalStatus: e.target.value })}
                      className="w-full px-3 py-2.5 rounded-xl bg-[#f6f7f9] border border-[#e7e9ee] text-sm"
                    >
                      <option value="">الكل</option>
                      {[...MARITAL_STATUS_FEMALE, ...MARITAL_STATUS_MALE].map((m) => (
                        <option key={m} value={m}>{m}</option>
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

                  <div className="sm:col-span-2 lg:col-span-4 flex flex-wrap justify-between items-center gap-3 pt-2 border-t border-[#e7e9ee]">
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
                        onClick={() =>
                          setFilters({
                            gender: 'opposite',
                            governorate: '',
                            maritalStatus: '',
                            education: '',
                            religion: '',
                            religiosity: '',
                            hobby: '',
                            ageMin: '18',
                            ageMax: '60',
                            minMatch: '0',
                            sort: 'compatibility',
                          })
                        }
                        className="px-4 py-2 rounded-full bg-[#f6f7f9] text-xs font-medium cursor-pointer"
                      >
                        إعادة ضبط
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setPage(1);
                          void loadDiscover(1);
                        }}
                        className="px-6 py-2 rounded-full bg-[#0a63e0] text-white text-xs font-semibold cursor-pointer"
                      >
                        تطبيق البحث
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {loadingDiscover ? (
                <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-5">
                  {[1, 2, 3].map((i) => (
                    <div key={i} className="h-64 rounded-[28px] bg-white border border-[#e7e9ee] animate-pulse p-6" />
                  ))}
                </div>
              ) : cards.length === 0 ? (
                <div className="bg-white rounded-[32px] border border-[#e7e9ee] py-20 px-6 text-center mithaq-enter">
                  <div className="w-16 h-16 rounded-full bg-[#eef4fd] text-[#0a63e0] mx-auto grid place-items-center mb-5 mithaq-float">
                    <Search className="w-7 h-7" />
                  </div>
                  <h3 className="text-2xl font-bold text-[#111318] mb-2">ماكو نتائج متوفرة حالياً</h3>
                  <p className="text-sm text-[#5f6470] max-w-md mx-auto leading-7">
                    جرّب توسع خيارات البحث حتى تظهر إلك نتائج أكثر. وتذكر أن المنصة تعرض فقط الحسابات الحقيقية التي أتمّت ميثاق الجدية.
                  </p>
                </div>
              ) : (
                <>
                  <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-5">
                    {cards.map((card, i) => (
                      <article
                        key={card.id}
                        style={{ animationDelay: `${Math.min(i * 40, 280)}ms` }}
                        onClick={() => setSelectedCard(card)}
                        className="mithaq-enter group bg-white rounded-[28px] border border-[#e7e9ee] p-6 flex flex-col gap-4 hover:border-[#0a63e0]/45 transition-all cursor-pointer"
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
                          <div className="text-left shrink-0">
                            <div className="text-2xl font-bold text-[#0a63e0] tabular-nums leading-none">
                              {card.compatibility.overall}%
                            </div>
                            <div className="text-[10px] text-[#5f6470] mt-1">التوافق العام</div>
                          </div>
                        </div>

                        <div className="text-xs text-[#5f6470] leading-6">
                          {card.maritalStatus} · {card.education} · {card.occupation}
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
                          <span>عرض التفاصيل والتوافق</span>
                          <span>←</span>
                        </div>
                      </article>
                    ))}
                  </div>

                  {totalPages > 1 && (
                    <div className="flex justify-center gap-2 pt-4">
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

                  <p className="text-[11px] text-[#5f6470] text-center pt-2">
                    نسبة التوافق هي نتيجة حسابية مبنية على البيانات المدخلة والتفضيلات المتبادلة، وليست ضماناً للتوافق الحقيقي.
                  </p>
                </>
              )}
            </div>
          )}

          {/* ---------- PROFILE ---------- */}
          {section === 'profile' && (
            <div className="max-w-2xl space-y-6">
              <div className="bg-white rounded-[32px] border border-[#e7e9ee] p-7 space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-4">
                    <UnifiedAvatar gender={profile.gender} size={68} />
                    <div>
                      <h2 className="text-2xl font-bold">{profile.displayName}</h2>
                      <p className="text-sm text-[#5f6470]">
                        {profile.age} سنة · {profile.governorate} · {profile.maritalStatus}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={onEditFullProfile}
                    className="px-5 py-2.5 rounded-full bg-[#0a63e0] text-white text-sm font-semibold cursor-pointer"
                  >
                    تعديل المعلومات
                  </button>
                </div>
                <div className="grid sm:grid-cols-2 gap-3 text-sm pt-4 border-t border-[#e7e9ee]">
                  <div><span className="text-[#5f6470]">التحصيل الدراسي:</span> <strong>{profile.education}</strong></div>
                  <div><span className="text-[#5f6470]">العمل:</span> <strong>{profile.occupation}</strong></div>
                  <div><span className="text-[#5f6470]">الطول:</span> <strong className="tabular-nums">{profile.heightCm} سم</strong></div>
                  <div><span className="text-[#5f6470]">الالتزام الديني:</span> <strong>{profile.religiosity}</strong></div>
                  <div><span className="text-[#5f6470]">الديانة:</span> <strong>{profile.religion}</strong></div>
                  <div><span className="text-[#5f6470]">حالة استقبال الطلبات:</span> <strong>{profile.acceptingRequests ? 'مفتوحة' : 'متوقفة مؤقتاً'}</strong></div>
                </div>
                {profile.hobbies.length > 0 && (
                  <div className="pt-4 border-t border-[#e7e9ee]">
                    <div className="text-xs text-[#5f6470] mb-1">الهوايات والاهتمامات</div>
                    <p className="text-sm">{profile.hobbies.join(' · ')}</p>
                  </div>
                )}
              </div>
            </div>
          )}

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
                                await loadSecondaryData();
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
                                await loadSecondaryData();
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
                              await loadSecondaryData();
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
                              await loadSecondaryData();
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

          {/* ---------- INBOX (Layer 1: Strictly Clean Conversations List Only) ---------- */}
          {section === 'inbox' && (
            <div className="max-w-2xl mx-auto space-y-4">
              <div className="flex items-center justify-between">
                <h1 className="text-2xl font-bold">المحادثات</h1>
                <span className="text-xs text-[#5f6470] tabular-nums">{conversations.length} محادثة</span>
              </div>
              <div className="bg-white rounded-[28px] border border-[#e7e9ee] divide-y divide-[#eef1f5] overflow-hidden">
                {conversations.length === 0 ? (
                  <div className="p-12 text-center space-y-2">
                    <p className="text-sm font-semibold text-[#111318]">لا توجد محادثات مفتوحة حالياً</p>
                    <p className="text-xs text-[#5f6470] leading-6">
                      تبدأ المحادثة الخاصة فقط بعد قبول طلب التعارف الجاد من الطرف الثاني.
                    </p>
                  </div>
                ) : (
                  conversations.map((c) => {
                    const p = formatPresence(c.otherUser?.isOnline, c.otherUser?.lastSeenAt);
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => {
                          setActiveConv(c);
                          setSection('chat');
                        }}
                        className="w-full px-4 py-3.5 flex items-center justify-between gap-3 hover:bg-[#f6f7f9] active:bg-[#eef4fd]/60 text-right transition-colors cursor-pointer"
                      >
                        <div className="flex items-center gap-3 min-w-0 flex-1">
                          <div className="relative shrink-0">
                            <UnifiedAvatar gender={c.otherUser?.gender || 'male'} size={50} />
                            {p.isNowOnline && (
                              <span
                                className="absolute bottom-0 left-0 w-3.5 h-3.5 rounded-full bg-[#16a34a] border-2 border-white"
                                aria-hidden="true"
                              />
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-bold text-[15px] text-[#111318] truncate">
                                {c.otherUser?.displayName || 'محادثة خاصة'}
                              </span>
                              <span className="text-[11px] text-[#868e9c] tabular-nums shrink-0">
                                {c.lastMessageAt
                                  ? new Date(c.lastMessageAt).toLocaleTimeString('ar-IQ', {
                                      hour: '2-digit',
                                      minute: '2-digit',
                                    })
                                  : ''}
                              </span>
                            </div>
                            <div className="flex items-center justify-between gap-2 mt-0.5">
                              <span className="text-xs text-[#5f6470] truncate">
                                {c.lastMessagePreview || 'بدأت محادثة رسمية جديدة'}
                              </span>
                              <span
                                className={`text-[10px] shrink-0 ${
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
                        <ChevronLeft className="w-4 h-4 text-[#adb4c2] shrink-0" />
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
              onBack={() => navTo('inbox')}
              onViewProfile={(userId) => void openUserProfile(userId)}
              onConversationClosed={() => void loadSecondaryData()}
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
            <div className="max-w-2xl bg-white rounded-[32px] border border-[#e7e9ee] p-7 space-y-5">
              <h1 className="text-2xl font-bold">إعدادات الخصوصية</h1>
              {[
                { key: 'isHidden', label: 'إخفاء ملفي من نتائج البحث', desc: 'لن يظهر ملفك في البحث العام حتى تعيد إظهاره.' },
                { key: 'acceptingRequests', label: 'استقبال طلبات الزواج الجديدة', desc: 'أوقف هذا الخيار مؤقتاً إذا كنت لا ترغب بتلقي طلبات جديدة.' },
                { key: 'hideWeight', label: 'إخفاء الوزن عن الآخرين', desc: 'يبقى محفوظاً لديك فقط ولا يظهر في البطاقة العامة.' },
                { key: 'hideSect', label: 'إخفاء المذهب عن الآخرين', desc: 'لا يظهر المذهب إلا إذا رغبت بإظهاره.' },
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
            <div className="max-w-2xl bg-white rounded-[32px] border border-[#e7e9ee] p-7 space-y-4">
              <h1 className="text-2xl font-bold">الحسابات المحظورة</h1>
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
                        await loadSecondaryData();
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
            <div className="max-w-2xl space-y-6">
              {isCurrentAccountHandlePassword() ? (
                <form onSubmit={handleChangePassword} className="bg-white rounded-[32px] border border-[#e7e9ee] p-7 space-y-4">
                  <h1 className="text-2xl font-bold">تغيير كلمة المرور</h1>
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
                    className="px-7 py-3 rounded-full bg-[#0a63e0] text-white text-sm font-semibold cursor-pointer"
                  >
                    حفظ كلمة المرور
                  </button>
                </form>
              ) : (
                <div className="bg-white rounded-[32px] border border-[#e7e9ee] p-7 space-y-2.5">
                  <h1 className="text-2xl font-bold">أمان الحساب</h1>
                  <p className="text-sm text-[#5f6470]">
                    المعرّف الخاص بك داخل المنصة: <span dir="ltr" className="font-mono font-bold text-[#111318]">{handle}</span>
                  </p>
                  <p className="text-xs text-[#5f6470] leading-6">
                    حسابك مؤمّن مباشرة عبر Firebase Authentication و Google، ولا يُخزَّن أو يُعرض بريدك الإلكتروني في ملفك الشخصي لأي مستخدم.
                  </p>
                </div>
              )}

              <div className="bg-white rounded-[32px] border border-[#fecaca] p-7 space-y-3">
                <h2 className="text-lg font-bold text-[#991b1b]">حذف الحساب نهائياً</h2>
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
            await Promise.all([loadDiscover(page), loadSecondaryData()]);
          }}
          onRequestFeatures={async (targetId) => {
            await requestFeatureView(targetId, profile.displayName, selectedCard.displayName);
            await Promise.all([loadDiscover(page), loadSecondaryData()]);
          }}
          onRespondMarriageRequest={async (reqId, status) => {
            const res = await respondToMarriageRequest(reqId, status);
            await loadSecondaryData();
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
