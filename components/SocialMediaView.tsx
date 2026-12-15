"use client";

/**
 * SocialMediaView — Full publish loop UI
 * ────────────────────────────────────────
 * State machine: draft → pending_approval → approved → scheduled → published
 *
 * Features:
 *   - Human Approval Queue (pending_approval posts with Approve/Reject)
 *   - Approve → one-click Publish with real-time job status polling
 *   - Draft composer with AI generation
 *   - Posts list by status with badges
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { generateAIText } from "@/lib/ai-client";
import { randomUUID } from "crypto";

type SocialPost = {
  id: string;
  platform: string;
  content: string;
  scheduled_for?: string | null;
  status: string;
  approved_by?: string | null;
  approved_at?: string | null;
  external_post_id?: string | null;
  published_at?: string | null;
  failed_reason?: string | null;
};

type JobStatus = {
  jobId: string;
  status: string;
  done: boolean;
  error?: string | null;
  post?: { status: string; external_post_id: string | null; published_at: string | null } | null;
};

const STATUS_BADGE: Record<string, { label: string; cls: string }> = {
  draft:            { label: "Draft",           cls: "bg-slate-100 text-slate-700 border border-slate-200" },
  pending_approval: { label: "⏳ Awaiting Approval", cls: "bg-purple-100 text-[#5b43ae] border border-purple-200 animate-pulse font-semibold" },
  approved:         { label: "✅ Approved",      cls: "bg-emerald-50 text-emerald-700 border border-emerald-200 font-semibold" },
  scheduled:        { label: "🕐 Scheduled",     cls: "bg-purple-50 text-[#5b43ae] border border-purple-200" },
  published:        { label: "🌐 Published",     cls: "bg-[#faf9fc] text-[#482896] border border-purple-200 font-semibold" },
  failed:           { label: "❌ Failed",        cls: "bg-rose-50 text-rose-700 border border-rose-200 font-semibold" },
};

const PLATFORM_ICON: Record<string, string> = {
  linkedin: "🔗",
  twitter: "🐦",
  x: "🐦",
  instagram: "📸",
  tiktok: "🎵",
};

export default function SocialMediaView() {
  const [postText, setPostText]   = useState("");
  const [platform, setPlatform]   = useState("linkedin");
  const [posts, setPosts]         = useState<SocialPost[]>([]);
  const [message, setMessage]     = useState("Loading drafts…");
  const [busy, setBusy]           = useState(false);
  const [publishingId, setPublishingId] = useState<string | null>(null);
  const [jobStatuses, setJobStatuses]   = useState<Record<string, JobStatus>>({});
  const pollIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // ── Load posts ─────────────────────────────────────────────────────────────
  const loadPosts = useCallback(async () => {
    try {
      const res = await fetch("/api/social");
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.error ?? "Could not load posts.");
      setPosts(data.data ?? []);
      setMessage("");
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Could not load posts.");
    }
  }, []);

  useEffect(() => { void loadPosts(); }, [loadPosts]);

  // ── Draft AI post ──────────────────────────────────────────────────────────
  const draftPost = async () => {
    setBusy(true);
    setMessage("Generating draft…");
    try {
      const text = await generateAIText(
        `Write one polished ${platform} social media post for an AI productivity SaaS. ` +
        `Return only the post text. No fake statistics. ` +
        (postText ? `Direction: ${postText}` : "Concise product introduction."),
      );
      setPostText(text);
      setMessage("✓ Draft generated — review and save.");
    } catch {
      setMessage("AI generation failed.");
    } finally {
      setBusy(false);
    }
  };

  // ── Save draft ─────────────────────────────────────────────────────────────
  const saveDraft = async () => {
    if (!postText.trim()) { setMessage("Write something first."); return; }
    setBusy(true);
    setMessage("Saving…");
    try {
      const res = await fetch("/api/social", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ platform, content: postText, status: "draft" }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.error ?? "Save failed.");
      setPostText("");
      setMessage("✓ Draft saved — submit for approval when ready.");
      await loadPosts();
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Save failed.");
    } finally {
      setBusy(false);
    }
  };

  // ── Submit for approval ────────────────────────────────────────────────────
  const submitForApproval = async (id: string) => {
    setBusy(true);
    try {
      const res = await fetch(`/api/social/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "pending_approval" }),
      });
      if (res.ok) {
        setMessage("✓ Sent to approval queue.");
        await loadPosts();
      } else {
        const d = await res.json().catch(() => null);
        setMessage(d?.error ?? "Could not submit for approval.");
      }
    } catch { setMessage("Network error."); }
    finally { setBusy(false); }
  };

  // ── Approve ────────────────────────────────────────────────────────────────
  const approvePost = async (id: string) => {
    setBusy(true);
    try {
      const res = await fetch(`/api/social/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "approved" }),
      });
      if (res.ok) {
        setMessage("✅ Post approved. Click Publish to send live.");
        await loadPosts();
      } else {
        const d = await res.json().catch(() => null);
        setMessage(d?.error ?? "Approval failed.");
      }
    } catch { setMessage("Network error."); }
    finally { setBusy(false); }
  };

  // ── Reject → back to draft ─────────────────────────────────────────────────
  const rejectPost = async (id: string) => {
    setBusy(true);
    try {
      const res = await fetch(`/api/social/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "draft" }),
      });
      if (res.ok) {
        setMessage("Post sent back to draft.");
        await loadPosts();
      } else {
        const d = await res.json().catch(() => null);
        setMessage(d?.error ?? "Reject failed.");
      }
    } catch { setMessage("Network error."); }
    finally { setBusy(false); }
  };

  // ── Publish ────────────────────────────────────────────────────────────────
  const publishPost = async (id: string) => {
    setPublishingId(id);
    setMessage("⏳ Enqueuing publish job…");
    try {
      const idempotencyKey = typeof crypto !== "undefined" && crypto.randomUUID
        ? crypto.randomUUID()
        : Math.random().toString(36).slice(2);

      const res = await fetch("/api/social/publish", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "idempotency-key": idempotencyKey,
        },
        body: JSON.stringify({ confirm: true, postId: id, idempotencyKey }),
      });

      const data = await res.json().catch(() => null);
      if (!res.ok) {
        setMessage(data?.error ?? "Publish failed.");
        setPublishingId(null);
        return;
      }

      const jobId: string = data.jobId;
      setMessage(`🚀 Job queued (${jobId.slice(0, 8)}…). Publishing…`);

      // Start polling
      if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
      pollIntervalRef.current = setInterval(async () => {
        try {
          const statusRes = await fetch(`/api/jobs/status/${jobId}`);
          const statusData: JobStatus = await statusRes.json();
          setJobStatuses(prev => ({ ...prev, [id]: statusData }));

          if (statusData.done) {
            clearInterval(pollIntervalRef.current!);
            pollIntervalRef.current = null;
            setPublishingId(null);
            if (statusData.status === "completed") {
              setMessage("🌐 Published successfully!");
            } else {
              setMessage(`❌ Publish failed: ${statusData.error ?? "Unknown error"}`);
            }
            await loadPosts();
          }
        } catch {
          // ignore transient polling errors
        }
      }, 2000);
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Publish error.");
      setPublishingId(null);
    }
  };

  // ── Delete draft ───────────────────────────────────────────────────────────
  const deletePost = async (id: string) => {
    setBusy(true);
    try {
      const res = await fetch(`/api/social/${id}`, { method: "DELETE" });
      if (res.ok) { setMessage("Draft deleted."); await loadPosts(); }
      else {
        const d = await res.json().catch(() => null);
        setMessage(d?.error ?? "Delete failed.");
      }
    } catch { setMessage("Network error."); }
    finally { setBusy(false); }
  };

  // Cleanup polling on unmount
  useEffect(() => () => { if (pollIntervalRef.current) clearInterval(pollIntervalRef.current); }, []);

  // ── Derived views ──────────────────────────────────────────────────────────
  const approvalQueue = posts.filter(p => p.status === "pending_approval");
  const approvedReady = posts.filter(p => p.status === "approved");
  const otherPosts    = posts.filter(p => !["pending_approval", "approved"].includes(p.status));

  return (
    <div className="space-y-6 pb-12 max-w-5xl mx-auto">
      {/* Top Banner */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#22173e] via-[#2c1e4f] to-[#12082d] p-6 text-white shadow-xl">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-purple-200 backdrop-blur-sm">
          Autonomous Distribution
        </span>
        <h1 className="mt-2 text-2xl lg:text-3xl font-display tracking-tight text-white">
          Social Media Hub
        </h1>
        <p className="mt-1 text-xs text-purple-200/80">
          Draft → AI Generate → Submit → Human Executive Approval → Safe Autonomous Multi-Channel Publishing.
        </p>
      </div>

      {/* Status Message */}
      {message && (
        <div className="rounded-xl bg-purple-50 border border-purple-200 px-4 py-2.5 text-xs font-medium text-[#5b43ae]">
          {message}
        </div>
      )}

      {/* ── Compose Panel ── */}
      <section className="soft-card rounded-2xl bg-white border border-purple-100 p-6 space-y-4 shadow-sm">
        <h2 className="text-sm font-bold text-[#22173e] uppercase tracking-wider flex items-center gap-2">
          <span>✍ Compose &amp; Synthesize Draft</span>
        </h2>
        <div className="flex gap-2 flex-wrap">
          {["linkedin", "twitter", "instagram", "tiktok"].map(p => (
            <button
              key={p}
              onClick={() => setPlatform(p)}
              className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-all ${
                platform === p
                  ? "bg-[#5b43ae] text-white shadow-sm"
                  : "bg-purple-50 text-[#5b43ae] hover:bg-purple-100 border border-purple-100"
              }`}
            >
              {PLATFORM_ICON[p]} {p}
            </button>
          ))}
        </div>
        <textarea
          value={postText}
          onChange={e => setPostText(e.target.value)}
          rows={4}
          placeholder="Write your post here, or click AI Draft for autonomous multi-channel synthesis..."
          className="w-full bg-purple-50/30 text-[#22173e] border border-purple-200 rounded-xl px-4 py-3 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-[#5b43ae]/20 focus:border-[#5b43ae] transition-all placeholder-purple-300"
        />
        <div className="flex gap-2 flex-wrap">
          <button
            onClick={draftPost}
            disabled={busy}
            className="px-5 py-2.5 bg-[#5b43ae] hover:bg-[#482896] text-white text-xs font-bold rounded-xl disabled:opacity-50 transition-all shadow-sm flex items-center gap-1.5"
          >
            <span>✨ AI Draft</span>
          </button>
          <button
            onClick={saveDraft}
            disabled={busy || !postText.trim()}
            className="px-5 py-2.5 bg-purple-50 hover:bg-purple-100 text-[#5b43ae] border border-purple-200 text-xs font-bold rounded-xl disabled:opacity-50 transition-all flex items-center gap-1.5"
          >
            <span>💾 Save Draft</span>
          </button>
        </div>
      </section>

      {/* ── Approval Queue ── */}
      {approvalQueue.length > 0 && (
        <section className="soft-card rounded-2xl border border-purple-200 bg-white p-6 space-y-4 shadow-sm">
          <h2 className="text-sm font-bold text-[#5b43ae] uppercase tracking-wider flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-[#5b43ae] animate-pulse" />
            Human Approval Queue ({approvalQueue.length})
          </h2>
          {approvalQueue.map(post => (
            <div
              key={post.id}
              className="rounded-xl bg-[#faf9fc] border border-purple-100 p-4 space-y-3"
            >
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-mono text-slate-400">{post.id.slice(0, 8)}</span>
                <span className="text-xs font-medium text-[#22173e]">{PLATFORM_ICON[post.platform]} {post.platform}</span>
                <span className={`text-xs px-2.5 py-0.5 rounded-full ${STATUS_BADGE["pending_approval"].cls}`}>
                  {STATUS_BADGE["pending_approval"].label}
                </span>
              </div>
              <p className="text-sm text-[#22173e] whitespace-pre-wrap leading-relaxed">{post.content}</p>
              <div className="flex gap-2 pt-1">
                <button
                  onClick={() => approvePost(post.id)}
                  disabled={busy}
                  className="px-4 py-2 bg-[#5b43ae] hover:bg-[#482896] text-white text-xs rounded-xl disabled:opacity-50 transition-colors font-bold shadow-sm"
                >
                  ✅ Approve
                </button>
                <button
                  onClick={() => rejectPost(post.id)}
                  disabled={busy}
                  className="px-4 py-2 border border-purple-200 text-[#5b43ae] hover:bg-purple-50 text-xs rounded-xl disabled:opacity-50 transition-colors font-semibold"
                >
                  ✗ Send Back to Draft
                </button>
              </div>
            </div>
          ))}
        </section>
      )}

      {/* ── Approved / Ready to Publish ── */}
      {approvedReady.length > 0 && (
        <section className="soft-card rounded-2xl border border-emerald-200 bg-white p-6 space-y-4 shadow-sm">
          <h2 className="text-sm font-bold text-emerald-800 uppercase tracking-wider flex items-center gap-2">
            <span>✅ Approved — Ready to Publish ({approvedReady.length})</span>
          </h2>
          {approvedReady.map(post => {
            const jobStatus = jobStatuses[post.id];
            const isPublishing = publishingId === post.id;
            return (
              <div
                key={post.id}
                className="rounded-xl bg-[#faf9fc] border border-emerald-100 p-4 space-y-3"
              >
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs font-mono text-slate-400">{post.id.slice(0, 8)}</span>
                  <span className="text-xs font-medium text-[#22173e]">{PLATFORM_ICON[post.platform]} {post.platform}</span>
                  <span className={`text-xs px-2.5 py-0.5 rounded-full ${STATUS_BADGE["approved"].cls}`}>
                    Approved
                  </span>
                </div>
                <p className="text-sm text-[#22173e] whitespace-pre-wrap leading-relaxed">{post.content}</p>
                {/* Job progress */}
                {isPublishing && (
                  <div className="text-xs text-[#5b43ae] font-semibold animate-pulse">
                    {jobStatus
                      ? `Job status: ${jobStatus.status}…`
                      : "Queuing publish job…"}
                  </div>
                )}
                <div className="flex gap-2 pt-1">
                  <button
                    onClick={() => publishPost(post.id)}
                    disabled={isPublishing || !!publishingId}
                    className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs rounded-xl disabled:opacity-50 transition-colors font-bold shadow-sm"
                  >
                    {isPublishing ? "⏳ Publishing…" : "🚀 Publish Now"}
                  </button>
                </div>
              </div>
            );
          })}
        </section>
      )}

      {/* ── All Other Posts ── */}
      {otherPosts.length > 0 && (
        <section className="soft-card rounded-2xl bg-white border border-purple-100 p-6 space-y-4 shadow-sm">
          <h2 className="text-sm font-bold text-[#22173e] uppercase tracking-wider">All Posts</h2>
          {otherPosts.map(post => {
            const badge = STATUS_BADGE[post.status] ?? { label: post.status, cls: "bg-slate-100 text-slate-700 border border-slate-200" };
            return (
              <div
                key={post.id}
                className="rounded-xl bg-[#faf9fc] border border-purple-100 p-4 space-y-2"
              >
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs font-mono text-slate-400">{post.id.slice(0, 8)}</span>
                  <span className="text-xs font-medium text-[#22173e]">{PLATFORM_ICON[post.platform] ?? "📱"} {post.platform}</span>
                  <span className={`text-xs px-2.5 py-0.5 rounded-full ${badge.cls}`}>
                    {badge.label}
                  </span>
                  {post.published_at && (
                    <span className="text-xs text-slate-400">
                      {new Date(post.published_at).toLocaleDateString()}
                    </span>
                  )}
                </div>
                <p className="text-sm text-[#22173e] whitespace-pre-wrap line-clamp-3 leading-relaxed">
                  {post.content}
                </p>
                {post.failed_reason && (
                  <p className="text-xs text-rose-600 font-medium">Error: {post.failed_reason}</p>
                )}
                <div className="flex gap-2 flex-wrap pt-1">
                  {post.status === "draft" && (
                    <>
                      <button
                        onClick={() => submitForApproval(post.id)}
                        disabled={busy}
                        className="px-4 py-1.5 bg-[#5b43ae] hover:bg-[#482896] text-white text-xs font-bold rounded-xl disabled:opacity-50 transition-colors shadow-sm"
                      >
                        📤 Submit for Approval
                      </button>
                      <button
                        onClick={() => deletePost(post.id)}
                        disabled={busy}
                        className="px-4 py-1.5 border border-purple-200 text-slate-600 hover:text-rose-600 hover:border-rose-200 text-xs font-semibold rounded-xl disabled:opacity-50 transition-colors"
                      >
                        🗑 Delete
                      </button>
                    </>
                  )}
                  {post.status === "published" && post.external_post_id && (
                    <span className="text-xs text-slate-400">
                      External ID: {post.external_post_id}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </section>
      )}

      {posts.length === 0 && !message && (
        <div className="text-center text-slate-400 text-sm py-12">
          No posts yet. Use the composer above or ask the AI agent to draft something.
        </div>
      )}
    </div>
  );
}
