/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import React, { useEffect, useRef, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { auth } from './firebase.ts';
import {
  acceptCovenant,
  getPublicSettings,
  loadCurrentUserSession,
  logoutCurrentUser,
  saveUserProfile,
} from './lib/firebaseService.ts';
import type { PlatformSettings, UserProfile } from '../shared/types.ts';
import { AdminDashboard } from './components/AdminDashboard.tsx';
import { AuthModal } from './components/AuthModal.tsx';
import { CovenantPage } from './components/CovenantPage.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { LandingPage } from './components/LandingPage.tsx';
import { LegalModal } from './components/LegalModal.tsx';
import { MainWorkspace } from './components/MainWorkspace.tsx';
import { NoIncomeLockModal } from './components/NoIncomeLockModal.tsx';
import { OnboardingFemale } from './components/OnboardingFemale.tsx';
import { OnboardingMale } from './components/OnboardingMale.tsx';
import { getNoIncomeLockUntil } from './lib/incomeLock.ts';

type AppView = 'landing' | 'onboarding' | 'edit_profile' | 'covenant' | 'workspace' | 'admin';

export default function App() {
  const isAdminHash = () =>
    typeof window !== 'undefined' &&
    (window.location.hash.toLowerCase() === '#admin' ||
      new URLSearchParams(window.location.search).get('admin') === '1');

  const [view, setView] = useState<AppView>(() => (isAdminHash() ? 'admin' : 'landing'));
  const [settings, setSettings] = useState<Partial<PlatformSettings>>({});
  const [authModal, setAuthModal] = useState<'login' | 'register' | null>(null);
  const [legalModal, setLegalModal] = useState<'privacy' | 'terms' | 'contribution' | 'help' | null>(null);
  const [incomeLockUntil, setIncomeLockUntil] = useState<number | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [handle, setHandle] = useState('');
  const [restoringSession, setRestoringSession] = useState<boolean>(() => !isAdminHash());

  const viewRef = useRef<AppView>(view);
  const profileRef = useRef<UserProfile | null>(profile);
  const authModalRef = useRef<'login' | 'register' | null>(authModal);

  useEffect(() => {
    viewRef.current = view;
  }, [view]);

  useEffect(() => {
    profileRef.current = profile;
  }, [profile]);

  useEffect(() => {
    authModalRef.current = authModal;
  }, [authModal]);

  useEffect(() => {
    void getPublicSettings()
      .then(setSettings)
      .catch(() => {});
  }, []);

  useEffect(() => {
    const onHash = () => {
      if (isAdminHash()) setView('admin');
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  // Restore active Firebase Auth session and navigate back to workspace/covenant on page refresh
  useEffect(() => {
    let active = true;
    const safetyTimer = window.setTimeout(() => {
      if (active) setRestoringSession(false);
    }, 4500);

    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      if (!active) return;
      if (!fbUser || viewRef.current === 'admin' || authModalRef.current) {
        setRestoringSession(false);
        return;
      }
      if (profileRef.current && profileRef.current.id === fbUser.uid) {
        if (viewRef.current === 'landing') {
          setView(profileRef.current.covenantAccepted ? 'workspace' : 'covenant');
        }
        setRestoringSession(false);
        return;
      }
      try {
        const session = await loadCurrentUserSession(fbUser.uid);
        const latestView = viewRef.current as AppView;
        if (!active || authModalRef.current || latestView === 'admin') return;
        if (session) {
          if (session.profile.status === 'banned' || session.profile.status === 'suspended') {
            await logoutCurrentUser().catch(() => {});
            setProfile(null);
            setHandle('');
            setView('landing');
          } else {
            setProfile(session.profile);
            setHandle(session.handle);
            if (viewRef.current === 'landing') {
              setView(session.profile.covenantAccepted ? 'workspace' : 'covenant');
            }
          }
        }
      } finally {
        if (active) {
          window.clearTimeout(safetyTimer);
          setRestoringSession(false);
        }
      }
    });

    return () => {
      active = false;
      window.clearTimeout(safetyTimer);
      unsub();
    };
  }, []);

  const handleAuthenticated = (payload: {
    profile: UserProfile;
    handle: string;
    isNewRegistration: boolean;
  }) => {
    setProfile(payload.profile);
    setHandle(payload.handle);
    setAuthModal(null);

    if (payload.isNewRegistration) {
      setView('onboarding');
    } else if (!payload.profile.covenantAccepted) {
      setView('covenant');
    } else {
      setView('workspace');
    }
  };

  const handleSaveProfile = async (next: UserProfile, returnToWorkspace: boolean) => {
    const saved = await saveUserProfile(next);
    setProfile(saved);
    if (returnToWorkspace) {
      setView('workspace');
    } else if (!saved.covenantAccepted) {
      setView('covenant');
    } else {
      setView('workspace');
    }
  };

  const handleAcceptCovenant = async () => {
    if (!profile) return;
    const updated = await acceptCovenant(profile);
    setProfile(updated);
    setView('workspace');
  };

  const handleLogout = async () => {
    await logoutCurrentUser().catch(() => {});
    setProfile(null);
    setHandle('');
    setView('landing');
  };

  return (
    <ErrorBoundary>
      {view === 'admin' && (
        <div className="min-h-screen w-full bg-[#f6f7f9]">
          <AdminDashboard
            onExit={() => {
              if (window.location.hash.toLowerCase() === '#admin') {
                window.history.replaceState(null, '', window.location.pathname + window.location.search);
              }
              setView(profile ? 'workspace' : 'landing');
            }}
            onSettingsChanged={(next) => setSettings(next)}
          />
        </div>
      )}

      {view !== 'admin' && (
        <div className="mithaq-mobile-shell">
          {view === 'landing' && restoringSession && (
            <div className="min-h-[100dvh] bg-white flex flex-col items-center justify-center gap-3 px-6 text-center">
              <div className="w-10 h-10 rounded-full border-3 border-[#e7e9ee] border-t-[#0a63e0] animate-spin" />
              <p className="text-sm font-medium text-[#5f6470]">جاري التحقق من الجلسة...</p>
            </div>
          )}

          {view === 'landing' && !restoringSession && (
            <LandingPage
              settings={settings}
              onRegister={() => {
                const locked = getNoIncomeLockUntil();
                if (locked) {
                  setIncomeLockUntil(locked);
                  return;
                }
                setAuthModal('register');
              }}
              onLogin={() => setAuthModal('login')}
              onOpenAdmin={() => {
                window.location.hash = 'admin';
                setView('admin');
              }}
              onOpenLegal={(tab) => setLegalModal(tab)}
            />
          )}

          {(view === 'onboarding' || view === 'edit_profile') && profile && (
            profile.gender === 'male' ? (
              <OnboardingMale
                initialProfile={profile}
                settings={settings}
                isEditing={view === 'edit_profile'}
                onSave={(p) => handleSaveProfile(p, view === 'edit_profile')}
                onCancel={view === 'edit_profile' ? () => setView('workspace') : undefined}
              />
            ) : (
              <OnboardingFemale
                initialProfile={profile}
                settings={settings}
                isEditing={view === 'edit_profile'}
                onSave={(p) => handleSaveProfile(p, view === 'edit_profile')}
                onCancel={view === 'edit_profile' ? () => setView('workspace') : undefined}
              />
            )
          )}

          {view === 'covenant' && profile && (
            <CovenantPage
              logoUrl={settings.logoUrl}
              onAccept={handleAcceptCovenant}
              onLogout={() => void handleLogout()}
            />
          )}

          {view === 'workspace' && profile && (
            <MainWorkspace
              profile={profile}
              handle={handle}
              settings={settings}
              onProfileUpdated={(next) => setProfile(next)}
              onEditFullProfile={() => setView('edit_profile')}
              onOpenLegal={(tab) => setLegalModal(tab)}
              onLogout={() => void handleLogout()}
            />
          )}
        </div>
      )}

      {authModal && (
        <AuthModal
          initialMode={authModal}
          logoUrl={settings.logoUrl}
          onClose={() => setAuthModal(null)}
          onAuthenticated={handleAuthenticated}
          onOpenLegal={(tab) => setLegalModal(tab)}
        />
      )}

      {legalModal && (
        <LegalModal
          initialTab={legalModal}
          settings={settings}
          onClose={() => setLegalModal(null)}
        />
      )}

      {incomeLockUntil && (
        <NoIncomeLockModal
          lockUntil={incomeLockUntil}
          onClose={() => setIncomeLockUntil(null)}
        />
      )}
    </ErrorBoundary>
  );
}
