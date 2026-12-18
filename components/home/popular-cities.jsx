import Image from "next/image";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { MapPin, ArrowRight } from "lucide-react";
const popularCities=["Lonavala","Karjat","Alibaug","Igatpuri","Panchgani","Nashik"].map((name,i)=>({name,image:`/images/farmhouse-${i+1}.jpg`}));

export default function PopularCities() {
  return (
    <section id="destinations" className="py-20 bg-background">
      <div className="mx-auto max-w-7xl px-4 lg:px-8">
        <div className="flex items-end justify-between mb-10">
          <div>
            <h2 className="text-3xl font-bold tracking-tight text-foreground sm:text-4xl text-balance">
              Explore Destinations
            </h2>
            <p className="mt-2 text-muted-foreground">
              Browse by city. Photographs illustrate getaway styles, not verified listings in these locations.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
          {popularCities.map((city) => (
            <Link key={city.name} href={"/search?city="+encodeURIComponent(city.name)}>
              <div className="group relative aspect-[3/4] overflow-hidden rounded-xl cursor-pointer">
                <Image
                  src={city.image}
                  alt=""
                  fill
                  className="object-cover transition-transform duration-500 group-hover:scale-110"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />
                <div className="absolute bottom-3 left-3 right-3">
                  <h3 className="text-sm font-semibold text-white">
                    {city.name}
                  </h3>
                  <div className="flex items-center gap-1 mt-0.5">
                    <MapPin className="h-3 w-3 text-white/70" />
                    <span className="text-xs text-white/70">
                      Browse stays
                    </span>
                  </div>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
