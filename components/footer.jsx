import Link from 'next/link';
import {ArrowUpRight} from 'lucide-react';
import BrandMark from './brand-mark';
export default function Footer(){
 const groups=[{title:'Explore',links:[['Bookable inventory','/search'],['Live Google Maps discovery','/explore-live'],['Multilingual concierge','/ai-assistant']]},{title:'Your account',links:[['Sign in','/auth/login'],['Create account','/auth/register'],['Owner application','/owner/apply']]}];
 return <footer className="bg-[#102d24] text-[#f7f4eb]"><div className="ff-shell py-14"><div className="grid gap-10 md:grid-cols-[1.3fr_1fr_1fr]"><div><BrandMark light/><p className="mt-5 max-w-xs text-sm leading-relaxed text-[#d0dfd1]">Discover the countryside at your own pace. Explore real places or find a stay from FunFarm-managed inventory.</p></div>{groups.map(g=><section key={g.title}><h2 className="ff-kicker mb-4 text-[#b4d6b5]">{g.title}</h2><div className="grid gap-3">{g.links.map(([label,href])=><Link key={href} href={href} className="text-sm hover:underline underline-offset-4">{label} <ArrowUpRight aria-hidden="true" size={13} className="inline"/></Link>)}</div></section>)}</div><div className="mt-10 flex flex-wrap justify-between gap-3 border-t border-white/20 pt-5 text-xs text-[#d0dfd1]"><p>FunFarm 2.0 · AIT showcase edition</p><p>Sandbox payments · External listings are not bookable</p></div></div></footer>
}
