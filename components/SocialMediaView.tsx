"use client";

import { useEffect, useState } from "react";
import { generateAIText } from "@/lib/ai-client";

type SocialPost = {
  id: string;
  platform: string;
  content: string;
  scheduledFor?: string | null;
  status: string;
};

export default function SocialMediaView() {
  const [postText, setPostText] = useState("");
  const [platform, setPlatform] = useState("linkedin");
  const [posts, setPosts] = useState<SocialPost[]>([]);
  const [message, setMessage] = useState("Loading saved drafts...");
  const [busy, setBusy] = useState(false);

  const loadPosts = async () => {
    try {
      const response = await fetch("/api/social");
      const result = await response.json().catch(() => null);
      if (!response.ok) throw new Error(result?.error ?? "Could not load social drafts.");
      setPosts(result.data);
      setMessage("");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not load social drafts.");
    }
  };

  useEffect(() => {
    void loadPosts();
  }, []);

  const draftPost = async () => {
    setBusy(true);
    setMessage("Generating a draft...");
    try {
      const text = await generateAIText(`Write one polished ${platform} social media post for an executive AI productivity product. Return only the post text. Avoid unsupported factual claims and do not include a fake statistic. ${postText ? `Use this direction: ${postText}` : "Draft a concise product introduction."}`);
      setPostText(text);
      setMessage("AI draft ready. Review it before saving.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "AI draft generation failed.");
    } finally {
      setBusy(false);
    }
  };

  const saveDraft = async () => {
    if (!postText.trim()) {
      setMessage("Write or generate post content before saving.");
      return;
    }
    setBusy(true);
    try {
      const response = await fetch("/api/social", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Idempotency-Key": crypto.randomUUID() },
        body: JSON.stringify({ platform, content: postText.trim(), status: "draft" }),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok) throw new Error(result?.error ?? "Could not save draft.");
      setPostText("");
      await loadPosts();
      setMessage("Draft saved to this organization's PostgreSQL workspace. Publishing is not connected.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not save draft.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-3xl font-extrabold text-white tracking-tight flex items-center gap-3">
            <span className="material-symbols-outlined text-[#ffb785] text-[32px]">share</span>
            Social Media Suite &amp; Campaign Hub
          </h1>
          <p className="text-xs text-[#c7c4d8]">
            Generate and save organization-scoped drafts. External publishing is disabled until provider OAuth is connected.
          </p>
        </div>
      </div>

      {/* Composer & Queue Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Post Composer */}
        <div className="glass-panel p-6 space-y-4">
          <h2 className="text-base font-bold text-white flex items-center gap-2">
            <span className="material-symbols-outlined text-[#00e3fd]">edit_square</span>
            AI Campaign Composer
          </h2>

          <div>
            <label className="block text-xs font-semibold text-[#c7c4d8] mb-2">Target Platform</label>
            <div className="flex gap-2">
              {["linkedin", "twitter", "facebook", "instagram"].map((p) => (
                <button
                  key={p}
                  onClick={() => setPlatform(p)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold capitalize transition-all ${
                    platform === p
                      ? "bg-[#8781ff] text-[#100069]"
                      : "bg-[#1b1b24]/60 text-[#c7c4d8] hover:text-white"
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>

          <div>
            <textarea
              rows={4}
              value={postText}
              onChange={(e) => setPostText(e.target.value)}
              placeholder="Write post or let AAS AI draft a post..."
              className="w-full bg-[#1b1b24]/80 border border-white/10 rounded-xl p-3 text-xs text-white placeholder-[#c7c4d8]/50 focus:outline-none focus:border-[#8781ff]"
            ></textarea>
          </div>

          <div className="flex justify-between items-center">
            <button
              onClick={() => void draftPost()}
              disabled={busy}
              className="px-3 py-1.5 rounded-xl bg-white/5 border border-white/10 text-xs text-[#c4c0ff] hover:bg-white/10 transition-colors flex items-center gap-1.5"
            >
              <span className="material-symbols-outlined text-[16px]">auto_awesome</span>
              AI Draft Post
            </button>

            <button onClick={() => void saveDraft()} disabled={busy} className="px-5 py-2 rounded-xl bg-[#8781ff] text-[#100069] text-xs font-bold uppercase tracking-wider hover:bg-[#c4c0ff] transition-all shadow-lg disabled:opacity-50">
              Save Draft
            </button>
          </div>
          {message && <p role="status" className="text-xs text-[#c7c4d8]">{message}</p>}
        </div>

        {/* Scheduled Campaign Queue */}
        <div className="glass-panel p-6 space-y-4">
          <h2 className="text-base font-bold text-white flex items-center gap-2">
            <span className="material-symbols-outlined text-[#c4c0ff]">schedule_send</span>
            Saved Drafts ({posts.length})
          </h2>

          <div className="space-y-3">
            {posts.map((post) => (
              <div
                key={post.id}
                className="p-4 rounded-xl bg-[#1b1b24]/40 border border-white/10 space-y-2 hover:bg-white/5 transition-colors"
              >
                <div className="flex justify-between items-center">
                  <span className="text-xs font-bold text-[#00e3fd]">{post.platform}</span>
                  <span className="text-[10px] font-semibold text-[#c7c4d8]">{post.status}</span>
                </div>
                <p className="text-xs text-white leading-relaxed">{post.content}</p>
              </div>
            ))}
            {posts.length === 0 && !message && <p className="text-xs text-[#c7c4d8]">No saved drafts yet.</p>}
          </div>
        </div>
      </div>
    </div>
  );
}
