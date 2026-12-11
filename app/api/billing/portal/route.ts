import { NextResponse } from "next/server";
import { getUser } from "@/lib/auth";
import { getStripe, devBillingAllowed } from "@/lib/stripe";
import { updateUser } from "@/lib/db";
import { baseUrl } from "@/lib/http";

export const runtime = "nodejs";

/** Manage subscription. With Stripe → hosted billing portal. In dev (no Stripe)
 *  → downgrade back to free so the gating flow can be re-tested. */
export async function GET(req: Request) {
  const base = baseUrl(req);
  const user = await getUser();
  if (!user) return NextResponse.redirect(`${base}/login`);

  const stripe = getStripe();
  if (!stripe) {
    if (devBillingAllowed()) {
      await updateUser(user.id, { plan: "free" });
      return NextResponse.redirect(`${base}/app?downgraded=1`);
    }
    return NextResponse.redirect(`${base}/app`);
  }

  if (!user.stripeCustomerId) return NextResponse.redirect(`${base}/app`);
  const session = await stripe.billingPortal.sessions.create({
    customer: user.stripeCustomerId,
    return_url: `${base}/app`,
  });
  return NextResponse.redirect(session.url, { status: 303 });
}
