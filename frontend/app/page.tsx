import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/session";
import LandingNav from "@/components/landing/LandingNav";
import HeroSection from "@/components/landing/HeroSection";
import HowItWorksSection from "@/components/landing/HowItWorksSection";
import SampleTicketSection from "@/components/landing/SampleTicketSection";
import AudienceSection from "@/components/landing/AudienceSection";
import FinalCTASection from "@/components/landing/FinalCTASection";
import LandingFooter from "@/components/landing/LandingFooter";

export default async function LandingPage() {
  const user = await getSessionUser();
  if (user) redirect("/app/dashboard");

  return (
    <>
      <LandingNav isAuthenticated={false} />
      <main>
        <HeroSection />
        <HowItWorksSection />
        <SampleTicketSection />
        <AudienceSection />
        <FinalCTASection />
      </main>
      <LandingFooter />
    </>
  );
}
