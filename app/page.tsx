import Navbar from "@/components/navbar";
import HeroSection from "@/components/home/hero-section";
import FeaturedFarmhouses from "@/components/home/featured-farmhouses";
import CategoriesSection from "@/components/home/categories-section";
import HowItWorks from "@/components/home/how-it-works";
import PopularCities from "@/components/home/popular-cities";
import CTASection from "@/components/home/cta-section";
import Footer from "@/components/footer";
import AIChatbot from "@/components/ai-chatbot";

export default function HomePage() {
  const preview=process.env.FUNFARM_RELEASE_MODE==='preview';
  return (
    <>
      <a href="#main-content" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-4 focus:z-[80] focus:bg-background focus:p-4">Skip to content</a>
      <Navbar preview={preview} />
      <main id="main-content">
        <HeroSection preview={preview} />
        {preview&&<aside id="release-status" className="mx-auto max-w-7xl px-4 py-4 text-sm text-muted-foreground lg:px-8"><strong>Read-only marketplace preview.</strong> No reservations are being accepted. Accounts, bookings, payments and AI messaging are unavailable.</aside>}
        <FeaturedFarmhouses preview={preview} />
        <CategoriesSection />
        <PopularCities />
        <HowItWorks preview={preview} />
        <CTASection preview={preview} />
      </main>
      <Footer preview={preview} />
      {!preview&&<AIChatbot />}
    </>
  );
}
