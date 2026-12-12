'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import { supabase } from './supabase';
import { sessionUser } from './supabaseAuth';

const AuthContext = createContext();

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    // Never restore unsigned legacy localStorage users or tokens.
    try { localStorage.removeItem('user'); localStorage.removeItem('token'); } catch {}
    if (!supabase) { setLoading(false); return; }
    let active = true;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return;
      setUser(session?.user ? sessionUser(session.user) : null);
      setToken(session?.access_token || null);
      setLoading(false);
    });
    return () => { active = false; subscription.unsubscribe(); };
  }, []);

  // Auth state is sourced only from Supabase's session events.
  const login = () => setError(null);
  const register = login;
  const logout = async () => {
    if (!supabase) return;
    const { error } = await supabase.auth.signOut();
    if (error) { setError('Unable to sign out. Please retry.'); return; }
    setUser(null); setToken(null);
  };
  return <AuthContext.Provider value={{
    user, token, loading, error, login, register, logout,
    setAuthError: setError, clearError: () => setError(null),
    isAuthenticated: !!token && !!user,
    isAdmin: !!token && ['admin', 'superadmin'].includes(user?.role),
    isSuperAdmin: !!token && user?.role === 'superadmin',
  }}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within an AuthProvider');
  return context;
}
