import Navbar from '@/components/navbar';
import Link from 'next/link';
export default function Page(){return <main><Navbar/><section className="mx-auto max-w-3xl px-5 pt-28 pb-16"><h1 className="text-3xl font-semibold">FunFarm concierge</h1><p className="my-4">The AI concierge is not connected yet. You can browse live property listings meanwhile.</p><Link href="/search" className="underline">Explore properties</Link></section></main>}
