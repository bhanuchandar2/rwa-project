'use client';

import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { api } from '../lib/api';

const AuthContext = createContext(null);

// Maps role string to dashboard URL
export function getRoleDashboardUrl(role) {
  switch (role) {
    case 'investor':
      return '/investor';
    case 'asset_manager':
      return '/issuer';
    case 'compliance_officer':
      return '/compliance';
    case 'legal_officer':
      return '/legal';
    case 'auditor':
      return '/auditor';
    case 'admin':
      return '/admin';
    default:
      return '/';
  }
}

// Maps role string to friendly label
export function getRoleDisplayName(role) {
  switch (role) {
    case 'investor':
      return 'Investor';
    case 'asset_manager':
      return 'Asset Manager';
    case 'compliance_officer':
      return 'Compliance Officer';
    case 'legal_officer':
      return 'Legal Officer';
    case 'auditor':
      return 'Auditor';
    case 'admin':
      return 'Platform Administrator';
    default:
      return role || 'User';
  }
}

// Maps role to badge class name
export function getRoleBadgeClass(role) {
  switch (role) {
    case 'investor':
      return 'badge-blue';
    case 'asset_manager':
      return 'badge-green';
    case 'compliance_officer':
      return 'badge-amber';
    case 'legal_officer':
      return 'badge-cyan';
    case 'auditor':
      return 'badge-blue';
    case 'admin':
      return 'badge-purple';
    default:
      return 'badge-blue';
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [accessToken, setAccessToken] = useState(null);
  const [refreshToken, setRefreshToken] = useState(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState(null);

  // Clear storage and reset state
  const clearSession = useCallback(() => {
    if (typeof window !== 'undefined') {
      localStorage.removeItem('rwa_access_token');
      localStorage.removeItem('rwa_refresh_token');
      localStorage.removeItem('rwa_user');
    }
    setUser(null);
    setAccessToken(null);
    setRefreshToken(null);
  }, []);

  // Save session to state and localStorage
  const saveSession = useCallback((userData, tokens) => {
    if (typeof window !== 'undefined') {
      localStorage.setItem('rwa_access_token', tokens.accessToken);
      localStorage.setItem('rwa_refresh_token', tokens.refreshToken);
      localStorage.setItem('rwa_user', JSON.stringify(userData));
    }
    setUser(userData);
    setAccessToken(tokens.accessToken);
    setRefreshToken(tokens.refreshToken);
    setAuthError(null);
  }, []);

  // Auto-login / Hydrate session on page load or refresh
  useEffect(() => {
    async function initSession() {
      if (typeof window === 'undefined') {
        setLoading(false);
        return;
      }

      const storedAccess = localStorage.getItem('rwa_access_token');
      const storedRefresh = localStorage.getItem('rwa_refresh_token');
      const storedUser = localStorage.getItem('rwa_user');

      if (!storedAccess || !storedRefresh) {
        setLoading(false);
        return;
      }

      try {
        // Optimistically set cached user to prevent layout flicker
        if (storedUser) {
          try {
            setUser(JSON.parse(storedUser));
          } catch {
            // ignore parse error
          }
        }
        setAccessToken(storedAccess);
        setRefreshToken(storedRefresh);

        // Verify session with backend /me endpoint
        try {
          const res = await api.auth.getMe(storedAccess);
          if (res.success && res.data) {
            setUser(res.data);
            localStorage.setItem('rwa_user', JSON.stringify(res.data));
          }
        } catch (meError) {
          // If access token expired (401), try to refresh using refresh token
          if (meError.status === 401 && storedRefresh) {
            const refreshRes = await api.auth.refresh(storedRefresh);
            if (refreshRes.success && refreshRes.data) {
              const newTokens = refreshRes.data;
              localStorage.setItem('rwa_access_token', newTokens.accessToken);
              localStorage.setItem('rwa_refresh_token', newTokens.refreshToken);
              setAccessToken(newTokens.accessToken);
              setRefreshToken(newTokens.refreshToken);

              // Re-fetch profile with refreshed token
              const profileRes = await api.auth.getMe(newTokens.accessToken);
              if (profileRes.success && profileRes.data) {
                setUser(profileRes.data);
                localStorage.setItem('rwa_user', JSON.stringify(profileRes.data));
              }
            } else {
              clearSession();
            }
          } else {
            // Network issue or other non-auth error: keep cached user if network is temporarily down
            if (meError.status === 401 || meError.status === 403) {
              clearSession();
            }
          }
        }
      } catch (err) {
        console.error('Session initialization error:', err);
        clearSession();
      } finally {
        setLoading(false);
      }
    }

    initSession();
  }, [clearSession]);

  // User Login
  const login = async ({ email, password }) => {
    setAuthError(null);
    try {
      const response = await api.auth.login({ email, password });
      if (response.success && response.data) {
        const { user: userData, tokens } = response.data;
        saveSession(userData, tokens);
        return { success: true, user: userData };
      }
      throw new Error(response.message || 'Login failed');
    } catch (err) {
      const msg = err.message || 'Authentication failed. Please verify your credentials.';
      setAuthError(msg);
      return { success: false, error: msg };
    }
  };

  // User Registration
  const register = async (formData) => {
    setAuthError(null);
    try {
      const response = await api.auth.register(formData);
      if (response.success && response.data) {
        const { user: userData, tokens } = response.data;
        saveSession(userData, tokens);
        return { success: true, user: userData };
      }
      throw new Error(response.message || 'Registration failed');
    } catch (err) {
      const msg = err.message || 'Registration failed. Please check your information.';
      setAuthError(msg);
      return { success: false, error: msg };
    }
  };

  // User Logout
  const logout = () => {
    clearSession();
  };

  // Refresh current user data
  const refreshProfile = async () => {
    if (!accessToken) return;
    try {
      const res = await api.auth.getMe(accessToken);
      if (res.success && res.data) {
        setUser(res.data);
        localStorage.setItem('rwa_user', JSON.stringify(res.data));
      }
    } catch (err) {
      console.warn('Could not refresh profile:', err);
    }
  };

  const value = {
    user,
    accessToken,
    refreshToken,
    loading,
    authError,
    isAuthenticated: Boolean(user && accessToken),
    login,
    register,
    logout,
    refreshProfile,
    getDashboardUrl: () => getRoleDashboardUrl(user?.role),
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
