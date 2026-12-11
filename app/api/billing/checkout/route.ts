import { NextResponse } from "next/server";
import { getUser } from "@/lib/auth";
import { updateUser } from "@/lib/db";
import { getStripe, devBillingAllowed } from "@/lib/stripe";
import { priceEnvFor, isPaidPlan } from "@/lib/plans";
import { baseUrl } from "@/lib/http";
import type { Plan } from "@/lib/types";

export const runtime = "nodejs";

/** Start an upgrade. GET /api/billing/checkout?plan=premium
 *  - Stripe configured → hosted Checkout.
 *  - Not configured (dev) → immediately set the plan (so the flow is demoable). */
export async function GET(req: Request) {
  const base = baseUrl(req);
  const plan = new URL(req.url).searchParams.get("plan") as Plan | null;
  if (!plan || !isPaidPlan(plan)) {
    return NextResponse.redirect(`${base}/#pricing`);
  }

  const user = await getUser();
  // Subscriptions need a real account with an email — send visitors to sign up.
  if (!user || user.isGuest || !user.email) return NextResponse.redirect(`${base}/signup`);

  const stripe = getStripe();

  if (!stripe) {
    if (devBillingAllowed()) {
      await updateUser(user.id, { plan });
      return NextResponse.redirect(`${base}/app?upgraded=${plan}`);
    }
    return NextResponse.redirect(`${base}/app?billing=unavailable`);
  }

  const price = priceEnvFor(plan);
  if (!price) return NextResponse.redirect(`${base}/app?billing=misconfigured`);

  const session = await stripe.checkout.sessions.create({
    mode: "subscription",
    line_items: [{ price, quantity: 1 }],
    ...(user.stripeCustomerId
      ? { customer: user.stripeCustomerId }
      : { customer_email: user.email }),
    client_reference_id: user.id,
    metadata: { userId: user.id, plan },
    subscription_data: { metadata: { userId: user.id, plan } },
    allow_promotion_codes: true,
    success_url: `${base}/app?upgraded=${plan}`,
    cancel_url: `${base}/app?billing=cancelled`,
  });

  return NextResponse.redirect(session.url!, { status: 303 });
}
