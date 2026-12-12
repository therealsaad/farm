'use client';
import {createContext,useContext,useEffect,useState} from 'react';
import {authAPI} from './api';
const AuthContext=createContext(null);
export function AuthProvider({children}){
 const [user,setUser]=useState(null),[loading,setLoading]=useState(true),[error,setError]=useState(null);
 useEffect(()=>{let active=true;try{localStorage.removeItem('user');localStorage.removeItem('token')}catch{}
 authAPI.verify().then(r=>{if(active)setUser(r.user)}).catch(()=>{if(active)setUser(null)}).finally(()=>{if(active)setLoading(false)});
 return()=>{active=false};},[]);
 const login=u=>{setUser(u);setError(null)};
 const logout=async()=>{await authAPI.logout();setUser(null);setError(null)};
 return <AuthContext.Provider value={{user,loading,error,login,register:login,logout,setAuthError:setError,clearError:()=>setError(null),isAuthenticated:!!user,isAdmin:['admin','superadmin'].includes(user?.role),isSuperAdmin:user?.role==='superadmin'}}>{children}</AuthContext.Provider>;
}
export function useAuth(){const ctx=useContext(AuthContext);if(!ctx)throw Error('AuthProvider required');return ctx;}
