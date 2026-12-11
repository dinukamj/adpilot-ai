import Link from "next/link";

export default function Landing() {
  return (
    <div className="relative">
      <Nav />
      <Hero />
      <Platforms />
      <Features />
      <HowItWorks />
      <TrustBand />
      <Testimonials />
      <Pricing />
      <FAQ />
      <FinalCta />
      <Footer />
    </div>
  );
}

/* ---------------- Nav ---------------- */
function Nav() {
  return (
    <header className="sticky top-0 z-40 border-b border-ink-700/50 bg-ink-950/70 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
        <Link href="/" className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent/15 text-accent glow">◈</span>
          <span className="font-semibold text-slate-100">AdPilot</span>
        </Link>
        <nav className="hidden items-center gap-7 text-sm text-slate-400 md:flex">
          <a href="#features" className="hover:text-slate-100">Features</a>
          <a href="#how" className="hover:text-slate-100">How it works</a>
          <a href="#pricing" className="hover:text-slate-100">Pricing</a>
          <a href="#faq" className="hover:text-slate-100">FAQ</a>
        </nav>
        <div className="flex items-center gap-2">
          <Link href="/login" className="hidden text-sm text-slate-400 hover:text-slate-100 sm:inline">Log in</Link>
          <a href="/api/meta/demo" className="btn-ghost hidden sm:inline-flex">Try the demo</a>
          <Link href="/signup" className="btn-primary">Start free</Link>
        </div>
      </div>
    </header>
  );
}

/* ---------------- Hero ---------------- */
function Hero() {
  return (
    <section className="relative overflow-hidden">
      <div className="grid-bg pointer-events-none absolute inset-0" />
      <div className="mx-auto max-w-6xl px-4 pb-16 pt-20 text-center sm:pt-28">
        <div className="fade-up">
          <span className="chip mx-auto">
            <span className="h-1.5 w-1.5 rounded-full bg-accent" /> Claude-native marketing analytics
          </span>
        </div>
        <h1 className="fade-up mx-auto mt-6 max-w-3xl text-4xl font-semibold leading-tight tracking-tight text-slate-50 sm:text-6xl" style={{ animationDelay: "0.05s" }}>
          Ask your ad data anything.{" "}
          <span className="bg-gradient-to-r from-accent to-emerald-300 bg-clip-text text-transparent">In plain English.</span>
        </h1>
        <p className="fade-up mx-auto mt-5 max-w-2xl text-lg text-slate-400" style={{ animationDelay: "0.1s" }}>
          Connect your marketing accounts to Claude and get real answers, surface wasted spend, and act on it — without leaving the chat. Every change is proposed, previewed, and approved by you.
        </p>
        <div className="fade-up mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row" style={{ animationDelay: "0.15s" }}>
          <a href="/api/meta/demo" className="btn-primary px-6 py-3 text-base">Try the demo — no signup</a>
          <Link href="/app" className="btn-ghost px-6 py-3 text-base">Open the app →</Link>
        </div>
        <p className="fade-up mt-4 text-xs text-slate-500" style={{ animationDelay: "0.2s" }}>
          7-day free trial · no credit card · 14-day money-back guarantee
        </p>

        <div className="fade-up mx-auto mt-14 max-w-3xl" style={{ animationDelay: "0.25s" }}>
          <ChatPreview />
        </div>
      </div>
    </section>
  );
}

