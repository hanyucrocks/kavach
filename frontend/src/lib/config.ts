/** API base URL: the SAM stack output ApiUrl, set in frontend/.env.local. Empty means "not set up yet". */
export const API_URL = (import.meta.env.VITE_API_URL ?? "").replace(/\/+$/, "")

/**
 * The ASHA using this phone. There is no login yet (decision D1, PLAN-CHANGES row 34):
 * the demo ASHA from the seed data.
 */
export const ASHA_ID = import.meta.env.VITE_ASHA_ID || "S-ASHA-01"
