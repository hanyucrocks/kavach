// The Kavach landing page (PLAN-CHANGES rows 44 and 50): what Kavach is, how it works and what is
// built. The hero reads tonight's real list from the API (live.ts); every other picture is
// fictional demo data, labelled as such. Feature statuses live in data/content.ts.
import { AdminDashboardPreview } from "./components/AdminDashboardPreview"
import { BreathCountShowcase } from "./components/BreathCountShowcase"
import { FeatureGrid } from "./components/FeatureGrid"
import { FinalCta } from "./components/FinalCta"
import { Footer } from "./components/Footer"
import { HeroSection } from "./components/HeroSection"
import { Navbar } from "./components/Navbar"
import { SafetySection } from "./components/SafetySection"
import { Container, Section } from "./components/ui"
import { WorkflowTimeline } from "./components/WorkflowTimeline"

export function App() {
  return (
    <div className="landing min-h-dvh bg-ink-900">
      <a
        href="#breath"
        className="sr-only z-[60] rounded-full bg-snow px-4 py-2 font-semibold text-ink-900 focus:not-sr-only focus:fixed focus:top-20 focus:left-4"
      >
        Skip to content
      </a>
      <Navbar />
      <main>
        <HeroSection />
        <Section tone="light" className="py-16 sm:py-24">
          <Container>
            <BreathCountShowcase />
          </Container>
        </Section>
        <FeatureGrid />
        <WorkflowTimeline />
        <AdminDashboardPreview />
        <SafetySection />
        <FinalCta />
      </main>
      <Footer />
    </div>
  )
}
