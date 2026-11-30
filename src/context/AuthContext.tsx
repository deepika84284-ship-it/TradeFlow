import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  fetchCurrentUserProfile,
  logout as firebaseLogout,
  refreshVerificationStatus,
  subscribeToAuthState,
  syncUserProfile,
} from '../services/authService';
import { UserPermissions, UserProfile, UserRole } from '../types/tradeflow';

const DEFAULT_PERMISSIONS: UserPermissions = {
  can_view_workspace: false,
  can_create_orders: false,
  can_adjust_stock: false,
  can_manage_catalog: false,
  can_manage_customers: false,
  can_manage_invoices: false,
  can_update_order_status: false,
  can_view_team: false,
  can_delete_records: false,
  can_manage_roles: false,
};

interface AuthContextValue {
  firebaseUser: User | null;
  userProfile: UserProfile | null;
  loading: boolean;
  syncError: string | null;
  isAuthenticated: boolean;
  role: UserRole;
  permissions: UserPermissions;
  setUserProfile: React.Dispatch<React.SetStateAction<UserProfile | null>>;
  refreshProfile: () => Promise<void>;
  refreshEmailVerification: () => Promise<boolean>;
  signOutUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [syncError, setSyncError] = useState<string | null>(null);

  const loadBackendProfile = useCallback(async (user: User) => {
    setSyncError(null);
    try {
      const profile = await fetchCurrentUserProfile();
      setUserProfile(profile as UserProfile);
    } catch {
      try {
        const synced = await syncUserProfile({
          full_name: user.displayName || undefined,
          email: user.email || undefined,
          phone_number: user.phoneNumber || undefined,
          email_verified: user.emailVerified,
        });
        setUserProfile(synced as UserProfile);
      } catch (err: any) {
        setSyncError(err?.message || 'Unable to verify profile with backend.');
      }
    }
  }, []);

  useEffect(() => {
    const unsubscribe = subscribeToAuthState(async (user: User | null) => {
      setFirebaseUser(user);
      if (user) {
        await loadBackendProfile(user);
      } else {
        setUserProfile(null);
        setSyncError(null);
      }
      setLoading(false);
    });
    return () => unsubscribe();
  }, [loadBackendProfile]);

  const refreshProfile = useCallback(async () => {
    if (!firebaseUser) return;
    await loadBackendProfile(firebaseUser);
  }, [firebaseUser, loadBackendProfile]);

  const refreshEmailVerification = useCallback(async (): Promise<boolean> => {
    const result = await refreshVerificationStatus();
    if (!result) return false;
    setFirebaseUser(result.user);
    if (result.profile) {
      setUserProfile(result.profile as UserProfile);
    }
    return Boolean(result.user.emailVerified);
  }, []);

  const signOutUser = useCallback(async () => {
    await firebaseLogout();
    setFirebaseUser(null);
    setUserProfile(null);
    setSyncError(null);
  }, []);

  const role: UserRole = userProfile?.role || 'Staff';
  const permissions: UserPermissions = userProfile?.permissions || DEFAULT_PERMISSIONS;

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        userProfile,
        loading,
        syncError,
        isAuthenticated: Boolean(firebaseUser),
        role,
        permissions,
        setUserProfile,
        refreshProfile,
        refreshEmailVerification,
        signOutUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
