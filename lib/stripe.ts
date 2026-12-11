import Stripe from "stripe";

/**
 * Stripe client + config. Billing is optional: if STRIPE_SECRET_KEY is unset,
 * `getStripe()` returns null and the billing routes fall back to a dev-upgrade
 * path (see the checkout route). Set the keys to enable real subscriptions.
 */

let stripe: Stripe | null = null;

export function getStripe(): Stripe | null {
  if (!process.env.STRIPE_SECRET_KEY) return null;
  if (!stripe) stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
  return stripe;
}

export function stripeConfigured(): boolean {
  return !!process.env.STRIPE_SECRET_KEY;
}

/** Whether the dev-upgrade shortcut is allowed (no Stripe keys, non-prod or opt-in). */
export function devBillingAllowed(): boolean {
  return !stripeConfigured() && (process.env.NODE_ENV !== "production" || process.env.BILLING_DEV_MODE === "1");
}
