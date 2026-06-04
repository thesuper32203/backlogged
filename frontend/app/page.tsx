import LandingNav from "@/components/landing/LandingNav";
import HeroSection from "@/components/landing/HeroSection";
import HowItWorksSection from "@/components/landing/HowItWorksSection";
import SampleTicketSection from "@/components/landing/SampleTicketSection";
import AudienceSection from "@/components/landing/AudienceSection";
import SectorOrbitSection from "@/components/landing/SectorOrbitSection";
import FinalCTASection from "@/components/landing/FinalCTASection";
import LandingFooter from "@/components/landing/LandingFooter";

export default function LandingPage() {
  return (
    <>
      <LandingNav isAuthenticated={false} />
      <main>
        <HeroSection />
        <HowItWorksSection />
        <SampleTicketSection />
        <AudienceSection />
        <SectorOrbitSection />
        <FinalCTASection />
      </main>
      <LandingFooter />
    </>
  );
}
