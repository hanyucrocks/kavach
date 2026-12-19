import { Component, type ReactNode } from "react"

/** A screen that crashes says so and offers the way back, instead of a blank page. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  render() {
    if (!this.state.failed) return this.props.children
    return (
      <div role="alert" className="space-y-4 px-4 pt-10 text-center">
        <p className="hindi text-lg font-semibold">यह स्क्रीन नहीं खुली</p>
        <p className="text-sm text-muted-foreground">This screen didn't open. Saved visits are safe on the phone.</p>
        <a href="#/" className="inline-flex h-14 items-center rounded-xl bg-primary px-6 font-semibold text-primary-foreground">
          <span className="hindi">सूची पर वापस</span>&nbsp;· Back to the list
        </a>
      </div>
    )
  }
}
