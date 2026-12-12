import { HeroSection } from "@/components/home/hero-section";
import { ExamTracksSection } from "@/components/home/exam-tracks-section";
import { SubjectPracticeSection } from "@/components/home/subject-practice-section";
import { PlatformFeaturesSection } from "@/components/home/platform-features-section";
import { HowItWorksSection } from "@/components/home/how-it-works-section";
import { FaqSection } from "@/components/home/faq-section";

export default function HomePage() {
  return (
    <>
      <HeroSection />
      <ExamTracksSection />
      <SubjectPracticeSection />
      <PlatformFeaturesSection />
      <HowItWorksSection />
      <FaqSection />
    </>
  );
}

