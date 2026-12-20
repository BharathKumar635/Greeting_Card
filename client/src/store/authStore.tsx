import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import {
  getAccountProfileApi,
  getMeApi,
  loginApi,
  logoutApi,
} from '../services/api';
import { disconnectSocket } from '../services/socket';
import { AccountProfileDto, AuthUser } from '../types/auth';

interface AuthContextValue {
  user: AuthUser | null;
  accountProfile: AccountProfileDto | null;
  isAuthLoading: boolean;
  login: (
    email: string,
    password: string,
    rememberMe?: boolean
  ) => Promise<AuthUser>;
  logout: () => Promise<void>;
  refreshAuth: () => Promise<void>;
  refreshAccount: () => Promise<AccountProfileDto | null>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [accountProfile, setAccountProfile] =
    useState<AccountProfileDto | null>(null);
  const [isAuthLoading, setIsAuthLoading] = useState(true);

  const refreshAccount = useCallback(async () => {
    try {
      const profile = await getAccountProfileApi();
      setAccountProfile(profile);
      return profile;
    } catch {
      setAccountProfile(null);
      return null;
    }
  }, []);

  const refreshAuth = useCallback(async () => {
    try {
      const current = await getMeApi();
      setUser(current);
      if (current) {
        await refreshAccount();
      } else {
        setAccountProfile(null);
      }
    } catch {
      setUser(null);
      setAccountProfile(null);
    } finally {
      setIsAuthLoading(false);
    }
  }, [refreshAccount]);

  useEffect(() => {
    void refreshAuth();
  }, [refreshAuth]);

  const login = useCallback(
    async (email: string, password: string, rememberMe = true) => {
      const authenticatedUser = await loginApi({ email, password, rememberMe });
      setUser(authenticatedUser);
      await refreshAccount();
      return authenticatedUser;
    },
    [refreshAccount]
  );

  const logout = useCallback(async () => {
    await logoutApi();
    disconnectSocket();
    setUser(null);
    setAccountProfile(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        accountProfile,
        isAuthLoading,
        login,
        logout,
        refreshAuth,
        refreshAccount,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
