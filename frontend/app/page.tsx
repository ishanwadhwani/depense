import Hero from "@/components/landing/Hero";
import { Faq, Features, FinalCta, HowItWorks, Pricing } from "@/components/landing/Sections";

export default function HomePage() {
  return (
    <>
      <Hero />
      <HowItWorks />
      <Features />
      <Pricing />
      <Faq />
      <FinalCta />
    </>
  );
}
