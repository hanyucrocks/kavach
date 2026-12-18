/**
 * POST /measure (SPEC section 1; unchanged in plan v2). The body is numbers only.
 * Never log it: it carries a personId.
 */
import type { MeasureRequest, MeasureResponse } from "@/lib/api-types"

export class MeasureUnreachable extends Error {}

export async function postMeasure(req: MeasureRequest, signal?: AbortSignal): Promise<MeasureResponse> {
  const base = import.meta.env.VITE_API_URL as string | undefined
  if (!base) throw new MeasureUnreachable("VITE_API_URL is not set")
  let res: Response
  try {
    res = await fetch(`${base.replace(/\/+$/, "")}/measure`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(req),
      signal,
    })
  } catch (e) {
    throw new MeasureUnreachable(e instanceof Error ? e.message : "network error")
  }
  if (!res.ok) throw new MeasureUnreachable(`HTTP ${res.status}`)
  return (await res.json()) as MeasureResponse
}