function ChatPreview() {
  return (
    <div className="card glow overflow-hidden text-left">
      <div className="flex items-center gap-2 border-b border-ink-600/60 px-4 py-2.5">
        <span className="h-2.5 w-2.5 rounded-full bg-danger/70" />
        <span className="h-2.5 w-2.5 rounded-full bg-warn/70" />
        <span className="h-2.5 w-2.5 rounded-full bg-accent/70" />
        <span className="ml-2 text-xs text-slate-500">AdPilot · Acme Growth</span>
      </div>
      <div className="space-y-3 p-5">
        <div className="flex justify-end">
          <div className="rounded-2xl bg-accent px-4 py-2.5 text-sm text-ink-950">Where am I wasting spend this month?</div>
        </div>
        <div className="flex justify-start">
          <div className="max-w-[85%] rounded-2xl border border-ink-600/60 bg-ink-900/60 px-4 py-3 text-sm text-slate-200">
            I found <b>3 campaigns</b> burning ~<b>$415</b> with little to show for it in the last 30 days:
            <ul className="mt-2 space-y-1 text-slate-400">
              <li>• Brand Awareness – Video Views — $180, <span className="text-danger">0 conversions</span></li>
              <li>• Test – Interest Stacking — $140, <span className="text-danger">0 conversions</span></li>
              <li>• Old Promo – Summer Sale — $95, CPA 2× account average</li>
            </ul>
            I&apos;ve proposed pausing them — approve below.
          </div>
        </div>
        <div className="rounded-2xl border border-warn/40 bg-warn/5 p-3">
          <div className="text-xs font-semibold uppercase tracking-wide text-warn">⚠ Proposed change · approval required</div>
          <div className="mt-1 text-sm text-slate-100">Pause &ldquo;Brand Awareness – Video Views&rdquo;</div>
          <div className="mt-2 flex gap-2">
            <span className="btn-primary h-8 px-3 text-xs">Approve &amp; apply</span>
            <span className="btn-ghost h-8 px-3 text-xs">Reject</span>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ---------------- Platforms ---------------- */
function Platforms() {
  const items = [
    { name: "Meta Ads", live: true },
    { name: "Google Ads", live: false },
    { name: "GA4", live: false },
    { name: "Search Console", live: false },
    { name: "Stripe", live: false },
  ];
  return (
    <section className="border-y border-ink-700/40 bg-ink-900/30">
      <div className="mx-auto max-w-6xl px-4 py-10 text-center">
        <p className="text-sm text-slate-500">Connect an account in ~60 seconds with OAuth</p>
        <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
          {items.map((p) => (
            <span key={p.name} className="chip">
              {p.name}
              {p.live ? (
                <span className="rounded-full bg-accent/15 px-1.5 py-0.5 text-[10px] font-semibold text-accent">LIVE</span>
              ) : (
                <span className="rounded-full bg-ink-700 px-1.5 py-0.5 text-[10px] text-slate-500">SOON</span>
              )}
            </span>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ---------------- Features ---------------- */
function Features() {
  const features = [
    { icon: "⚡", title: "Live data, no dashboards", body: "Pulls real numbers from your ad accounts on every question. No exports, no switching tabs, no stale reports." },
    { icon: "💬", title: "Plain-English queries", body: "Ask the way you think — “what's my best ROAS this week?” — and get an answer, not a pivot table." },
    { icon: "🔎", title: "Find wasted spend in minutes", body: "AdPilot scans for high-spend, low-conversion campaigns and cost-per-result outliers automatically." },
    { icon: "✅", title: "Approval workflow", body: "The AI can pause campaigns and adjust budgets — but only proposes them. Nothing runs until you approve.", accent: true },
    { icon: "↩", title: "Full audit trail + undo", body: "Every proposed and applied change is logged with a timestamp and a one-click undo. No black boxes.", accent: true },
    { icon: "📈", title: "Cross-platform ROI", body: "Tie ad spend to real revenue (Stripe) so you optimize for money made, not just clicks. (Coming soon)" },
    { icon: "🛰", title: "24/7 monitoring agents", body: "Get pinged when spend spikes or CPA blows out — instead of finding out at month-end. (Coming soon)" },
    { icon: "🏢", title: "Multi-account for agencies", body: "Manage 20+ client accounts from one place, with white-labeled, shareable reports. (Coming soon)" },
  ];
  return (
    <section id="features" className="mx-auto max-w-6xl px-4 py-20">
      <SectionHead
        eyebrow="Features"
        title="Everything a marketing analyst does — in a chat"
        sub="The insights of a dashboard, the judgement of an analyst, and a hard safety rail around anything that touches live spend."
      />
      <div className="mt-12 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {features.map((f) => (
          <div key={f.title} className={`card p-5 ${f.accent ? "border-accent/30" : ""}`}>
            <div className={`text-2xl ${f.accent ? "text-accent" : ""}`}>{f.icon}</div>
            <h3 className="mt-3 font-semibold text-slate-100">{f.title}</h3>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-400">{f.body}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

/* ---------------- How it works ---------------- */
function HowItWorks() {
  const steps = [
    { n: "1", title: "Connect", body: "Link your Meta Ads account with OAuth. Your token stays server-side — the AI only ever gets read + propose tools." },
    { n: "2", title: "Ask", body: "Ask anything about performance, spend, or ROI. AdPilot fetches live data and answers with real numbers." },
    { n: "3", title: "Approve", body: "When it suggests a change, you see a dry-run preview. Approve to apply, undo any time. Everything is logged." },
  ];
  return (
    <section id="how" className="border-y border-ink-700/40 bg-ink-900/30">
      <div className="mx-auto max-w-6xl px-4 py-20">
        <SectionHead eyebrow="How it works" title="From connected to in control in three steps" />
        <div className="mt-12 grid grid-cols-1 gap-5 md:grid-cols-3">
          {steps.map((s) => (
            <div key={s.n} className="card p-6">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent/15 text-lg font-bold text-accent glow">{s.n}</div>
              <h3 className="mt-4 text-lg font-semibold text-slate-100">{s.title}</h3>
              <p className="mt-1.5 text-sm text-slate-400">{s.body}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ---------------- Trust band ---------------- */
function TrustBand() {
  const points = [
    ["Dry-run first", "See exactly what will change before anything happens."],
    ["You approve", "The AI never moves spend on its own — a human clicks Approve."],
    ["One-click undo", "Before-state is captured, so any change reverts instantly."],
    ["Full audit log", "Every proposal and action, timestamped and searchable."],
  ];
  return (
    <section className="mx-auto max-w-6xl px-4 py-20">
      <div className="card glow relative overflow-hidden p-8 sm:p-12">
        <div className="grid-bg pointer-events-none absolute inset-0 opacity-40" />
        <div className="relative">
          <h2 className="max-w-2xl text-3xl font-semibold tracking-tight text-slate-50">
            AI that never spends behind your back.
          </h2>
          <p className="mt-3 max-w-2xl text-slate-400">
            The thing that stops teams from letting an AI touch live campaigns is trust. AdPilot is built around it: write actions are proposals, not autopilot.
          </p>
          <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {points.map(([t, b]) => (
              <div key={t} className="rounded-xl border border-ink-600/60 bg-ink-900/50 p-4">
                <div className="flex items-center gap-2 text-accent">
                  <span>✔</span>
                  <span className="font-semibold text-slate-100">{t}</span>
                </div>
                <p className="mt-1.5 text-sm text-slate-400">{b}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

/* ---------------- Testimonials ---------------- */
function Testimonials() {
  // Placeholder social proof — replace with real quotes before launch.
  const quotes = [
    { q: "Found $2,300/mo of dead spend in the first ten minutes. I didn't have to open a single dashboard.", a: "Performance marketer, DTC brand" },
    { q: "The approval step is what sold my clients. The AI suggests, we approve — nobody's scared of it touching live budgets.", a: "Founder, 12-person agency" },
    { q: "It's the first ‘AI for ads’ tool I trust, because I can undo anything and see exactly what it did.", a: "Head of Growth, SaaS" },
  ];
  return (
    <section className="border-y border-ink-700/40 bg-ink-900/30">
      <div className="mx-auto max-w-6xl px-4 py-20">
        <SectionHead eyebrow="Loved by operators" title="Built for the people who own the ad budget" />
        <div className="mt-12 grid grid-cols-1 gap-5 md:grid-cols-3">
          {quotes.map((t) => (
            <figure key={t.a} className="card p-6">
              <div className="text-accent">★★★★★</div>
              <blockquote className="mt-3 text-sm leading-relaxed text-slate-200">“{t.q}”</blockquote>
              <figcaption className="mt-4 text-xs text-slate-500">— {t.a}</figcaption>
            </figure>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ---------------- Pricing ---------------- */
function Pricing() {
  return (
    <section id="pricing" className="mx-auto max-w-6xl px-4 py-20">
      <SectionHead
        eyebrow="Pricing"
        title="Simple pricing. Cancel anytime."
        sub="Start on a 7-day free trial — no credit card. Every plan includes a 14-day money-back guarantee."
      />
      <div className="mx-auto mt-12 grid max-w-4xl grid-cols-1 gap-6 md:grid-cols-2">
        <PlanCard
          name="Pro"
          was="$49"
          price="$25"
          tagline="For founders and in-house marketers who want answers."
          features={[
            "Live analytics & reporting",
            "Plain-English queries, unlimited",
            "Find wasted spend & ROI analysis",
            "Keyword & audience research",
            "1 ad account",
          ]}
          cta="Start free trial"
        />
        <PlanCard
          name="Premium"
          was="$199"
          price="$99"
          tagline="For teams and agencies that want to act, not just look."
          highlight
          features={[
            "Everything in Pro",
            "Campaign management (pause / adjust budgets)",
            "Approval workflow, audit trail & undo",
            "24/7 monitoring agents",
            "Multi-account (20+) + white-label reports",
          ]}
          cta="Start free trial"
        />
      </div>
    </section>
  );
}

function PlanCard({
  name,
  was,
  price,
  tagline,
  features,
  cta,
  highlight,
}: {
  name: string;
  was: string;
  price: string;
  tagline: string;
  features: string[];
  cta: string;
  highlight?: boolean;
}) {
  return (
    <div className={`card relative p-7 ${highlight ? "border-accent/40 glow" : ""}`}>
      {highlight && (
        <span className="absolute -top-3 right-6 rounded-full bg-accent px-3 py-0.5 text-xs font-semibold text-ink-950">
          Most popular
        </span>
      )}
      <h3 className="text-lg font-semibold text-slate-100">{name}</h3>
      <p className="mt-1 text-sm text-slate-400">{tagline}</p>
      <div className="mt-5 flex items-end gap-2">
        <span className="text-4xl font-semibold text-slate-50">{price}</span>
        <span className="pb-1 text-sm text-slate-500 line-through">{was}</span>
        <span className="pb-1 text-sm text-slate-500">/mo</span>
      </div>
      <ul className="mt-6 space-y-2.5 text-sm text-slate-300">
        {features.map((f) => (
          <li key={f} className="flex items-start gap-2">
            <span className="mt-0.5 text-accent">✔</span>
            <span>{f}</span>
          </li>
        ))}
      </ul>
      <a
        href={`/api/billing/checkout?plan=${name.toLowerCase()}`}
        className={`mt-7 w-full ${highlight ? "btn-primary" : "btn-ghost"}`}
      >
        {cta}
      </a>
    </div>
  );
}

/* ---------------- FAQ ---------------- */
function FAQ() {
  const faqs = [
    ["Can the AI change my campaigns on its own?", "No. Anything that touches live spend — pausing a campaign, changing a budget — is a proposal. It only happens after you click Approve, and you can undo it in one click."],
    ["Which platforms are supported?", "Meta (Facebook/Instagram) Ads is live today. Google Ads, GA4, Search Console, and Stripe are on the roadmap so you can tie ad spend to real revenue across platforms."],
    ["Is my data safe?", "Your OAuth token stays server-side. The AI is only given read tools and propose tools — it never receives your credentials and can't move spend by itself, even under prompt injection."],
    ["Do I need a credit card to try it?", "No. Start on a 7-day free trial with no card, or click “Try the demo” to explore a sample account instantly with no signup at all."],
    ["What's the difference between Pro and Premium?", "Pro is read-only analytics, reporting, and research. Premium adds the ability to act — campaign management with the approval workflow, monitoring agents, and multi-account for agencies."],
    ["Can I cancel anytime?", "Yes. Cancel whenever you like, and there's a 14-day money-back guarantee on every plan."],
  ];
  return (
    <section id="faq" className="border-t border-ink-700/40 bg-ink-900/30">
      <div className="mx-auto max-w-3xl px-4 py-20">
        <SectionHead eyebrow="FAQ" title="Questions, answered" />
        <div className="mt-10 divide-y divide-ink-600/50">
          {faqs.map(([q, a]) => (
            <details key={q} className="faq">
              <summary className="text-base font-medium">
                {q}
                <span className="chev text-slate-500 transition-transform">▾</span>
              </summary>
              <p className="pb-4 text-sm leading-relaxed text-slate-400">{a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ---------------- Final CTA ---------------- */
function FinalCta() {
  return (
    <section className="mx-auto max-w-6xl px-4 py-24 text-center">
      <h2 className="mx-auto max-w-2xl text-3xl font-semibold tracking-tight text-slate-50 sm:text-4xl">
        Stop guessing where your ad budget goes.
      </h2>
      <p className="mx-auto mt-3 max-w-xl text-slate-400">
        Connect an account and ask your first question in under a minute — or explore the demo with zero setup.
      </p>
      <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
        <a href="/api/meta/demo" className="btn-primary px-6 py-3 text-base">Try the demo</a>
        <Link href="/app" className="btn-ghost px-6 py-3 text-base">Open the app →</Link>
      </div>
    </section>
  );
}

/* ---------------- Footer ---------------- */
function Footer() {
  return (
    <footer className="border-t border-ink-700/50">
      <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-4 py-8 sm:flex-row">
        <div className="flex items-center gap-2.5">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-accent/15 text-accent">◈</span>
          <span className="text-sm text-slate-400">AdPilot — Claude-native marketing analytics</span>
        </div>
        <div className="flex items-center gap-6 text-sm text-slate-500">
          <a href="#features" className="hover:text-slate-300">Features</a>
          <a href="#pricing" className="hover:text-slate-300">Pricing</a>
          <a href="#faq" className="hover:text-slate-300">FAQ</a>
          <Link href="/app" className="hover:text-slate-300">Open app</Link>
        </div>
      </div>
      <p className="pb-6 text-center text-xs text-slate-600">
        Powered by the Claude API. Not affiliated with Meta. Demo data is illustrative.
      </p>
    </footer>
  );
}

/* ---------------- shared ---------------- */
function SectionHead({ eyebrow, title, sub }: { eyebrow: string; title: string; sub?: string }) {
  return (
    <div className="mx-auto max-w-2xl text-center">
      <span className="text-xs font-semibold uppercase tracking-widest text-accent">{eyebrow}</span>
      <h2 className="mt-3 text-3xl font-semibold tracking-tight text-slate-50 sm:text-4xl">{title}</h2>
      {sub && <p className="mt-3 text-slate-400">{sub}</p>}
    </div>
  );
}
