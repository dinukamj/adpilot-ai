import type { Plan } from "./types";

/**
 * Plan capabilities. The core gate: applying changes to a REAL ad account
 * (pausing campaigns, changing budgets) requires Premium. Everyone can analyze
 * and see proposals — you just can't push them live without Premium. Demo mode
 * is always fully interactive regardless of plan (it's fake data).
 */
export const PLAN_LABELS: Record<Plan, string> = {
  free: "Free",
  pro: "Pro",
  premium: "Premium",
};

/** Can this plan apply proposed changes to a live (non-demo) account? */
export function canApplyRealChanges(plan: Plan): boolean {
  return plan === "premium";
}

/** Price env var name for a paid plan (Stripe price IDs). */
export function priceEnvFor(plan: Plan): string | null {
  if (plan === "pro") return process.env.STRIPE_PRICE_PRO || null;
  if (plan === "premium") return process.env.STRIPE_PRICE_PREMIUM || null;
  return null;
}

export function isPaidPlan(plan: Plan): plan is "pro" | "premium" {
  return plan === "pro" || plan === "premium";
}
