'use client';
import {useEffect,useState} from 'react';
import {usePathname,useRouter} from 'next/navigation';
import Link from 'next/link';
import {Menu,Moon,Sun,ArrowUpRight,AudioLines,UserRound,LogOut,Leaf} from 'lucide-react';
import {useTheme} from 'next-themes';
import {toast} from 'sonner';
import {useAuth} from '@/lib/authContext';
import {Sheet,SheetContent,SheetTitle,SheetDescription,SheetTrigger,SheetClose} from '@/components/ui/sheet';
import {DropdownMenu,DropdownMenuTrigger,DropdownMenuContent,DropdownMenuItem,DropdownMenuSeparator} from '@/components/ui/dropdown-menu';
const routes=[['Explore','/search'],['How it Works','/#how-it-works'],['Categories','/#categories'],['Contact','/contact']];
const iconButton='inline-flex size-11 shrink-0 items-center justify-center rounded-full border bg-background text-foreground motion-safe:transition-colors hover:bg-muted';
function accountLinks(user){
 if(!user)return [['Sign in','/auth/login'],['Create account','/auth/register']];
 return [['My bookings & profile','/dashboard/user'],...(user.role==='admin'?[['Owner workspace','/dashboard/admin']]:[]),...(user.role==='superadmin'?[['Platform dashboard','/dashboard/superadmin']]:[]),...(user.role==='user'?[['Become an owner','/owner/apply']]:[])];
}
export default function Navbar({preview=false}){
 const path=usePathname(),router=useRouter(),{user,loading,logout}=useAuth(),{resolvedTheme,setTheme}=useTheme();
 const [mounted,setMounted]=useState(false),[open,setOpen]=useState(false),[loggingOut,setLoggingOut]=useState(false);
 useEffect(()=>setMounted(true),[]);useEffect(()=>setOpen(false),[path]);
 const navigation=preview?[['Explore','/search'],['How it Works','/#how-it-works'],['Categories','/#categories'],['Destinations','/#destinations']]:routes;
 const active=href=>path===href||path.startsWith(href+'/');
 async function signOut(){if(loggingOut)return;setLoggingOut(true);try{await logout();setOpen(false);router.push('/');toast.success('Signed out')}catch{toast.error('Unable to sign out')}finally{setLoggingOut(false)}}
 return <header className="fixed inset-x-0 top-0 z-40 border-b bg-background/95 backdrop-blur-xl"><nav aria-label="Main navigation" className="mx-auto max-w-7xl px-4 lg:px-8 ff-main-nav flex h-[72px] items-center justify-between gap-2"><Link href="/" className="flex items-center gap-2"><div className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary"><Leaf className="h-5 w-5 text-primary-foreground"/></div><span className="text-xl font-bold tracking-tight text-foreground">FunFarm</span></Link>
 <div className="hidden items-center gap-1 lg:flex">{navigation.map(([label,href])=><Link key={href} href={href} aria-current={active(href)?'page':undefined} className={'rounded-lg px-3 py-2 text-sm font-medium motion-safe:transition-colors hover:bg-muted '+(active(href)?'bg-secondary text-secondary-foreground':'text-muted-foreground')}>{label}</Link>)}</div>
 <div className="flex shrink-0 items-center gap-2"><button type="button" className={iconButton} aria-label="Toggle color theme" disabled={!mounted} onClick={()=>setTheme(resolvedTheme==='dark'?'light':'dark')}>{mounted&&resolvedTheme==='dark'?<Sun size={18}/>:<Moon size={18}/>}</button>
 <div className="hidden lg:block">{preview?<span className="text-xs text-muted-foreground">Read-only preview</span>:loading?<span className="text-xs text-muted-foreground">Checking session</span>:<DropdownMenu><DropdownMenuTrigger asChild><button className="ff-button ff-button-outline max-w-44" aria-label="Account menu"><UserRound size={17} className="shrink-0"/><span className="truncate">{user?user.name||'Account':'Account'}</span></button></DropdownMenuTrigger><DropdownMenuContent align="end" className="w-60">{accountLinks(user).map(([label,href])=><DropdownMenuItem asChild key={href}><Link href={href}>{label}</Link></DropdownMenuItem>)}{user&&<><DropdownMenuSeparator/><DropdownMenuItem disabled={loggingOut} onSelect={()=>void signOut()}><LogOut size={16}/> Sign out</DropdownMenuItem></>}</DropdownMenuContent></DropdownMenu>}</div>
 {!preview&&<div className="hidden xl:block"><Link href="/ai-assistant" aria-label="Open AI concierge" className="ff-button ff-button-primary"><AudioLines size={18}/> AI Help</Link></div>}
 <div className="lg:hidden"><Sheet open={open} onOpenChange={setOpen}><SheetTrigger asChild><button className={iconButton} aria-label="Open navigation"><Menu size={22}/></button></SheetTrigger><SheetContent side="right" className="w-[min(90vw,24rem)] overflow-y-auto p-6"><SheetTitle className="font-serif text-2xl">Explore FunFarm</SheetTitle><SheetDescription>{preview?'Browse published listings and explore FunFarm.':'Find a getaway or manage your account.'}</SheetDescription><div className="mt-5 flex flex-col gap-2">{navigation.map(([label,href])=><SheetClose asChild key={href}><Link href={href} aria-current={active(href)?'page':undefined} className="rounded-xl border px-4 py-3 font-medium">{label}</Link></SheetClose>)}</div><div className="border-t pt-4"><p className="ff-kicker mb-3 text-muted-foreground">Account</p>{preview?<p className="text-sm text-muted-foreground">Accounts are not available yet.</p>:loading?<p>Checking session…</p>:<div className="flex flex-col gap-2">{accountLinks(user).map(([label,href])=><SheetClose asChild key={href}><Link href={href} className="rounded-xl px-3 py-3 hover:bg-muted">{label}</Link></SheetClose>)}{user&&<button disabled={loggingOut} className="ff-button ff-button-outline" onClick={signOut}>Sign out</button>}</div>}</div></SheetContent></Sheet></div></div>
 </nav></header>
}
