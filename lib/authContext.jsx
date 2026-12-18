'use client';
import {createContext,useContext,useEffect,useRef,useState} from 'react';
import {authAPI} from './api';
const AuthContext=createContext(null);
export function AuthProvider({children,preview=false}){
 const [user,setUser]=useState(null),[loading,setLoading]=useState(true),[error,setError]=useState(null);
 const revision=useRef(0);
 useEffect(()=>{if(preview){setLoading(false);return}let active=true;const started=revision.current;try{localStorage.removeItem('user');localStorage.removeItem('token')}catch{}
 authAPI.verify().then(r=>{if(active&&revision.current===started)setUser(r.user)}).catch(()=>{if(active&&revision.current===started)setUser(null)}).finally(()=>{if(active)setLoading(false)});
 return()=>{active=false};},[preview]);
 const login=u=>{revision.current++;setUser(u);setLoading(false);setError(null)};
 const logout=async()=>{await authAPI.logout();revision.current++;setUser(null);setLoading(false);setError(null)};
 return <AuthContext.Provider value={{user,loading,error,login,register:login,logout,setAuthError:setError,clearError:()=>setError(null),isAuthenticated:!!user,isAdmin:['admin','superadmin'].includes(user?.role),isSuperAdmin:user?.role==='superadmin'}}>{children}</AuthContext.Provider>;
}
export function useAuth(){const ctx=useContext(AuthContext);if(!ctx)throw Error('AuthProvider required');return ctx;}
