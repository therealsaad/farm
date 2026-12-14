import Navbar from '@/components/navbar';
import ConciergeWorkspace from '@/components/concierge-workspace';
import {initialLanguage} from '@/lib/home-discovery.mjs';
export default async function Page({searchParams}){const query=await searchParams;const language=initialLanguage(query?.lang);return <main><Navbar/><section className="mx-auto max-w-5xl px-5 pt-28 pb-16"><ConciergeWorkspace key={language} initialLang={language}/></section></main>}
