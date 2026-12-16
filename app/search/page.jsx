import Link from 'next/link';
import Navbar from '@/components/navbar';
import Footer from '@/components/footer';
import PropertyCatalog from '@/components/property-catalog';
import {initialCatalog} from '@/lib/home-discovery.mjs';
export default async function SearchPage({searchParams}){const initial=initialCatalog(await searchParams);return <main><Navbar/><div className="pt-16"><div className="ff-shell pt-12"><Link href="/explore-live" className="ff-button ff-button-outline">Explore real farmhouses on Google Maps →</Link></div><PropertyCatalog key={JSON.stringify(initial)} initial={initial}/></div><Footer/></main>}
