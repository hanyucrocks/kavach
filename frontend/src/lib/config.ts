/** API base URL: the SAM stack output ApiUrl, set in frontend/.env.local. Empty means "not set up yet". */
export const API_URL = (import.meta.env.VITE_API_URL ?? "").replace(/\/+$/, "")

/**
 * The ASHA using this phone. There is no login yet (decision D1, PLAN-CHANGES row 34):
 * the demo ASHA from the seed data.
 */
export const ASHA_ID = import.meta.env.VITE_ASHA_ID || "S-ASHA-01"

/** The ASHA's state, for the helpline numbers (102 is 104 in Rajasthan). The seed data's state by default. */
export const ASHA_STATE = import.meta.env.VITE_ASHA_STATE || "Uttar Pradesh"

/**
 * Demo mode only: the number the emergency buttons really dial, a team phone. Set it in
 * frontend/.env.local, never in the repo. Unset, demo buttons record the call but dial nothing.
 */
export const DEMO_DIAL = (import.meta.env.VITE_DEMO_DIAL ?? "").replace(/[^\d+]/g, "")

/** The ASHA's village, for her register and watch list. The seed data's demo village by default. */
export const ASHA_VILLAGE = import.meta.env.VITE_ASHA_VILLAGE || "DEMO-RAMPUR"

/** The block the block view covers: the seed data's demo block by default. */
export const BLOCK_ID = import.meta.env.VITE_BLOCK_ID || "DEMO-BLOCK"
