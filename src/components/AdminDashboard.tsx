import React, { useCallback, useEffect, useState } from 'react';
import {
  BarChart3,
  Bell,
  Eye,
  Flag,
  LogOut,
  Plus,
  Settings,
  ShieldCheck,
  Sliders,
  Users,
} from 'lucide-react';
import { DEFAULT_PLATFORM_SETTINGS, IRAQI_GOVERNORATES } from '../../shared/constants.ts';
import { checkProfanity } from '../../shared/profanity.ts';
import { signOutFirebase } from '../firebase.ts';
import {
  ADMIN_PRIMARY_EMAIL,
  adminLogChatView,
  adminModerateUser,
  adminResolveReport,
  adminSaveSettings,
  adminSendBroadcast,
  checkCurrentGoogleAdmin,
  loadAdminBundle,
  loginAdminWithGoogle,
  runFirebaseSecurityChecks,
} from '../lib/firebaseService.ts';
import type {
  AdminStats,
  AdminUserSummary,
  AuditLog,
  Conversation,
  NotificationItem,
  PlatformSettings,
  ReportRecord,
} from '../../shared/types.ts';
import { BrandLogo, FeatureIllustration } from './Avatars.tsx';
import { ChatView } from './ChatView.tsx';

type AdminTab =
  | 'stats'
  | 'users'
  | 'reports'
  | 'chats'
  | 'matching'
  | 'notifications'
  | 'policies'
  | 'security';

interface Props {
  onExit: () => void;
  onSettingsChanged: (next: PlatformSettings) => void;
}

