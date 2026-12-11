import { NextResponse } from "next/server";
import type Stripe from "stripe";
import { getStripe } from "@/lib/stripe";
import { updateUser, getUserByStripeCustomerId } from "@/lib/db";
import type { Plan } from "@/lib/types";

export const runtime = "nodejs";

/** Stripe webhook — keeps the user's plan in sync with their subscription. */
export async function POST(req: Request) {
  const stripe = getStripe();
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!stripe || !secret) return NextResponse.json({ error: "stripe_not_configured" }, { status: 400 });

  const sig = req.headers.get("stripe-signature");
  const raw = await req.text(); // raw body required for signature verification
  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(raw, sig || "", secret);
  } catch (err) {
    return NextResponse.json({ error: `signature: ${(err as Error).message}` }, { status: 400 });
  }

  try {
    switch (event.type) {
      case "checkout.session.completed": {
        const s = event.data.object as Stripe.Checkout.Session;
        const userId = s.metadata?.userId || (s.client_reference_id ?? undefined);
        const plan = (s.metadata?.plan as Plan) || "premium";
        if (userId) {
          await updateUser(userId, {
            plan,
            stripeCustomerId: (s.customer as string) ?? null,
            stripeSubscriptionId: (s.subscription as string) ?? null,
          });
        }
        break;
      }
      case "customer.subscription.deleted": {
        const sub = event.data.object as Stripe.Subscription;
        const user = await getUserByStripeCustomerId(sub.customer as string);
        if (user) await updateUser(user.id, { plan: "free", stripeSubscriptionId: null });
        break;
      }
      case "customer.subscription.updated": {
        const sub = event.data.object as Stripe.Subscription;
        const user = await getUserByStripeCustomerId(sub.customer as string);
        // Downgrade to free if the subscription is no longer active.
        if (user && !["active", "trialing", "past_due"].includes(sub.status)) {
          await updateUser(user.id, { plan: "free" });
        }
        break;
      }
    }
  } catch (err) {
    return NextResponse.json({ error: (err as Error).message }, { status: 500 });
  }

  return NextResponse.json({ received: true });
}
