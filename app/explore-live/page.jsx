import Navbar from '@/components/navbar';
import Footer from '@/components/footer';
import LiveDiscovery from '@/components/live-discovery';
import {initialDestination} from '@/lib/home-discovery.mjs';
export default async function Page({searchParams}){const query=await searchParams;const area=initialDestination(query?.area);return <main><Navbar/><div className="pt-20"><LiveDiscovery key={area} initialArea={area}/></div><Footer/></main>}
