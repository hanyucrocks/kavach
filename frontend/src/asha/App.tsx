import { CloudUpload, Siren } from "lucide-react"
import { useEffect, useLayoutEffect } from "react"
import { Link, Redirect, Route, Router, Switch, useLocation } from "wouter"
import { useHashLocation } from "wouter/use-hash-location"

import { DemoBanner } from "@/components/DemoBanner"
import { ErrorBoundary } from "@/components/ErrorBoundary"
import { KavachMark } from "@/components/KavachMark"
import { startOutbox, usePendingCount } from "@/lib/outbox"
import { Emergency, EmergencyFromVisit, EmergencyStart } from "./screens/Emergency"
import { Measure } from "./screens/Measure"
import { Result } from "./screens/Result"
import { WatchList } from "./screens/WatchList"

// Hash routing: works offline as a PWA and on Amplify without rewrite rules.
export function App() {
  useEffect(startOutbox, [])
  return (
    <Router hook={useHashLocation}>
      <Shell />
    </Router>
  )
}

function Shell() {
  const [location] = useLocation()
  const inEmergency = location.startsWith("/emergency")

  // Every screen opens at its top. Without this the watch list's scroll position carries over, and
  // Measure opens past the patient's name and the emergency signs.
  // Braces on purpose: scrollTo returns a promise in new Chrome, and React would call it as a cleanup.
  useLayoutEffect(() => {
    window.scrollTo(0, 0)
  }, [location])

  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col">
      <DemoBanner />
      {!inEmergency && <Header />}
      <main className={inEmergency ? "flex flex-1 flex-col" : "flex-1 pb-28"}>
        <ErrorBoundary key={location}>
          <Switch>
            <Route path="/" component={WatchList} />
            <Route path="/measure/:personId" component={Measure} />
            <Route path="/result/:visitId" component={Result} />
            <Route path="/emergency" component={EmergencyStart} />
            <Route path="/emergency/visit/:visitId" component={EmergencyFromVisit} />
            <Route path="/emergency/e/:id" component={Emergency} />
            <Route>
              <Redirect to="/" />
            </Route>
          </Switch>
        </ErrorBoundary>
      </main>
      {!inEmergency && <EmergencyBar />}
    </div>
  )
}

function Header() {
  const pending = usePendingCount()
  return (
    <header className="text-frost">
      <div className="lamp-header px-5 py-4">
        <Link href="/" className="flex items-center gap-3">
          <KavachMark className="size-11" />
          <div className="leading-tight">
            <div className="flex items-baseline gap-2">
              <span className="hindi text-2xl font-bold">कवच</span>
              <span className="font-display text-2xl font-semibold text-frost/90">Kavach</span>
            </div>
            <p className="text-xs text-frost/80">ASHA · Rampur village (demo)</p>
          </div>
        </Link>
        {pending > 0 && (
          <p role="status" className="mt-3 flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs text-frost">
            <CloudUpload className="size-4" aria-hidden="true" />
            <span className="hindi">{pending} जाँच भेजनी बाकी</span> · {pending} waiting to send
          </p>
        )}
      </div>
      <div className="painted-band" aria-hidden="true" />
    </header>
  )
}

/** Always on screen (plan section 9): the call comes first. */
function EmergencyBar() {
  return (
    <div className="fixed inset-x-0 bottom-0 z-20 mx-auto max-w-md rounded-t-3xl border-t border-white/12 bg-navy-deep/55 px-4 pt-3 backdrop-blur-md pb-[max(1rem,env(safe-area-inset-bottom))]">
      <Link
        href="/emergency"
        className="flex h-14 items-center justify-center gap-2.5 rounded-2xl bg-triage-emergency text-lg font-bold text-white shadow-lg shadow-black/30 ring-1 ring-white/20 transition active:scale-[0.98]"
      >
        <Siren className="size-6" aria-hidden="true" />
        <span className="hindi">आपातकाल</span>
        <span className="font-semibold opacity-90">· Emergency</span>
      </Link>
    </div>
  )
}
