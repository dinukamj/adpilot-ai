"use client";

import { useEffect, useRef, useState } from "react";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import type { AuditAction } from "@/lib/db";

const CHAT_KEY = "adpilot_chat_v1";

type RawMessage = { role: "user" | "assistant"; content: unknown };
type ViewMsg = { id: string; role: "user" | "assistant"; text: string; pending?: AuditAction[] };
type Plan = "free" | "pro" | "premium";
type Status = {
  authenticated: boolean;
  isGuest: boolean;
  email: string | null;
  plan: Plan;
  connected: boolean;
  provider: "meta" | "demo" | null;
  accounts: { id: string; name: string; currency?: string }[];
  metaConfigured: boolean;
};

const SUGGESTIONS = [
  "Where am I wasting spend in the last 30 days?",
  "Which campaigns have the best return right now?",
  "Show me my top 5 campaigns by spend and their conversions.",
  "Pause anything spending over $50 with zero conversions.",
];

export default function Page() {
  const [status, setStatus] = useState<Status | null>(null);
  const [raw, setRaw] = useState<RawMessage[]>([]);
  const [view, setView] = useState<ViewMsg[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [audit, setAudit] = useState<AuditAction[]>([]);
  const [actionState, setActionState] = useState<Record<string, string>>({});
  const [hydrated, setHydrated] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    refreshStatus();
    refreshAudit();
    // Restore conversation from the last visit (survives refresh).
    try {
      const saved = localStorage.getItem(CHAT_KEY);
      if (saved) {
        const { raw: r, view: v } = JSON.parse(saved);
        if (Array.isArray(r)) setRaw(r);
        if (Array.isArray(v)) setView(v);
      }
    } catch {}
    setHydrated(true);
  }, []);

  // Persist the conversation whenever it changes (only after hydration, so the
  // initial empty state can't clobber saved history).
  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(CHAT_KEY, JSON.stringify({ raw, view }));
    } catch {}
  }, [raw, view, hydrated]);

  function clearChat() {
    setRaw([]);
    setView([]);
    setActionState({});
    try {
      localStorage.removeItem(CHAT_KEY);
    } catch {}
  }

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [view, loading]);

  async function refreshStatus() {
    const s = await fetch("/api/status").then((r) => r.json());
    setStatus(s);
  }
  async function refreshAudit() {
    const a = await fetch("/api/audit").then((r) => r.json());
    setAudit(a.audit || []);
  }

  async function send(text: string) {
    if (!text.trim() || loading) return;
    const userMsg: RawMessage = { role: "user", content: text };
    const nextRaw = [...raw, userMsg];
    setRaw(nextRaw);
    setView((v) => [...v, { id: rid(), role: "user", text }]);
    setInput("");
    setLoading(true);
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: nextRaw }),
      }).then((r) => r.json());

      if (res.messages) setRaw(res.messages);
      setView((v) => [
        ...v,
        { id: rid(), role: "assistant", text: res.reply || "(no response)", pending: res.pending || [] },
      ]);
      if (res.pending?.length) refreshAudit();
    } catch (e) {
      setView((v) => [...v, { id: rid(), role: "assistant", text: `Error: ${(e as Error).message}` }]);
    } finally {
      setLoading(false);
    }
  }

  async function approve(action: AuditAction) {
    setActionState((s) => ({ ...s, [action.id]: "applying" }));
    const res = await fetch("/api/actions/execute", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: action.id }),
    });
    const state = res.ok ? "applied" : res.status === 402 ? "upgrade" : "failed";
    setActionState((s) => ({ ...s, [action.id]: state }));
    if (res.ok) refreshAudit();
  }
  function reject(action: AuditAction) {
    setActionState((s) => ({ ...s, [action.id]: "rejected" }));
  }
  async function undo(action: AuditAction) {
    setActionState((s) => ({ ...s, [action.id]: "undoing" }));
    await fetch("/api/actions/undo", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: action.id }),
    });
    refreshAudit();
    setActionState((s) => ({ ...s, [action.id]: "undone" }));
  }

  const connected = status?.connected;

  return (
    <div className="mx-auto flex min-h-screen max-w-6xl flex-col px-4 pb-8 pt-6">
      <Header status={status} />

      <div className="mt-6 grid flex-1 grid-cols-1 gap-5 lg:grid-cols-[1fr_320px]">
        {/* Chat column */}
        <section className="card flex min-h-[70vh] flex-col overflow-hidden">
          <div ref={scrollRef} className="flex-1 space-y-4 overflow-y-auto p-5">
            {view.length === 0 && <EmptyState connected={!!connected} onPick={send} />}
            {view.map((m) => (
              <div key={m.id} className="space-y-3">
                <Bubble role={m.role} text={m.text} />
                {m.pending?.map((p) => (
                  <ProposalCard
                    key={p.id}
                    action={p}
                    state={actionState[p.id]}
                    onApprove={() => approve(p)}
                    onReject={() => reject(p)}
                  />
                ))}
              </div>
            ))}
            {loading && <Typing />}
          </div>

          <div className="border-t border-ink-600/60 p-3">
            {view.length > 0 && (
              <div className="mb-2 flex justify-end">
                <button onClick={clearChat} className="text-xs text-slate-500 hover:text-slate-300">
                  Clear chat
                </button>
              </div>
            )}
            <div className="flex items-end gap-2">
              <textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    send(input);
                  }
                }}
                rows={1}
                placeholder={connected ? "Ask your ad data anything…" : "Connect a Meta Ads account to start"}
                disabled={!connected || loading}
                className="max-h-40 flex-1 resize-none rounded-xl border border-ink-600 bg-ink-900/70 px-4 py-3 text-sm outline-none placeholder:text-slate-500 focus:border-accent/60 disabled:opacity-50"
              />
              <button className="btn-primary h-[46px]" onClick={() => send(input)} disabled={!connected || loading}>
                Send
              </button>
            </div>
          </div>
        </section>

        {/* Activity column */}
        <aside className="space-y-4">
          <div className="card p-4">
            <h3 className="text-sm font-semibold text-slate-200">Ad accounts</h3>
            {connected ? (
              <ul className="mt-2 space-y-1 text-sm text-slate-400">
                {status?.accounts.length ? (
                  status.accounts.map((a) => (
                    <li key={a.id} className="flex items-center justify-between">
                      <span className="truncate">{a.name}</span>
                      <span className="text-xs text-slate-500">{a.currency}</span>
                    </li>
                  ))
                ) : (
                  <li className="text-slate-500">No accounts returned by Meta.</li>
                )}
              </ul>
            ) : (
              <p className="mt-2 text-sm text-slate-500">Not connected.</p>
            )}
          </div>

          <div className="card p-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-200">Activity &amp; audit</h3>
              <span className="text-xs text-slate-500">{audit.length}</span>
            </div>
            <p className="mt-1 text-xs text-slate-500">Every proposed and applied change, with undo.</p>
            <ul className="mt-3 space-y-2">
              {audit.length === 0 && <li className="text-sm text-slate-500">No actions yet.</li>}
              {audit.map((a) => (
                <li key={a.id} className="rounded-xl border border-ink-600/60 bg-ink-900/50 p-3 text-sm">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate">{a.summary}</span>
                    <StatusPill status={a.status} />
                  </div>
                  <div className="mt-1 text-xs text-slate-500">{new Date(a.createdAt).toLocaleString()}</div>
                  {a.status === "applied" && (
                    <button className="btn-ghost mt-2 h-8 px-3 text-xs" onClick={() => undo(a)}>
                      Undo
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </div>
        </aside>
      </div>
    </div>
  );
}

function Header({ status }: { status: Status | null }) {
  return (
    <header className="flex items-center justify-between">
      <a href="/" className="flex items-center gap-3">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent/15 text-accent glow">
          <span className="text-lg font-bold">◈</span>
        </div>
        <div>
          <h1 className="text-lg font-semibold text-slate-100">AdPilot</h1>
          <p className="text-xs text-slate-500">Your Meta Ads analyst — approvals &amp; audit built in</p>
        </div>
      </a>
      <div className="flex items-center gap-3">
        {status?.connected ? (
          <>
            {status.provider === "demo" ? (
              <span className="flex items-center gap-2 rounded-full border border-warn/30 bg-warn/10 px-3 py-1 text-xs text-warn">
                <span className="h-1.5 w-1.5 rounded-full bg-warn" /> Demo mode
              </span>
            ) : (
              <span className="flex items-center gap-2 rounded-full border border-accent/30 bg-accent/10 px-3 py-1 text-xs text-accent">
                <span className="h-1.5 w-1.5 rounded-full bg-accent" /> Meta connected
              </span>
            )}
            <a href="/api/meta/disconnect" className="btn-ghost h-8 px-3 text-xs">
              {status.provider === "demo" ? "Exit demo" : "Disconnect"}
            </a>
          </>
        ) : (
          <>
            <a href="/api/meta/demo" className="btn-ghost">
              Try the demo
            </a>
            <a
              href="/api/meta/connect"
              className={`btn-primary ${status && !status.metaConfigured ? "pointer-events-none opacity-50" : ""}`}
              title={status && !status.metaConfigured ? "Set META_APP_ID / META_APP_SECRET in .env first" : ""}
            >
              Connect Meta Ads
            </a>
          </>
        )}

        {/* Account area */}
        <span className="mx-1 h-5 w-px bg-ink-600/70" />
        {status?.authenticated && !status.isGuest ? (
          <div className="flex items-center gap-2">
            <PlanChip plan={status.plan} />
            {status.plan === "premium" ? (
              <a href="/api/billing/portal" className="btn-ghost h-8 px-3 text-xs">Manage</a>
            ) : (
              <a href="/api/billing/checkout?plan=premium" className="btn-primary h-8 px-3 text-xs">Upgrade</a>
            )}
            <span className="hidden max-w-[140px] truncate text-xs text-slate-400 sm:inline" title={status.email ?? ""}>
              {status.email}
            </span>
            <a href="/api/auth/logout" className="btn-ghost h-8 px-3 text-xs">Log out</a>
          </div>
        ) : status?.isGuest ? (
          <a href="/signup" className="btn-ghost h-8 px-3 text-xs" title="Create an account to keep your work">
            Save work
          </a>
        ) : (
          <a href="/login" className="btn-ghost h-8 px-3 text-xs">Log in</a>
        )}
      </div>
    </header>
  );
}

function EmptyState({ connected, onPick }: { connected: boolean; onPick: (t: string) => void }) {
  return (
    <div className="flex h-full flex-col items-center justify-center py-16 text-center">
      <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-accent/10 text-2xl text-accent glow">
        ◈
      </div>
      <h2 className="text-xl font-semibold text-slate-100">Ask your ad data anything</h2>
      <p className="mt-1 max-w-md text-sm text-slate-400">
        {connected
          ? "AdPilot reads your ad data to answer. Any change it suggests is proposed for your approval — nothing touches your account until you say so."
          : "Connect a Meta Ads account, or click “Try the demo” (top right) to explore with a sample account — no keys required."}
      </p>
      {connected && (
        <div className="mt-6 grid w-full max-w-lg grid-cols-1 gap-2 sm:grid-cols-2">
          {SUGGESTIONS.map((s) => (
            <button
              key={s}
              onClick={() => onPick(s)}
              className="rounded-xl border border-ink-600/70 bg-ink-800/60 p-3 text-left text-sm text-slate-300 transition hover:border-accent/40 hover:bg-ink-700/60"
            >
              {s}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function Bubble({ role, text }: { role: string; text: string }) {
  const isUser = role === "user";
  return (
    <div className={`flex ${isUser ? "justify-end" : "justify-start"}`}>
      <div
        className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
          isUser
            ? "whitespace-pre-wrap bg-accent text-ink-950"
            : "prose-chat border border-ink-600/60 bg-ink-900/60 text-slate-200"
        }`}
      >
        {isUser ? text : <Markdown remarkPlugins={[remarkGfm]}>{text}</Markdown>}
      </div>
    </div>
  );
}

function ProposalCard({
  action,
  state,
  onApprove,
  onReject,
}: {
  action: AuditAction;
  state?: string;
  onApprove: () => void;
  onReject: () => void;
}) {
  const decided = ["applied", "failed", "rejected", "upgrade"].includes(state || "");
  return (
    <div className="max-w-[85%] rounded-2xl border border-warn/40 bg-warn/5 p-4">
      <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-warn">
        <span>⚠ Proposed change · approval required</span>
      </div>
      <div className="mt-2 text-sm font-medium text-slate-100">{action.summary}</div>
      <div className="mt-1 text-xs text-slate-400">
        <span className="font-semibold text-slate-300">Dry run:</span> {action.dryRun}
      </div>
      {!decided && state !== "applying" && (
        <div className="mt-3 flex gap-2">
          <button className="btn-primary h-8 px-3 text-xs" onClick={onApprove}>
            Approve &amp; apply
          </button>
          <button className="btn-ghost h-8 px-3 text-xs" onClick={onReject}>
            Reject
          </button>
        </div>
      )}
      {state === "applying" && <div className="mt-3 text-xs text-slate-400">Applying…</div>}
      {state === "applied" && <div className="mt-3 text-xs text-accent">✓ Applied to your account. Undo available in the audit panel.</div>}
      {state === "failed" && <div className="mt-3 text-xs text-danger">Failed to apply — check the audit panel.</div>}
      {state === "rejected" && <div className="mt-3 text-xs text-slate-500">Rejected. Nothing changed.</div>}
      {state === "upgrade" && (
        <div className="mt-3 rounded-lg border border-accent/30 bg-accent/5 p-2.5 text-xs text-slate-300">
          Applying changes to a live account is a{" "}
          <span className="font-semibold text-accent">Premium</span> feature.
          <a href="/api/billing/checkout?plan=premium" className="btn-primary ml-2 h-7 px-3 text-xs">
            Upgrade to apply
          </a>
        </div>
      )}
    </div>
  );
}

function PlanChip({ plan }: { plan: Plan }) {
  const map: Record<Plan, string> = {
    free: "border-slate-500/40 text-slate-400",
    pro: "border-sky-400/40 text-sky-300",
    premium: "border-accent/40 text-accent",
  };
  const label = plan === "premium" ? "Premium" : plan === "pro" ? "Pro" : "Free";
  return (
    <span className={`hidden rounded-full border px-2 py-0.5 text-[10px] uppercase sm:inline ${map[plan]}`}>
      {label}
    </span>
  );
}

function StatusPill({ status }: { status: AuditAction["status"] }) {
  const map: Record<string, string> = {
    pending: "border-warn/40 text-warn",
    applied: "border-accent/40 text-accent",
    undone: "border-slate-500/40 text-slate-400",
    rejected: "border-slate-500/40 text-slate-400",
    failed: "border-danger/40 text-danger",
  };
  return (
    <span className={`rounded-full border px-2 py-0.5 text-[10px] uppercase ${map[status] || "border-slate-600 text-slate-400"}`}>
      {status}
    </span>
  );
}

function Typing() {
  return (
    <div className="flex justify-start">
      <div className="rounded-2xl border border-ink-600/60 bg-ink-900/60 px-4 py-3">
        <div className="flex gap-1">
          <Dot /> <Dot delay="0.15s" /> <Dot delay="0.3s" />
        </div>
      </div>
    </div>
  );
}
function Dot({ delay = "0s" }: { delay?: string }) {
  return (
    <span
      className="h-1.5 w-1.5 animate-bounce rounded-full bg-accent"
      style={{ animationDelay: delay }}
    />
  );
}

function rid() {
  return Math.random().toString(36).slice(2);
}
