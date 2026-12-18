// The Kavach landing page (PLAN-CHANGES row 44, expanded): what Kavach is, how its parts connect,
// who uses it and what is built. Every number on it is fictional demo data, labelled as such; no
// API is called. Feature statuses live in data/content.ts.
import { AdminDashboardPreview } from "./components/AdminDashboardPreview"
import { DifferentiatorsSection } from "./components/DifferentiatorsSection"
import { EcosystemDiagram } from "./components/EcosystemDiagram"
import { FeatureGrid } from "./components/FeatureGrid"
import { FinalCta } from "./components/FinalCta"
import { Footer } from "./components/Footer"
import { HeroSection } from "./components/HeroSection"
import { ImpactSection } from "./components/ImpactSection"
import { Navbar } from "./components/Navbar"
import { ProblemSection } from "./components/ProblemSection"
import { SafetySection } from "./components/SafetySection"
import { StakeholderSection } from "./components/StakeholderSection"
import { WorkflowTimeline } from "./components/WorkflowTimeline"

export function App() {
  return (
    <div className="landing min-h-dvh bg-ink-900">
      <a
        href="#problem"
        className="sr-only z-[60] rounded-full bg-snow px-4 py-2 font-semibold text-ink-900 focus:not-sr-only focus:fixed focus:top-20 focus:left-4"
      >
        Skip to content
      </a>
      <Navbar />
      <main>
        <HeroSection />
        <ProblemSection />
        <EcosystemDiagram />
        <FeatureGrid />
        <WorkflowTimeline />
        <StakeholderSection />
        <AdminDashboardPreview />
        <DifferentiatorsSection />
        <SafetySection />
        <ImpactSection />
        <FinalCta />
      </main>
      <Footer />
    </div>
  )
}
