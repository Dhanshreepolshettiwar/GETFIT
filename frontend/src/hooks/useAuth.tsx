import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import { authApi } from '../services/api';
import type {
  SetupStatusResponse,
  User,
  UserProfile,
  UserSettings,
} from '../types';

interface AuthContextValue {
  user: User | null;
  profile: UserProfile | null;
  settings: UserSettings | null;
  setupStatus: SetupStatusResponse | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  setupOwner: (name: string, email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshMe: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [settings, setSettings] = useState<UserSettings | null>(null);
  const [setupStatus, setSetupStatus] = useState<SetupStatusResponse | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshMe = useCallback(async () => {
    try {
      const bundle = await authApi.me();
      setUser(bundle.user);
      setProfile(bundle.profile);
      setSettings(bundle.settings);
    } catch {
      setUser(null);
      setProfile(null);
      setSettings(null);
      try {
        const status = await authApi.getSetupStatus();
        setSetupStatus(status);
      } catch {
        setSetupStatus({
          needsInitialSetup: false,
          publicRegistrationEnabled: false,
        });
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshMe();
  }, [refreshMe]);

  const login = async (email: string, password: string) => {
    const bundle = await authApi.login({ email, password });
    setUser(bundle.user);
    setProfile(bundle.profile);
    setSettings(bundle.settings);
    setSetupStatus({
      needsInitialSetup: false,
      publicRegistrationEnabled: setupStatus?.publicRegistrationEnabled ?? false,
    });
  };

  const setupOwner = async (name: string, email: string, password: string) => {
    const bundle = await authApi.setupOwner({ name, email, password });
    setUser(bundle.user);
    setProfile(bundle.profile);
    setSettings(bundle.settings);
    setSetupStatus({
      needsInitialSetup: false,
      publicRegistrationEnabled: false,
    });
  };

  const register = async (name: string, email: string, password: string) => {
    const bundle = await authApi.register({ name, email, password });
    setUser(bundle.user);
    setProfile(bundle.profile);
    setSettings(bundle.settings);
  };

  const logout = async () => {
    try {
      await authApi.logout();
    } finally {
      setUser(null);
      setProfile(null);
      setSettings(null);
      const status = await authApi.getSetupStatus().catch(() => ({
        needsInitialSetup: false,
        publicRegistrationEnabled: false,
      }));
      setSetupStatus(status);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        settings,
        setupStatus,
        loading,
        login,
        setupOwner,
        register,
        logout,
        refreshMe,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
