import Image from "next/image";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Search, Leaf, TrendingUp } from "lucide-react";
import { DESTINATIONS } from "@/lib/home-discovery.mjs";

const tags=[["Lonavala","city=Lonavala"],["With Pool","amenity=pool"],["Pet Friendly","amenity=pet_friendly"],["Under ₹10K/hr","price=10000"]];

export default function HeroSection({preview=false}) {
  return (
    <section className="relative min-h-[90vh] flex items-center overflow-hidden bg-[#12291e]">
      <div className="absolute inset-0">
        <Image src="/images/hero-farmhouse.jpg" alt="Farmhouse garden and pool, illustrative photograph" fill className="object-cover" priority />
        <div className="absolute inset-0 bg-gradient-to-r from-black/80 via-black/50 to-transparent" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-black/20" />
      </div>
      <div className="relative z-10 mx-auto w-full max-w-7xl px-4 py-28 lg:px-8">
        <div className="max-w-2xl">
          <Badge className="mb-6 bg-primary/90 text-primary-foreground border-none px-3 py-1 text-xs font-medium backdrop-blur-sm"><Leaf className="mr-1.5 h-3 w-3" />Farmhouse Discovery</Badge>
          <h1 className="text-4xl font-bold leading-tight tracking-tight text-white sm:text-5xl lg:text-6xl"><span className="text-balance">Your Perfect Farmhouse Getaway Awaits</span></h1>
          <p className="mt-5 max-w-lg text-base leading-relaxed text-white/80 sm:text-lg">Discover published farmhouse and villa listings, explore amenities and find your next getaway.</p>
          <div className="mt-8 w-full max-w-xl">
            <form action="/search" method="get" aria-label="Search FunFarm inventory" className="rounded-2xl border border-white/20 bg-white/10 p-2 backdrop-blur-md">
              <div className="flex flex-col gap-2 sm:flex-row">
                <div className="relative flex-1 min-w-0">
                  <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/60"/>
                  <Input name="q" aria-label="Search by name or city" placeholder="Search by property or city..." maxLength={80} className="w-full border-none bg-transparent pl-10 text-white placeholder:text-white/60 focus-visible:ring-0"/>
                </div>
                <Button type="submit" className="w-full gap-2 rounded-xl sm:w-auto"><Search className="h-4 w-4"/>Find a stay</Button>
              </div>
              <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-3">
                <label className="text-xs text-white/90">Destination<select name="city" defaultValue="" className="mt-1 block w-full rounded-md bg-card p-2 text-sm text-foreground"><option value="">All destinations</option>{[...new Set([...DESTINATIONS,"Lonavala","Karjat","Alibaug","Panchgani"])].map(d=><option key={d}>{d}</option>)}</select></label>
                <label className="text-xs text-white/90">Guests<Input name="guests" type="number" min="1" max="1000" placeholder="Any" className="mt-1 bg-card text-foreground"/></label>
                <label className="text-xs text-white/90">Max ₹ / hour<Input name="price" inputMode="decimal" placeholder="Any budget" className="mt-1 bg-card text-foreground"/></label>
              </div>
            </form>
            <div className="mt-4 flex flex-wrap gap-2">{tags.map(([label,query])=><Link href={"/search?"+query} key={label}><Badge variant="secondary" className="cursor-pointer border-white/20 bg-white/15 text-white backdrop-blur-sm hover:bg-white/25"><TrendingUp className="mr-1 h-3 w-3"/>{label}</Badge></Link>)}</div>
          </div>
          <p className="mt-6 text-xs text-white/75">{preview?"Read-only browsing · bookings unavailable":"Published inventory · check availability on each property"}</p>
        </div>
      </div>
    </section>
  );
}
