import Link from 'next/link';
import Navbar from '@/components/navbar';
import Footer from '@/components/footer';
import PropertyCatalog from '@/components/property-catalog';
export default function SearchPage(){return <main><Navbar/><div className="pt-16"><div className="mx-auto max-w-7xl px-5 pt-12"><Link href="/explore-live" className="inline-flex rounded-full border px-5 py-3 font-medium motion-safe:transition-colors hover:bg-muted">Explore real farmhouses on Google Maps →</Link></div><PropertyCatalog/></div><Footer/></main>}
