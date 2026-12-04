import Header from '@/components/Header';
import Hero from '@/components/Hero';
import FeatureStrip from '@/components/FeatureStrip';
import CountrySlider from '@/components/CountrySlider';
import InvestmentSection from '@/components/InvestmentSection';
import GlobalCTA from '@/components/GlobalCTA';
import Footer from '@/components/Footer';
import AssistantWidget from '@/components/AssistantWidget';

export default function HomePage() {
  return (
    <>
      <Header />
      <main>
        <Hero />
        <FeatureStrip />
        <CountrySlider />
        <InvestmentSection />
        <GlobalCTA />
      </main>
      <Footer />
      <AssistantWidget />
    </>
  );
}