export const AdminDashboard: React.FC<Props> = ({ onExit, onSettingsChanged }) => {
  const [authState, setAuthState] = useState<'checking' | 'login' | 'ready'>('checking');
  const [adminEmail, setAdminEmail] = useState('');
  const [authError, setAuthError] = useState('');
  const [authBusy, setAuthBusy] = useState(false);

  const [tab, setTab] = useState<AdminTab>('stats');
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [users, setUsers] = useState<AdminUserSummary[]>([]);
  const [reports, setReports] = useState<ReportRecord[]>([]);
  const [convs, setConvs] = useState<Array<Conversation & { participantAName?: string; participantBName?: string; activeMessageCount?: number }>>([]);
  const [watchingConv, setWatchingConv] = useState<Conversation | null>(null);
  const [adminNotifs, setAdminNotifs] = useState<Array<NotificationItem & { userName?: string }>>([]);
  const [settings, setSettings] = useState<PlatformSettings>(DEFAULT_PLATFORM_SETTINGS);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);

  const [userSearch, setUserSearch] = useState({ q: '', gender: '', governorate: '', status: '' });

  const [broadcast, setBroadcast] = useState({
    senderType: 'platform_admin' as 'platform_admin' | 'secondary_notice',
    senderLabel: 'إدارة المنصة',
    targetGroup: 'all',
    targetUserId: '',
    title: '',
    body: '',
    allowReply: true,
  });

  const [newBannedWord, setNewBannedWord] = useState('');
  const [profTestText, setProfTestText] = useState('');
  const [profTestResult, setProfTestResult] = useState<{ isFlagged: boolean; matchedTerm?: string } | null>(null);
  const [newNose, setNewNose] = useState({ label: '', svgPath: 'M50 18 L50 60 C48 66 43 69 38 67 M50 60 C52 66 57 69 62 67' });
  const [newGov, setNewGov] = useState('');
  const [newEdu, setNewEdu] = useState('');

  const [secTests, setSecTests] = useState<{
    passedCount: number;
    totalCount: number;
    elapsedMs: number;
    tests: Array<{ name: string; passed: boolean; detail: string }>;
  } | null>(null);

  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const flash = (type: 'ok' | 'err', text: string) => {
    setNotice({ type, text });
    setTimeout(() => setNotice(null), 3500);
  };

  useEffect(() => {
    const check = async () => {
      const res = await checkCurrentGoogleAdmin();
      if (res.isAdmin) {
        setAdminEmail(res.email);
        setAuthState('ready');
      } else {
        setAuthState('login');
      }
    };
    void check();
  }, []);

  const loadAll = useCallback(async () => {
    try {
      const bundle = await loadAdminBundle(userSearch);
      setStats(bundle.stats);
      setUsers(bundle.users);
      setReports(bundle.reports);
      setConvs(bundle.conversations);
      setAdminNotifs(bundle.notifications);
      setSettings(bundle.settings);
      setAuditLogs(bundle.auditLogs);
    } catch (err: any) {
      flash('err', err.message || 'تعذر تحميل بيانات الإدارة من Firestore.');
    }
  }, [userSearch]);

  useEffect(() => {
    if (authState === 'ready') {
      void loadAll();
    }
  }, [authState, loadAll]);

  const handleGoogleLogin = async () => {
    setAuthError('');
    setAuthBusy(true);
    try {
      const res = await loginAdminWithGoogle();
      setAdminEmail(res.email);
      setAuthState('ready');
    } catch (err: any) {
      setAuthError(err.message || 'فشل التحقق عبر Google.');
    } finally {
      setAuthBusy(false);
    }
  };

  const saveSettings = async (next: PlatformSettings) => {
    try {
      const saved = await adminSaveSettings(next);
      setSettings(saved);
      onSettingsChanged(saved);
      flash('ok', 'تم حفظ الإعدادات مباشرة في Firebase Firestore.');
      await loadAll();
    } catch (err: any) {
      flash('err', err.message);
    }
  };

  const moderateUser = async (
    id: string,
    patch: { status?: 'active' | 'restricted' | 'suspended' | 'banned'; isHidden?: boolean; acceptingRequests?: boolean }
  ) => {
    try {
      await adminModerateUser(id, patch);
      flash('ok', 'تم تنفيذ الإجراء الإداري وتوثيقه في سجل التدقيق.');
      await loadAll();
    } catch (err: any) {
      flash('err', err.message);
    }
  };

  const sendBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const count = await adminSendBroadcast(broadcast);
      flash('ok', `تم إرسال الإشعار إلى ${count} مستخدم (ينتهي تلقائياً بعد 24 ساعة).`);
      setBroadcast({ ...broadcast, title: '', body: '' });
      await loadAll();
    } catch (err: any) {
      flash('err', err.message);
    }
  };

  const runTests = async () => {
    const res = await runFirebaseSecurityChecks(settings);
    setSecTests(res);
    flash('ok', `اجتاز النظام ${res.passedCount} من أصل ${res.totalCount} اختبار أمان.`);
  };

  // ---------- Google-Only Admin Auth Gate (Zero Env Vars!) ----------
  if (authState !== 'ready') {
    return (
      <div className="min-h-screen bg-[#050b1f] text-white flex items-center justify-center p-5">
        <div className="max-w-md w-full rounded-[32px] bg-[#0b1a45] border border-white/15 p-8 space-y-6 text-center">
          <div className="space-y-2">
            <div className="flex justify-center mb-3">
              <BrandLogo logoUrl={settings.logoUrl} size={52} light />
            </div>
            <h1 className="text-2xl font-bold">لوحة الإدارة المستقلة</h1>
            <p className="text-xs text-[#c4cdea] leading-6">
              محمية مباشرة عبر Firebase Authentication و Google فقط — دون أي كلمات مرور ثابتة أو متغيرات بيئة.
            </p>
            <p className="text-[11px] text-[#f4d58a]">
              الحساب المخوّل الأساسي: <span dir="ltr" className="font-mono">{ADMIN_PRIMARY_EMAIL}</span>
            </p>
          </div>

          {authError && (
            <div className="p-3 rounded-2xl bg-red-500/20 border border-red-400/40 text-red-100 text-xs">
              {authError}
            </div>
          )}

          {authState === 'login' && (
            <button
              type="button"
              disabled={authBusy}
              onClick={() => void handleGoogleLogin()}
              className="w-full py-3.5 rounded-full bg-[#f4d58a] text-[#0b1a45] font-bold hover:bg-[#f0cc75] transition-colors cursor-pointer disabled:opacity-50"
            >
              {authBusy ? 'جاري التحقق عبر Google...' : 'الدخول بحساب Google للمشرف'}
            </button>
          )}

          {authState === 'checking' && (
            <p className="text-xs text-[#c4cdea]">جاري التحقق من جلسة Firebase...</p>
          )}

          <button
            type="button"
            onClick={onExit}
            className="text-xs text-[#c4cdea] hover:text-white cursor-pointer"
          >
            العودة إلى المنصة الرئيسية
          </button>
        </div>
      </div>
    );
  }

  const tabs: Array<{ id: AdminTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'stats', label: 'التقارير والإحصائيات', icon: BarChart3 },
    { id: 'users', label: 'إدارة المستخدمين', icon: Users },
    { id: 'reports', label: 'البلاغات', icon: Flag },
    { id: 'chats', label: 'مراقبة المحادثات', icon: Eye },
    { id: 'matching', label: 'المطابقة والملامح والكلمات', icon: Sliders },
    { id: 'notifications', label: 'الإشعارات (24 ساعة)', icon: Bell },
    { id: 'policies', label: 'الهوية والسياسات', icon: Settings },
    { id: 'security', label: 'الأمان والاختبارات', icon: ShieldCheck },
  ];

  return (
    <div className="min-h-screen bg-[#f6f7f9] flex flex-col">
      <header className="sticky top-0 z-30 h-16 px-5 bg-[#0b1a45] text-white flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <BrandLogo logoUrl={settings.logoUrl} size={34} light />
          <div>
            <div className="font-bold text-sm leading-tight">مركز إدارة ميثاق الرحمة</div>
            <div className="text-[11px] text-[#f4d58a]">{adminEmail || 'Firebase Admin'}</div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onExit}
            className="px-4 py-1.5 rounded-full bg-white/10 text-xs font-medium hover:bg-white/20 cursor-pointer"
          >
            عرض المنصة
          </button>
          <button
            type="button"
            onClick={async () => {
              await signOutFirebase();
              onExit();
            }}
            className="px-3.5 py-1.5 rounded-full bg-red-500/20 text-red-100 text-xs flex items-center gap-1 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>خروج</span>
          </button>
        </div>
      </header>

      {notice && (
        <div
          className={`fixed bottom-5 left-5 z-50 px-5 py-3 rounded-2xl text-sm font-medium shadow-lg ${
            notice.type === 'ok' ? 'bg-[#0b1a45] text-white' : 'bg-[#dc2626] text-white'
          }`}
        >
          {notice.text}
        </div>
      )}

      <div className="bg-white border-b border-[#e7e9ee] px-4 py-2.5 flex gap-1.5 overflow-x-auto">
        {tabs.map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setTab(t.id);
                setWatchingConv(null);
              }}
              className={`px-4 py-2 rounded-full text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer ${
                tab === t.id ? 'bg-[#0a63e0] text-white' : 'text-[#5f6470] hover:bg-[#f6f7f9]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      <main className="flex-1 p-4 md:p-7 max-w-[1440px] w-full mx-auto space-y-6">
        {tab === 'stats' && stats && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {[
                { label: 'إجمالي الحسابات', val: stats.totalUsers },
                { label: 'الرجال / النساء', val: `${stats.menCount} / ${stats.womenCount}` },
                { label: 'الحسابات النشطة', val: stats.activeUsers },
                { label: 'الحسابات الجديدة (7 أيام)', val: stats.newUsersLast7Days },
                { label: 'طلبات الزواج', val: stats.totalMarriageRequests },
                { label: 'المقبولة / المرفوضة', val: `${stats.acceptedRequests} / ${stats.rejectedRequests}` },
                { label: 'المحادثات النشطة', val: stats.activeConversations },
                { label: 'البلاغات المفتوحة / الحظر', val: `${stats.openReports} / ${stats.totalBlocks}` },
              ].map((kpi) => (
                <div key={kpi.label} className="bg-white rounded-2xl border border-[#e7e9ee] p-5">
                  <div className="text-xs text-[#5f6470]">{kpi.label}</div>
                  <div className="text-2xl font-bold text-[#111318] tabular-nums mt-1.5">{kpi.val}</div>
                </div>
              ))}
            </div>

            <div className="grid md:grid-cols-3 gap-4">
              <div className="bg-white rounded-2xl border border-[#e7e9ee] p-5 space-y-3">
                <h3 className="font-bold text-sm">إحصائيات المحافظات</h3>
                {Object.keys(stats.byGovernorate).length === 0 ? (
                  <p className="text-xs text-[#5f6470]">لا توجد حسابات مسجلة بعد.</p>
                ) : (
                  Object.entries(stats.byGovernorate)
                    .sort((a, b) => b[1] - a[1])
                    .map(([gov, count]) => (
                      <div key={gov} className="space-y-1 text-xs">
                        <div className="flex justify-between">
                          <span>{gov}</span>
                          <strong className="tabular-nums">{count}</strong>
                        </div>
                        <div className="h-1.5 bg-[#f6f7f9] rounded-full overflow-hidden">
                          <div className="h-full bg-[#0a63e0]" style={{ width: `${(count / Math.max(1, stats.totalUsers)) * 100}%` }} />
                        </div>
                      </div>
                    ))
                )}
              </div>

              <div className="bg-white rounded-2xl border border-[#e7e9ee] p-5 space-y-3">
                <h3 className="font-bold text-sm">إحصائيات الأعمار</h3>
                {Object.entries(stats.byAgeGroup).map(([grp, count]) => (
                  <div key={grp} className="flex justify-between text-xs py-1.5 border-b border-[#f6f7f9]">
                    <span>{grp} سنة</span>
                    <strong className="tabular-nums">{count}</strong>
                  </div>
                ))}
                <div className="text-xs text-[#0a63e0] pt-2">
                  حالات توافق عالية (≥75%): <strong className="tabular-nums">{stats.highMatchesEstimate}</strong>
                </div>
              </div>

              <div className="bg-white rounded-2xl border border-[#e7e9ee] p-5 space-y-3">
                <h3 className="font-bold text-sm">إحصائيات التحصيل الدراسي</h3>
                {Object.keys(stats.byEducation).length === 0 ? (
                  <p className="text-xs text-[#5f6470]">لا توجد بيانات بعد.</p>
                ) : (
                  Object.entries(stats.byEducation).map(([edu, count]) => (
                    <div key={edu} className="flex justify-between text-xs py-1.5 border-b border-[#f6f7f9]">
                      <span>{edu}</span>
                      <strong className="tabular-nums">{count}</strong>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        {tab === 'users' && (
          <div className="space-y-4">
            <div className="bg-white rounded-2xl border border-[#e7e9ee] p-4 grid sm:grid-cols-2 lg:grid-cols-5 gap-3">
              <input
                type="text"
                placeholder="بحث بالاسم أو المعرّف أو ID..."
                value={userSearch.q}
                onChange={(e) => setUserSearch({ ...userSearch, q: e.target.value })}
                className="px-3.5 py-2.5 rounded-xl bg-[#f6f7f9] border border-[#e7e9ee] text-sm lg:col-span-2"
              />
              <select
                value={userSearch.gender}
                onChange={(e) => setUserSearch({ ...userSearch, gender: e.target.value })}
                className="px-3 py-2.5 rounded-xl bg-[#f6f7f9] border border-[#e7e9ee] text-sm"
              >
                <option value="">كل الأجناس</option>
                <option value="male">رجال</option>
                <option value="female">نساء</option>
              </select>
              <select
                value={userSearch.governorate}
                onChange={(e) => setUserSearch({ ...userSearch, governorate: e.target.value })}
                className="px-3 py-2.5 rounded-xl bg-[#f6f7f9] border border-[#e7e9ee] text-sm"
              >
                <option value="">كل المحافظات</option>
                {IRAQI_GOVERNORATES.map((g) => (
                  <option key={g} value={g}>{g}</option>
                ))}
              </select>
              <select
                value={userSearch.status}
                onChange={(e) => setUserSearch({ ...userSearch, status: e.target.value })}
                className="px-3 py-2.5 rounded-xl bg-[#f6f7f9] border border-[#e7e9ee] text-sm"
              >
                <option value="">كل الحالات</option>
                <option value="active">نشط</option>
                <option value="restricted">مقيد</option>
                <option value="suspended">معلق</option>
                <option value="banned">محظور</option>
              </select>
            </div>

            <div className="bg-white rounded-2xl border border-[#e7e9ee] overflow-x-auto">
              <table className="w-full text-sm text-right">
                <thead className="bg-[#f6f7f9] text-xs text-[#5f6470] border-b border-[#e7e9ee]">
                  <tr>
                    <th className="p-3.5">الاسم / المعرّف</th>
                    <th className="p-3.5">التفاصيل</th>
                    <th className="p-3.5">حالة كلمة المرور</th>
                    <th className="p-3.5">الحالة</th>
                    <th className="p-3.5">إجراءات إدارية</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#e7e9ee]">
                  {users.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="p-10 text-center text-[#5f6470]">
                        لا توجد حسابات حقيقية مسجلة مطابقة لخيارات البحث حالياً.
                      </td>
                    </tr>
                  ) : (
                    users.map((u) => (
                      <tr key={u.id} className="hover:bg-[#f6f7f9]/60">
                        <td className="p-3.5">
                          <div className="font-bold text-[#111318]">{u.displayName}</div>
                          <div dir="ltr" className="text-xs font-mono text-[#0a63e0] text-right">{u.handle}</div>
                          <div className="text-[10px] text-[#5f6470] tabular-nums">
                            {new Date(u.createdAt).toLocaleDateString('ar-IQ')}
                          </div>
                        </td>
                        <td className="p-3.5 text-xs text-[#5f6470]">
                          {u.gender === 'male' ? 'رجل' : 'امرأة'} · {u.age} سنة · {u.governorate}
                          <br />
                          {u.maritalStatus} · {u.education}
                        </td>
                        <td className="p-3.5 text-[11px] text-[#5f6470]">{u.passwordStatus}</td>
                        <td className="p-3.5 text-xs">
                          <span className="font-semibold">
                            {u.status === 'active' ? 'نشط' : u.status === 'restricted' ? 'مقيد' : u.status === 'suspended' ? 'معلق' : 'محظور'}
                          </span>
                          {u.isHidden && <div className="text-[11px] text-[#5f6470]">مخفي من البحث</div>}
                        </td>
                        <td className="p-3.5">
                          <div className="flex flex-wrap gap-1.5 text-[11px]">
                            <button
                              type="button"
                              onClick={() => void moderateUser(u.id, { isHidden: !u.isHidden })}
                              className="px-2.5 py-1 rounded-full bg-[#f6f7f9] border border-[#e7e9ee] cursor-pointer"
                            >
                              {u.isHidden ? 'إظهار' : 'إخفاء'}
                            </button>
                            <button
                              type="button"
                              onClick={() => void moderateUser(u.id, { acceptingRequests: !u.acceptingRequests })}
                              className="px-2.5 py-1 rounded-full bg-[#f6f7f9] border border-[#e7e9ee] cursor-pointer"
                            >
                              {u.acceptingRequests ? 'إيقاف الطلبات' : 'فتح الطلبات'}
                            </button>
                            {u.status !== 'suspended' && (
                              <button
                                type="button"
                                onClick={() => void moderateUser(u.id, { status: 'suspended' })}
                                className="px-2.5 py-1 rounded-full bg-[#fffbeb] text-[#92400e] cursor-pointer"
                              >
                                تعليق
                              </button>
                            )}
                            {u.status !== 'banned' ? (
                              <button
                                type="button"
                                onClick={() => void moderateUser(u.id, { status: 'banned' })}
                                className="px-2.5 py-1 rounded-full bg-[#fef2f2] text-[#b91c1c] cursor-pointer"
                              >
                                حظر
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => void moderateUser(u.id, { status: 'active' })}
                                className="px-2.5 py-1 rounded-full bg-[#f0fdf4] text-[#15803d] cursor-pointer"
                              >
                                إعادة تفعيل
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === 'reports' && (
          <div className="bg-white rounded-2xl border border-[#e7e9ee] divide-y divide-[#e7e9ee]">
            {reports.length === 0 ? (
              <div className="p-12 text-center text-sm text-[#5f6470]">لا توجد بلاغات مسجلة حالياً.</div>
            ) : (
              reports.map((r) => (
                <div key={r.id} className="p-5 flex flex-wrap justify-between gap-4">
                  <div className="space-y-1.5 max-w-2xl">
                    <div className="text-xs text-[#5f6470]">
                      المُبلّغ: <strong className="text-[#111318]">{r.reporterName}</strong> · ضد: <strong className="text-[#b91c1c]">{r.reportedName}</strong> · الحالة: <strong>{r.status}</strong>
                    </div>
                    <p className="text-sm font-medium text-[#111318]">{r.reason}</p>
                    {r.messageSnippet && (
                      <p className="text-xs bg-[#f6f7f9] p-2.5 rounded-xl text-[#5f6470]">الرسالة المبلّغ عنها: “{r.messageSnippet}”</p>
                    )}
                  </div>
                  <div className="flex items-start gap-2 text-xs">
                    <button
                      type="button"
                      onClick={async () => {
                        await adminResolveReport(r.id, 'resolved');
                        flash('ok', 'تم إغلاق البلاغ.');
                        await loadAll();
                      }}
                      className="px-3.5 py-1.5 rounded-full bg-[#0a63e0] text-white cursor-pointer"
                    >
                      تمت المعالجة
                    </button>
                    <button
                      type="button"
                      onClick={() => void moderateUser(r.reportedUserId, { status: 'suspended' })}
                      className="px-3.5 py-1.5 rounded-full bg-[#fef2f2] text-[#b91c1c] cursor-pointer"
                    >
                      تعليق المبلّغ عنه
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {tab === 'chats' && (
          watchingConv ? (
            <ChatView
              conversation={watchingConv}
              currentUserId="admin_readonly"
              isAdminReadOnly
              onBack={() => setWatchingConv(null)}
            />
          ) : (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl bg-[#0b1a45] text-white text-xs leading-6">
                وضع الإشراف الأمني السري (للقراءة فقط): يمكنك الاطلاع على المحادثات النشطة مباشرة من Firestore دون الكتابة أو إظهار وجودك لأطراف المحادثة. يُوثق كل دخول في سجل التدقيق.
              </div>
              <div className="bg-white rounded-2xl border border-[#e7e9ee] divide-y divide-[#e7e9ee]">
                {convs.length === 0 ? (
                  <div className="p-12 text-center text-sm text-[#5f6470]">لا توجد محادثات حالياً.</div>
                ) : (
                  convs.map((c) => (
                    <div key={c.id} className="p-4 flex items-center justify-between gap-4">
                      <div>
                        <div className="font-bold text-sm">
                          {c.participantAName} ↔ {c.participantBName}
                        </div>
                        <div className="text-xs text-[#5f6470]">
                          آخر تحديث: {new Date(c.updatedAt).toLocaleString('ar-IQ')} · الحالة: {c.status}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          await adminLogChatView(c.id);
                          setWatchingConv(c);
                        }}
                        className="px-4 py-2 rounded-full bg-[#eef4fd] text-[#0a63e0] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>مشاهدة صامتة</span>
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          )
        )}

        {tab === 'matching' && (
          <div className="grid lg:grid-cols-2 gap-6">
            <div className="bg-white rounded-2xl border border-[#e7e9ee] p-6 space-y-4">
              <h3 className="font-bold text-lg">أوزان خوارزمية التوافق</h3>
              {[
                { key: 'basic', label: 'المعايير الأساسية' },
                { key: 'personal', label: 'التوافق الشخصي' },
                { key: 'intellectual', label: 'التوافق الفكري والاجتماعي' },
                { key: 'lifestyle', label: 'نمط الحياة والسكن والعمل' },
                { key: 'physicalOptional', label: 'المواصفات الشكلية الاختيارية' },
              ].map((w) => (
                <label key={w.key} className="block space-y-1">
                  <div className="flex justify-between text-xs">
                    <span>{w.label}</span>
                    <strong className="tabular-nums">{settings.weights[w.key as keyof typeof settings.weights]}%</strong>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={50}
                    value={settings.weights[w.key as keyof typeof settings.weights]}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        weights: { ...settings.weights, [w.key]: Number(e.target.value) },
                      })
                    }
                    className="w-full accent-[#0a63e0]"
                  />
                </label>
              ))}
              <button
                type="button"
                onClick={() => void saveSettings(settings)}
                className="px-6 py-2.5 rounded-full bg-[#0a63e0] text-white text-sm font-semibold cursor-pointer"
              >
                حفظ أوزان التوافق
              </button>
            </div>

            <div className="bg-white rounded-2xl border border-[#e7e9ee] p-6 space-y-4">
              <h3 className="font-bold text-lg">إدارة الكلمات المحظورة واختبار الفلتر</h3>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newBannedWord}
                  onChange={(e) => setNewBannedWord(e.target.value)}
                  placeholder="إضافة كلمة محظورة جديدة..."
                  className="flex-1 px-3.5 py-2 rounded-xl bg-[#f6f7f9] border border-[#e7e9ee] text-sm"
                />
                <button
                  type="button"
                  onClick={() => {
                    const w = newBannedWord.trim();
                    if (!w) return;
                    const next = { ...settings, bannedWords: Array.from(new Set([...settings.bannedWords, w])) };
                    setNewBannedWord('');
                    void saveSettings(next);
                  }}
                  className="px-4 py-2 rounded-xl bg-[#0a63e0] text-white text-xs font-semibold cursor-pointer"
                >
                  إضافة
                </button>
              </div>
              <div className="max-h-36 overflow-y-auto flex flex-wrap gap-1.5 text-xs">
                {settings.bannedWords.map((w) => (
                  <button
                    key={w}
                    type="button"
                    onClick={() => void saveSettings({ ...settings, bannedWords: settings.bannedWords.filter((x) => x !== w) })}
                    className="px-2.5 py-1 rounded-full bg-[#f6f7f9] border border-[#e7e9ee] hover:border-[#dc2626] hover:text-[#dc2626] cursor-pointer"
                    title="اضغط للحذف"
                  >
                    {w} ×
                  </button>
                ))}
              </div>
              <div className="pt-3 border-t border-[#e7e9ee] space-y-2">
                <div className="text-xs font-semibold">اختبر جملة ضد الفلتر الذكي:</div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={profTestText}
                    onChange={(e) => setProfTestText(e.target.value)}
                    placeholder="اكتب عبارة للاختبار..."
                    className="flex-1 px-3 py-2 rounded-xl bg-[#f6f7f9] border border-[#e7e9ee] text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const res = checkProfanity(profTestText, settings.bannedWords, settings.safeAllowlist);
                      setProfTestResult({ isFlagged: res.isFlagged, matchedTerm: res.matchedTerm });
                    }}
                    className="px-4 py-2 rounded-xl bg-[#0b1a45] text-white text-xs cursor-pointer"
                  >
                    فحص
                  </button>
                </div>
                {profTestResult && (
                  <p className={`text-xs font-medium ${profTestResult.isFlagged ? 'text-[#b91c1c]' : 'text-[#15803d]'}`}>
                    {profTestResult.isFlagged ? `تم منع العبارة (مطابقة: ${profTestResult.matchedTerm})` : 'العبارة سليمة ومسموح بإرسالها.'}
                  </p>
                )}
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-[#e7e9ee] p-6 space-y-4 lg:col-span-2">
              <h3 className="font-bold text-lg">إدارة الرسومات التوضيحية لأشكال الأنف</h3>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                {settings.noseShapes.map((ns) => (
                  <div key={ns.id} className="p-3 rounded-2xl bg-[#f6f7f9] border border-[#e7e9ee] text-center relative">
                    <FeatureIllustration type="nose" value={ns.id} noseShape={ns} />
                    <div className="text-xs font-medium mt-1.5">{ns.label}</div>
                    <button
                      type="button"
                      onClick={() => void saveSettings({ ...settings, noseShapes: settings.noseShapes.filter((x) => x.id !== ns.id) })}
                      className="text-[10px] text-[#dc2626] mt-1 cursor-pointer"
                    >
                      حذف
                    </button>
                  </div>
                ))}
              </div>
              <div className="grid sm:grid-cols-3 gap-2 pt-3 border-t border-[#e7e9ee]">
                <input
                  type="text"
                  value={newNose.label}
                  onChange={(e) => setNewNose({ ...newNose, label: e.target.value })}
                  placeholder="وصف الشكل (مثال: أنف متوسط)"
                  className="px-3 py-2 rounded-xl bg-[#f6f7f9] border border-[#e7e9ee] text-sm"
                />
                <input
                  type="text"
                  dir="ltr"
                  value={newNose.svgPath}
                  onChange={(e) => setNewNose({ ...newNose, svgPath: e.target.value })}
                  placeholder="SVG path d"
                  className="px-3 py-2 rounded-xl bg-[#f6f7f9] border border-[#e7e9ee] text-xs font-mono text-left"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!newNose.label.trim() || !newNose.svgPath.trim()) return;
                    const next = {
                      ...settings,
                      noseShapes: [
                        ...settings.noseShapes,
                        { id: `nose_${Date.now()}`, label: newNose.label.trim(), svgPath: newNose.svgPath.trim() },
                      ],
                    };
                    setNewNose({ ...newNose, label: '' });
                    void saveSettings(next);
                  }}
                  className="px-4 py-2 rounded-xl bg-[#0a63e0] text-white text-xs font-semibold flex items-center justify-center gap-1 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>إضافة رسم أنف جديد</span>
                </button>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-[#e7e9ee] p-6 space-y-3">
              <h3 className="font-bold text-base">إدارة المحافظات</h3>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newGov}
                  onChange={(e) => setNewGov(e.target.value)}
                  placeholder="إضافة محافظة أو منطقة..."
                  className="flex-1 px-3 py-2 rounded-xl bg-[#f6f7f9] border border-[#e7e9ee] text-sm"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!newGov.trim()) return;
                    void saveSettings({ ...settings, governorates: Array.from(new Set([...settings.governorates, newGov.trim()])) });
                    setNewGov('');
                  }}
                  className="px-4 py-2 rounded-xl bg-[#0a63e0] text-white text-xs cursor-pointer"
                >
                  إضافة
                </button>
              </div>
              <p className="text-xs text-[#5f6470] leading-6">{settings.governorates.join(' · ')}</p>
            </div>

            <div className="bg-white rounded-2xl border border-[#e7e9ee] p-6 space-y-3">
              <h3 className="font-bold text-base">إدارة خيارات التحصيل الدراسي</h3>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newEdu}
                  onChange={(e) => setNewEdu(e.target.value)}
                  placeholder="إضافة مؤهل علمي..."
                  className="flex-1 px-3 py-2 rounded-xl bg-[#f6f7f9] border border-[#e7e9ee] text-sm"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!newEdu.trim()) return;
                    void saveSettings({ ...settings, educationLevels: Array.from(new Set([...settings.educationLevels, newEdu.trim()])) });
                    setNewEdu('');
                  }}
                  className="px-4 py-2 rounded-xl bg-[#0a63e0] text-white text-xs cursor-pointer"
                >
                  إضافة
                </button>
              </div>
              <p className="text-xs text-[#5f6470] leading-6">{settings.educationLevels.join(' · ')}</p>
            </div>
          </div>
        )}

        {tab === 'notifications' && (
          <div className="grid lg:grid-cols-2 gap-6">
            <form onSubmit={sendBroadcast} className="bg-white rounded-2xl border border-[#e7e9ee] p-6 space-y-4">
              <h3 className="font-bold text-lg">إرسال إشعار (يختفي بعد 24 ساعة)</h3>
              <div className="space-y-1.5">
                <span className="text-xs font-medium">حساب الإرسال</span>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setBroadcast({ ...broadcast, senderType: 'platform_admin', senderLabel: 'إدارة المنصة' })}
                    className={`py-2.5 rounded-xl text-xs font-semibold border cursor-pointer ${
                      broadcast.senderType === 'platform_admin' ? 'bg-[#0b1a45] text-white border-[#0b1a45]' : 'bg-[#f6f7f9] border-[#e7e9ee]'
                    }`}
                  >
                    حساب إدارة المنصة
                  </button>
                  <button
                    type="button"
                    onClick={() => setBroadcast({ ...broadcast, senderType: 'secondary_notice', senderLabel: 'مكتب المتابعة' })}
                    className={`py-2.5 rounded-xl text-xs font-semibold border cursor-pointer ${
                      broadcast.senderType === 'secondary_notice' ? 'bg-[#0a63e0] text-white border-[#0a63e0]' : 'bg-[#f6f7f9] border-[#e7e9ee]'
                    }`}
                  >
                    حساب تنبيه باسم مخصص
                  </button>
                </div>
              </div>
              {broadcast.senderType === 'secondary_notice' && (
                <input
                  type="text"
                  value={broadcast.senderLabel}
                  onChange={(e) => setBroadcast({ ...broadcast, senderLabel: e.target.value })}
                  placeholder="الاسم الظاهر للمرسل..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#f6f7f9] border border-[#e7e9ee] text-sm"
                />
              )}
              <select
                value={broadcast.targetGroup}
                onChange={(e) => setBroadcast({ ...broadcast, targetGroup: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#f6f7f9] border border-[#e7e9ee] text-sm"
              >
                <option value="all">جميع المستخدمين</option>
                <option value="male">الرجال فقط</option>
                <option value="female">النساء فقط</option>
                <option value="divorced_female">النساء المطلقات والمنفصلات</option>
                <option value="divorced_male">الرجال المطلقون والمنفصلون</option>
                <option value="single">مستخدم واحد محدد</option>
              </select>
              {broadcast.targetGroup === 'single' && (
                <select
                  value={broadcast.targetUserId}
                  onChange={(e) => setBroadcast({ ...broadcast, targetUserId: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#f6f7f9] border border-[#e7e9ee] text-sm"
                >
                  <option value="">اختر المستخدم...</option>
                  {users.map((u) => (
                    <option key={u.id} value={u.id}>{u.displayName} ({u.handle})</option>
                  ))}
                </select>
              )}
              <input
                type="text"
                required
                value={broadcast.title}
                onChange={(e) => setBroadcast({ ...broadcast, title: e.target.value })}
                placeholder="عنوان الإشعار..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#f6f7f9] border border-[#e7e9ee] text-sm"
              />
              <textarea
                rows={4}
                required
                value={broadcast.body}
                onChange={(e) => setBroadcast({ ...broadcast, body: e.target.value })}
                placeholder="نص التبليغ أو الرسالة الإدارية..."
                className="w-full p-3.5 rounded-xl bg-[#f6f7f9] border border-[#e7e9ee] text-sm"
              />
              <label className="flex items-center gap-2 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={broadcast.allowReply}
                  onChange={(e) => setBroadcast({ ...broadcast, allowReply: e.target.checked })}
                  className="w-4 h-4 accent-[#0a63e0]"
                />
                <span>السماح للمستخدمين بالرد على هذا التبليغ</span>
              </label>
              <button
                type="submit"
                className="w-full py-3 rounded-full bg-[#0a63e0] text-white font-semibold text-sm cursor-pointer"
              >
                إرسال الإشعار الآن
              </button>
            </form>

            <div className="bg-white rounded-2xl border border-[#e7e9ee] p-6 space-y-3 max-h-[600px] overflow-y-auto">
              <h3 className="font-bold text-base">الإشعارات النشطة والردود الواردة</h3>
              {adminNotifs.length === 0 ? (
                <p className="text-xs text-[#5f6470]">لا توجد إشعارات مرسلة حالياً.</p>
              ) : (
                adminNotifs.map((n) => (
                  <div key={n.id} className="p-3.5 rounded-xl bg-[#f6f7f9] space-y-1.5 text-xs">
                    <div className="font-bold">{n.title} — <span className="text-[#0a63e0]">{n.senderLabel}</span> → {n.userName}</div>
                    <p className="text-[#5f6470]">{n.body}</p>
                    {n.replies && n.replies.length > 0 && (
                      <div className="pt-1.5 border-t border-[#e7e9ee] space-y-1">
                        {n.replies.map((r) => (
                          <div key={r.id} className="text-[#0b1a45]"><strong>رد {r.senderLabel}:</strong> {r.text}</div>
                        ))}
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {tab === 'policies' && (
          <div className="max-w-3xl bg-white rounded-2xl border border-[#e7e9ee] p-6 space-y-5">
            <h3 className="font-bold text-lg">تغيير الشعار والسياسات القانونية والمساهمة المشروطة</h3>
            <label className="block space-y-1">
              <span className="text-xs font-medium">رابط الشعار الجديد (اتركه فارغاً لاستخدام الشعار الافتراضي)</span>
              <input
                type="text"
                dir="ltr"
                value={settings.logoUrl}
                onChange={(e) => setSettings({ ...settings, logoUrl: e.target.value })}
                placeholder="https://example.com/logo.png"
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#f6f7f9] border border-[#e7e9ee] text-sm text-left"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium">مبلغ المساهمة المشروطة عند تحقق الزواج (د.ع)</span>
              <input
                type="number"
                value={settings.contributionAmountIqd}
                onChange={(e) => setSettings({ ...settings, contributionAmountIqd: Number(e.target.value) })}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#f6f7f9] border border-[#e7e9ee] text-sm tabular-nums"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium">شروط الاستخدام</span>
              <textarea
                rows={4}
                value={settings.termsText}
                onChange={(e) => setSettings({ ...settings, termsText: e.target.value })}
                className="w-full p-3.5 rounded-xl bg-[#f6f7f9] border border-[#e7e9ee] text-sm"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium">سياسة الخصوصية</span>
              <textarea
                rows={4}
                value={settings.privacyText}
                onChange={(e) => setSettings({ ...settings, privacyText: e.target.value })}
                className="w-full p-3.5 rounded-xl bg-[#f6f7f9] border border-[#e7e9ee] text-sm"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium">نص المساهمة المالية المشروطة</span>
              <textarea
                rows={4}
                value={settings.contributionText}
                onChange={(e) => setSettings({ ...settings, contributionText: e.target.value })}
                className="w-full p-3.5 rounded-xl bg-[#f6f7f9] border border-[#e7e9ee] text-sm"
              />
            </label>
            <button
              type="button"
              onClick={() => void saveSettings(settings)}
              className="px-7 py-3 rounded-full bg-[#0a63e0] text-white text-sm font-semibold cursor-pointer"
            >
              حفظ الهوية والسياسات
            </button>
          </div>
        )}

        {tab === 'security' && (
          <div className="space-y-6">
            <div className="bg-white rounded-2xl border border-[#e7e9ee] p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="font-bold text-lg">اختبارات الأمان والأداء الفورية</h3>
                  <p className="text-xs text-[#5f6470]">
                    يفحص جلسة Firebase الموثقة، فلتر الألفاظ، رابط الشعار، وخوارزمية التوافق المتبادل.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void runTests()}
                  className="px-6 py-2.5 rounded-full bg-[#0b1a45] text-white text-xs font-semibold cursor-pointer"
                >
                  تشغيل الاختبارات الآن
                </button>
              </div>
              {secTests && (
                <div className="space-y-2 pt-2">
                  <div className="text-sm font-bold text-[#15803d]">
                    النتيجة: {secTests.passedCount} / {secTests.totalCount} اختبار ناجح ({secTests.elapsedMs} مللي ثانية)
                  </div>
                  {secTests.tests.map((t, i) => (
                    <div key={i} className="p-3 rounded-xl bg-[#f6f7f9] flex items-start justify-between gap-3 text-xs">
                      <div>
                        <div className="font-bold">{t.name}</div>
                        <div className="text-[#5f6470]">{t.detail}</div>
                      </div>
                      <span className={`font-bold shrink-0 ${t.passed ? 'text-[#15803d]' : 'text-[#dc2626]'}`}>
                        {t.passed ? 'ناجح' : 'فشل'}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white rounded-2xl border border-[#e7e9ee] p-6 space-y-3">
              <h3 className="font-bold text-base">سجل مراقبة الأحداث الحساسة (Audit Logs)</h3>
              <div className="max-h-96 overflow-y-auto divide-y divide-[#f6f7f9] text-xs">
                {auditLogs.length === 0 ? (
                  <p className="py-6 text-[#5f6470]">لا توجد أحداث مسجلة بعد.</p>
                ) : (
                  auditLogs.map((log) => (
                    <div key={log.id} className="py-2.5 flex justify-between gap-3">
                      <div>
                        <span className="font-bold text-[#0b1a45]">{log.action}</span> — {log.details}
                      </div>
                      <span className="text-[#5f6470] shrink-0 tabular-nums">
                        {new Date(log.createdAt).toLocaleString('ar-IQ')}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};
