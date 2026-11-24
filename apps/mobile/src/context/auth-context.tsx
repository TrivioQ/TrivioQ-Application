import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, User, signInWithCredential, GoogleAuthProvider, EmailAuthProvider, createUserWithEmailAndPassword, signInWithEmailAndPassword, sendPasswordResetEmail, reauthenticateWithCredential, updatePassword, deleteUser, signOut } from 'firebase/auth';
import { GoogleSignin } from '@react-native-google-signin/google-signin';
import { useQueryClient } from '@tanstack/react-query';
import { auth } from '../config/firebase';
import apiClient from '../api/client';
import { env } from '../config/env';
import * as Sentry from '@sentry/react-native';
import { listenForPushTokenChanges, registerPushIfPermitted, unsubscribeFromPushNotifications } from '../lib/push-notification-service';
import { appHeaders } from '../lib/app-info';
import { clearPendingReferral, getPendingReferral } from '../lib/referral';
import { clearOutbox, flushOutbox } from '../lib/outbox';

GoogleSignin.configure({
  webClientId: env.GOOGLE_WEB_CLIENT_ID,
  // iOS needs its own client id (the matching URL scheme is added by app.config.ts).
  iosClientId: env.GOOGLE_IOS_CLIENT_ID,
});

interface AuthContextType {
  user: User | null;
  userId: string | null;
  isLoading: boolean;
  /** True when the account can sign in with a password (so it can change one). */
  isEmailUser: boolean;
  /** The account is scheduled for deletion; the user must reactivate (or sign out) before using the app. */
  pendingDeletion: boolean;
  reactivateAccount: () => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  registerWithEmail: (email: string, pass: string, username: string, displayName: string, dateOfBirth: string, referralCode?: string) => Promise<{ referralApplied?: boolean }>;
  loginWithEmail: (email: string, pass: string) => Promise<void>;
  sendPasswordReset: (email: string) => Promise<void>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<void>;
  deleteAccount: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

type SyncExtra = { username?: string; displayName?: string; dateOfBirth?: string; referralCode?: string };

/** Thrown by the sync when the account is in its 30-day deletion grace period. */
class PendingDeletionError extends Error {
  constructor() {
    super('ACCOUNT_PENDING_DELETION');
  }
}

async function syncUserWithBackend(firebaseUser: User, extraData?: SyncExtra): Promise<{ referralApplied?: boolean }> {
  const token = await firebaseUser.getIdToken();
  // An invite code captured from a deep link is attached to any sync (it only matters when this
  // sync creates a new account — the API ignores it for existing users), so Google sign-ups are
  // attributed too, not just the email form.
  const referralCode = extraData?.referralCode ?? (await getPendingReferral()) ?? undefined;
  const response = await fetch(`${env.API_URL}/v1/auth/sync`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', ...appHeaders() },
    body: JSON.stringify({ ...(extraData ?? {}), ...(referralCode ? { referralCode } : {}) }),
  });
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    if (response.status === 403 && body.error === 'ACCOUNT_PENDING_DELETION') throw new PendingDeletionError();
    throw new Error(body.message || body.error || 'Failed to sync account');
  }
  if (referralCode) await clearPendingReferral();
  return response.json().catch(() => ({}));
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [pendingDeletion, setPendingDeletion] = useState(false);
  const queryClient = useQueryClient();
  // While an email sign-up is in flight, the auth listener must wait for it:
  // syncing without the chosen username/DOB would make the API create the
  // account with an auto-generated username and a default date of birth.
  const signupSync = useRef<Promise<void> | null>(null);

  // Keep the server's copy of this device's push token fresh when the OS rotates it.
  const signedIn = !!user && !pendingDeletion;
  useEffect(() => (signedIn ? listenForPushTokenChanges() : undefined), [signedIn]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      if (currentUser) {
        let blocked = false;
        try {
          if (signupSync.current) await signupSync.current;
          else await syncUserWithBackend(currentUser);
        } catch (error) {
          if (error instanceof PendingDeletionError) blocked = true;
          else console.error('Failed to sync user with backend:', error);
        }
        setPendingDeletion(blocked);
        if (!blocked) {
          registerPushIfPermitted().catch((error) => console.error('Push registration failed:', error));
          flushOutbox().catch((error) => console.error('Outbox flush failed:', error));
        }
      } else {
        setPendingDeletion(false);
      }
      // Crash reports carry the opaque user id only — never email or name.
      Sentry.setUser(currentUser ? { id: currentUser.uid } : null);
      setUser(auth.currentUser);
      setIsLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const signInWithGoogle = async () => {
    await GoogleSignin.hasPlayServices();
    const { data } = await GoogleSignin.signIn();
    const idToken = data?.idToken;
    if (!idToken) throw new Error('Google Sign-In: No ID token returned');
    await signInWithCredential(auth, GoogleAuthProvider.credential(idToken));
  };

  const registerWithEmail = async (email: string, pass: string, username: string, displayName: string, dateOfBirth: string, referralCode?: string) => {
    let resolveSync!: () => void;
    signupSync.current = new Promise<void>((resolve) => (resolveSync = resolve));
    try {
      const { user: newUser } = await createUserWithEmailAndPassword(auth, email, pass);
      try {
        return await syncUserWithBackend(newUser, { username, displayName, dateOfBirth, ...(referralCode ? { referralCode } : {}) });
      } catch (error) {
        // Roll back so the user can retry with a different username.
        await deleteUser(newUser).catch(() => signOut(auth));
        throw error;
      }
    } finally {
      resolveSync();
      signupSync.current = null;
    }
  };

  const loginWithEmail = async (email: string, pass: string) => {
    await signInWithEmailAndPassword(auth, email, pass);
  };

  const sendPasswordReset = async (email: string) => {
    await sendPasswordResetEmail(auth, email);
  };

  const changePassword = async (currentPassword: string, newPassword: string) => {
    const current = auth.currentUser;
    if (!current?.email) throw new Error('Not signed in');
    await reauthenticateWithCredential(current, EmailAuthProvider.credential(current.email, currentPassword));
    await updatePassword(current, newPassword);
  };

  // Schedules deletion (30-day grace period, reversible by signing in again), then signs out.
  const deleteAccount = async () => {
    // Must happen first: once deletion is scheduled the API rejects session routes (403), so this
    // device's push token could no longer be removed and it would keep receiving pushes.
    await unsubscribeFromPushNotifications().catch(() => undefined);
    await apiClient.delete('/v1/auth');
    await logout();
  };

  // Cancels the scheduled deletion (within the 30-day grace period) and lets the user in.
  const reactivateAccount = async () => {
    const current = auth.currentUser;
    if (!current) throw new Error('Not signed in');
    const token = await current.getIdToken();
    const response = await fetch(`${env.API_URL}/v1/auth/reactivate`, { method: 'POST', headers: { Authorization: `Bearer ${token}`, ...appHeaders() } });
    if (!response.ok) throw new Error('Failed to reactivate account');
    await syncUserWithBackend(current);
    setPendingDeletion(false);
    queryClient.invalidateQueries();
    registerPushIfPermitted().catch((error) => console.error('Push registration failed:', error));
  };

  const logout = async () => {
    // While still authenticated: stop pushes to THIS device (other devices of the account keep theirs).
    await unsubscribeFromPushNotifications().catch(() => undefined);
    await clearOutbox();
    await GoogleSignin.signOut().catch(() => undefined);
    await signOut(auth);
    // The query cache is persisted to disk; never let it leak into the next account.
    queryClient.clear();
  };

  const isEmailUser = !!user?.providerData.some((p) => p.providerId === 'password');

  return (
    <AuthContext.Provider
      value={{
        user,
        userId: user ? user.uid : null,
        isLoading,
        isEmailUser,
        pendingDeletion,
        reactivateAccount,
        signInWithGoogle,
        registerWithEmail,
        loginWithEmail,
        sendPasswordReset,
        changePassword,
        deleteAccount,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
