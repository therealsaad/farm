import Navbar from "@/components/navbar";
import FeaturedFarmhouses from "@/components/home/featured-farmhouses";
import Footer from "@/components/footer";
import AIChatbot from "@/components/ai-chatbot";

export default function HomePage() {
  return (
    <main>
      <Navbar />
      <section className="mx-auto max-w-7xl px-5 pt-32 pb-10"><h1 className="text-5xl font-semibold">Find your next private getaway.</h1><p className="mt-5 text-lg text-muted-foreground">Discover published farmhouse and villa listings.</p></section>
      <FeaturedFarmhouses />
      <Footer />
      <AIChatbot />
    </main>
  );
}
