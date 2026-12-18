import Link from 'next/link';
import Navbar from '@/components/navbar';
import Footer from '@/components/footer';
import PropertyCatalog from '@/components/property-catalog';
import {initialCatalog} from '@/lib/home-discovery.mjs';
export default async function SearchPage({searchParams}){const initial=initialCatalog(await searchParams);const preview=process.env.FUNFARM_RELEASE_MODE==='preview';return <main><Navbar preview={preview}/><div className="pt-16"><div className="ff-shell pt-12">{preview?<p className="text-sm text-muted-foreground">Read-only marketplace preview. No reservations are being accepted.</p>:<Link href="/explore-live" className="ff-button ff-button-outline">Explore real farmhouses on Google Maps →</Link>}</div><PropertyCatalog key={JSON.stringify(initial)} initial={initial} preview={preview}/></div><Footer preview={preview}/></main>}
