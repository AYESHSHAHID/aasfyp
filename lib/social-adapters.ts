/**
 * Social Media Publishing Adapters
 * ─────────────────────────────────
 * Provides a unified publish() interface for LinkedIn and Twitter/X.
 * OAuth credentials are read from environment variables (server-side only).
 *
 * LinkedIn:  uses the UGC Posts v2 API with a User Access Token.
 * Twitter/X: uses the v2 Tweets API with OAuth 2.0 User Context Bearer token.
 *
 * When tokens are missing the adapter returns a descriptive error so the
 * UI can surface a "connect account" prompt rather than silently failing.
 */

export type Platform = "linkedin" | "twitter" | "x";

export type PublishInput = {
  platform: Platform;
  content: string;
  /** ISO-8601 datetime — only used for scheduling metadata storage; actual
   *  scheduling must be done via a job queue (see outbox-worker). */
  scheduledFor?: string | null;
  /** Optional external URN / tweet-id to update instead of creating new. */
  externalId?: string | null;
};

export type PublishResult =
  | { ok: true; externalId: string; publishedAt: string; url?: string }
  | { ok: false; error: string; code: "MISSING_CREDENTIALS" | "RATE_LIMITED" | "PROVIDER_ERROR" | "UNSUPPORTED" };

// ─── LinkedIn ─────────────────────────────────────────────────────────────────

async function publishLinkedIn(input: PublishInput): Promise<PublishResult> {
  const accessToken = process.env.LINKEDIN_ACCESS_TOKEN;
  const personUrn = process.env.LINKEDIN_PERSON_URN; // urn:li:person:<id>
  const orgUrn = process.env.LINKEDIN_ORGANIZATION_URN; // urn:li:organization:<id> (optional)

  if (!accessToken || !personUrn) {
    return { ok: false, error: "LinkedIn credentials are not configured. Set LINKEDIN_ACCESS_TOKEN and LINKEDIN_PERSON_URN.", code: "MISSING_CREDENTIALS" };
  }

  const author = orgUrn ?? personUrn;
  const body = {
    author,
    lifecycleState: "PUBLISHED",
    specificContent: {
      "com.linkedin.ugc.ShareContent": {
        shareCommentary: { text: input.content },
        shareMediaCategory: "NONE",
      },
    },
    visibility: { "com.linkedin.ugc.MemberNetworkVisibility": "PUBLIC" },
  };

  try {
    const response = await fetch("https://api.linkedin.com/v2/ugcPosts", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
        "X-Restli-Protocol-Version": "2.0.0",
      },
      body: JSON.stringify(body),
    });

    if (response.status === 429) return { ok: false, error: "LinkedIn rate limit reached. Try again later.", code: "RATE_LIMITED" };
    if (!response.ok) {
      const text = await response.text().catch(() => response.statusText);
      return { ok: false, error: `LinkedIn API error ${response.status}: ${text}`, code: "PROVIDER_ERROR" };
    }

    const postId: string = response.headers.get("x-restli-id") ?? (await response.json().then((d) => d.id ?? "unknown"));
    const url = `https://www.linkedin.com/feed/update/${postId}/`;
    return { ok: true, externalId: postId, publishedAt: new Date().toISOString(), url };
  } catch (err) {
    return { ok: false, error: `LinkedIn network error: ${String(err)}`, code: "PROVIDER_ERROR" };
  }
}

// ─── Twitter / X ──────────────────────────────────────────────────────────────

async function publishTwitter(input: PublishInput): Promise<PublishResult> {
  const bearerToken = process.env.TWITTER_BEARER_TOKEN;
  const oauthToken = process.env.TWITTER_OAUTH_TOKEN;
  const oauthSecret = process.env.TWITTER_OAUTH_SECRET;
  const apiKey = process.env.TWITTER_API_KEY;
  const apiSecret = process.env.TWITTER_API_SECRET;

  // Prefer OAuth 2.0 User Context (Bearer) for v2 endpoint
  const authHeader = oauthToken && oauthSecret && apiKey && apiSecret
    ? buildOAuth1Header("POST", "https://api.twitter.com/2/tweets", apiKey, apiSecret, oauthToken, oauthSecret)
    : bearerToken
    ? `Bearer ${bearerToken}`
    : null;

  if (!authHeader) {
    return { ok: false, error: "Twitter credentials are not configured. Set TWITTER_BEARER_TOKEN or OAuth 1.0a keys.", code: "MISSING_CREDENTIALS" };
  }

  const payload: Record<string, unknown> = { text: input.content };
  if (input.externalId) payload.reply = { in_reply_to_tweet_id: input.externalId };

  try {
    const response = await fetch("https://api.twitter.com/2/tweets", {
      method: "POST",
      headers: { Authorization: authHeader, "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (response.status === 429) return { ok: false, error: "Twitter rate limit reached. Try again later.", code: "RATE_LIMITED" };
    if (!response.ok) {
      const json = await response.json().catch(() => ({ detail: response.statusText }));
      return { ok: false, error: `Twitter API error ${response.status}: ${json.detail ?? JSON.stringify(json)}`, code: "PROVIDER_ERROR" };
    }

    const { data } = await response.json();
    const tweetId: string = data.id;
    const url = `https://twitter.com/i/web/status/${tweetId}`;
    return { ok: true, externalId: tweetId, publishedAt: new Date().toISOString(), url };
  } catch (err) {
    return { ok: false, error: `Twitter network error: ${String(err)}`, code: "PROVIDER_ERROR" };
  }
}

/** Minimal OAuth 1.0a header builder (HMAC-SHA1) for Twitter v2 */
function buildOAuth1Header(
  method: string, url: string,
  consumerKey: string, consumerSecret: string,
  token: string, tokenSecret: string,
): string {
  const nonce = crypto.randomUUID().replace(/-/g, "");
  const ts = String(Math.floor(Date.now() / 1000));
  const params: Record<string, string> = {
    oauth_consumer_key: consumerKey,
    oauth_nonce: nonce,
    oauth_signature_method: "HMAC-SHA1",
    oauth_timestamp: ts,
    oauth_token: token,
    oauth_version: "1.0",
  };
  const base = [
    method.toUpperCase(),
    encodeURIComponent(url),
    encodeURIComponent(Object.keys(params).sort().map((k) => `${k}=${encodeURIComponent(params[k])}`).join("&")),
  ].join("&");
  const signingKey = `${encodeURIComponent(consumerSecret)}&${encodeURIComponent(tokenSecret)}`;
  // Node.js crypto subtle — synchronous HMAC-SHA1 via createHmac
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { createHmac } = require("node:crypto") as typeof import("node:crypto");
  const signature = createHmac("sha1", signingKey).update(base).digest("base64");
  params.oauth_signature = signature;
  const headerValue = "OAuth " + Object.keys(params).sort().map((k) => `${k}="${encodeURIComponent(params[k])}"`).join(", ");
  return headerValue;
}

// ─── Unified publish() ────────────────────────────────────────────────────────

export async function publishPost(input: PublishInput): Promise<PublishResult> {
  switch (input.platform) {
    case "linkedin": return publishLinkedIn(input);
    case "twitter":
    case "x": return publishTwitter(input);
    default: return { ok: false, error: `Platform "${input.platform}" is not supported.`, code: "UNSUPPORTED" };
  }
}
