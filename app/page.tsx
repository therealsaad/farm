import LaunchPreview from '@/components/home/launch-preview';
import Link from 'next/link';
import {ArrowUpRight,AudioLines,CalendarCheck,MapPin,Images,Compass} from 'lucide-react';
import FernCharacter from '@/components/fern-character';
import RetreatExperience from '@/components/home/retreat-experience';
import ScrollStory from '@/components/home/scroll-story';
import Reveal from '@/components/motion/reveal';
import Navbar from '@/components/navbar';
import FeaturedFarmhouses from '@/components/home/featured-farmhouses';
import CinematicHero from '@/components/home/cinematic-hero';
import Footer from '@/components/footer';
const destinations=[
 {name:'Nashik',image:'/showcase/nashik-vineyards.svg',description:'Vineyard country and green escapes.'},
 {name:'Igatpuri',image:'/showcase/igatpuri-mist.svg',description:'Misty hills and peaceful retreats.'},
 {name:'Trimbakeshwar',image:'/showcase/trimbak-hills.svg',description:'Mountain landscapes and quiet weekends.'}
];
const languages=[['English','en','Find my getaway'],['हिन्दी','hi','अपनी पसंद की जगह खोजें'],['मराठी','mr','आवडीचे ठिकाण शोधा'],['Hinglish','hinglish','Mera getaway dhundo']];
export default function HomePage(){
 if(process.env.FUNFARM_RELEASE_MODE==='preview')return <LaunchPreview/>;
 return <><a href="#main-content" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-2 focus:z-[80] focus:bg-background focus:p-4">Skip to content</a><Navbar/><main id="main-content" className="pt-[72px]">
 <CinematicHero/>
 <section id="destinations" className="ff-shell py-16 sm:py-24"><div className="grid gap-4 md:grid-cols-2 md:items-end"><div><p className="ff-kicker text-muted-foreground">01 / Places to explore</p><h2 className="ff-display mt-4 text-[clamp(2.8rem,6vw,5rem)]">Somewhere<br/>worth slowing down.</h2></div><p className="max-w-md text-muted-foreground md:justify-self-end">Pick a destination to explore real Google Maps listings or check published FunFarm inventory. These original illustrations set the mood; they do not represent actual properties.</p></div>
 <div className="mt-9 grid gap-4 md:grid-cols-3">{destinations.map((d,i)=><Reveal key={d.name} index={i} as="article" className="ff-destination flex min-h-[360px] flex-col justify-end p-6"><img src={d.image} alt="" width="1600" height="1000" loading="lazy"/><p className="ff-kicker text-[#d4e4d4]">0{i+1} / Destination</p><h3 className="ff-display mt-2 text-4xl">{d.name}</h3><p className="mt-2 text-sm text-[#e0e9dd]">{d.description}</p><div className="mt-5 flex flex-wrap gap-3"><Link className="ff-button bg-[#f7f4eb] text-[#102d24]" href={'/explore-live?area='+encodeURIComponent(d.name)}>Live explore <ArrowUpRight size={15}/></Link><Link className="ff-button border-white/50 text-white" href={'/search?city='+encodeURIComponent(d.name)}>Find a stay</Link></div></Reveal>)}</div></section>
 <ScrollStory/>
 <RetreatExperience/>
 <section className="border-y bg-secondary/40"><FeaturedFarmhouses/></section>
 <Reveal as="section" className="ff-shell py-16 sm:py-24"><div className="grid overflow-hidden rounded-[2rem] bg-[#102d24] text-[#f7f4eb] md:grid-cols-[minmax(0,1.25fr)_minmax(0,.75fr)]"><div className="p-7 sm:p-12"><p className="ff-kicker text-[#b4d6b5]">02 / Your multilingual concierge</p><h2 className="ff-display mt-4 text-[clamp(2.5rem,5vw,4.8rem)]">A conversation.<br/>Not a checklist.</h2><p className="mt-5 max-w-md leading-relaxed text-[#d7e4d7]">Describe your destination, guests and budget. The local AI concierge uses inventory tools for grounded recommendations. Choose a language to open the voice-enabled assistant.</p><div className="mt-6 grid gap-2 sm:grid-cols-2">{languages.map(([label,lang,example])=><Link key={lang} href={'/ai-assistant?lang='+lang} className="rounded-xl border border-[#b4d6b5]/35 p-3 motion-safe:transition-colors hover:bg-white/10"><span className="flex items-center justify-between gap-2 font-medium">{label}<ArrowUpRight size={16}/></span><span className="mt-1 block text-xs text-[#d7e4d7]">{example}</span></Link>)}</div><p className="mt-4 text-xs text-[#d7e4d7]">Sign-in and local model configuration required; browser speech support varies. Mic starts only on your action.</p></div><div className="grid min-h-[280px] min-w-0 place-items-center overflow-hidden p-4 sm:p-8"><div className="relative grid aspect-square w-full max-w-52 place-items-center sm:max-w-64"><span aria-hidden="true" className="ff-orbit absolute inset-0 rounded-full border border-[#b4d6b5]/40"/><span aria-hidden="true" className="absolute inset-4 rounded-full border border-[#b4d6b5]/30"/><span aria-hidden="true" className="absolute inset-8 rounded-full bg-[#b4d6b5]/10"/><div className="relative w-full"><FernCharacter state="idle"/></div></div></div></div></Reveal>
 <section className="ff-shell pb-16 sm:pb-24"><p className="ff-kicker text-muted-foreground">03 / Explore with confidence</p><div className="mt-5 grid gap-4 md:grid-cols-2"><Link href="/explore-live" className="ff-card block p-7"><MapPin size={28} className="text-primary"/><h3 className="ff-display mt-4 text-3xl">Real-world discovery</h3><p className="mt-3 text-sm leading-relaxed text-muted-foreground">Google Maps photos, ratings and Street View when configured and available. External places are not bookable here; confirm rates with the property.</p><span className="mt-5 inline-flex items-center gap-2 font-medium"><Images size={18}/> Explore views <ArrowUpRight size={15}/></span></Link><Link href="/search" className="ff-card block p-7"><CalendarCheck size={28} className="text-primary"/><h3 className="ff-display mt-4 text-3xl">Managed inventory</h3><p className="mt-3 text-sm leading-relaxed text-muted-foreground">Published properties, stored rates and reservation checks. Showcase bookings and payments remain sandbox-only.</p><span className="mt-5 inline-flex items-center gap-2 font-medium"><Compass size={18}/> Find a stay <ArrowUpRight size={15}/></span></Link></div></section>
 </main><Footer/></>
}
