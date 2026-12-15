// ============================================================
//  AAS Security Layer — Hardened SSRF Guard & Safe Transport
//  (AAS-03: DNS Rebinding Protection, Custom Lookup, Redirect
//   Validation, Port Allowlist, Response Limiting)
// ============================================================

import http from "node:http";
import https from "node:https";
import dns from "node:dns";
import dnsPromises from "node:dns/promises";
import net from "node:net";
import { URL } from "node:url";

// ── 1. Comprehensive IP Blocklist ───────────────────────────
const SSRF_BLOCKLIST = new net.BlockList();

// IPv4 Loopback & Local
SSRF_BLOCKLIST.addSubnet("127.0.0.0", 8, "ipv4");
SSRF_BLOCKLIST.addSubnet("0.0.0.0", 8, "ipv4");

// IPv4 RFC 1918 Private Ranges
SSRF_BLOCKLIST.addSubnet("10.0.0.0", 8, "ipv4");
SSRF_BLOCKLIST.addSubnet("172.16.0.0", 12, "ipv4");
SSRF_BLOCKLIST.addSubnet("192.168.0.0", 16, "ipv4");

// IPv4 Link-Local & Cloud Metadata (AWS, GCP, Azure: 169.254.169.254)
SSRF_BLOCKLIST.addSubnet("169.254.0.0", 16, "ipv4");

// IPv4 Carrier-Grade NAT (CGNAT, RFC 6598)
SSRF_BLOCKLIST.addSubnet("100.64.0.0", 10, "ipv4");

// IPv4 Documentation & Benchmark (RFC 5737 / RFC 2544)
SSRF_BLOCKLIST.addSubnet("192.0.2.0", 24, "ipv4");
SSRF_BLOCKLIST.addSubnet("198.51.100.0", 24, "ipv4");
SSRF_BLOCKLIST.addSubnet("203.0.113.0", 24, "ipv4");
SSRF_BLOCKLIST.addSubnet("198.18.0.0", 15, "ipv4");

// IPv4 Multicast & Broadcast
SSRF_BLOCKLIST.addSubnet("224.0.0.0", 4, "ipv4");
SSRF_BLOCKLIST.addAddress("255.255.255.255", "ipv4");

// IPv6 Loopback & Unspecified
SSRF_BLOCKLIST.addSubnet("::1", 128, "ipv6");
SSRF_BLOCKLIST.addSubnet("::", 128, "ipv6");

// IPv6 Unique Local Addresses (ULA, fc00::/7 — includes AWS IMDSv6 fd00:ec2::254)
SSRF_BLOCKLIST.addSubnet("fc00::", 7, "ipv6");

// IPv6 Link-Local
SSRF_BLOCKLIST.addSubnet("fe80::", 10, "ipv6");

// IPv6 Multicast
SSRF_BLOCKLIST.addSubnet("ff00::", 8, "ipv6");

// IPv6 Documentation (RFC 3849)
SSRF_BLOCKLIST.addSubnet("2001:db8::", 32, "ipv6");

const BLOCKED_HOSTNAMES = new Set([
  "localhost",
  "127.0.0.1",
  "::1",
  "0.0.0.0",
  "metadata.google.internal",
  "instance-data",
]);

const DEFAULT_ALLOWED_PORTS = new Set([80, 443]);
const DEFAULT_MAX_REDIRECTS = 3;
const DEFAULT_MAX_BYTES = 5 * 1024 * 1024; // 5 MB
const DEFAULT_TIMEOUT_MS = 10_000;

/**
 * Checks whether an IP address (IPv4, IPv6, or IPv4-mapped IPv6) is blocked.
 */
export function isIpBlocked(ip: string): { blocked: boolean; reason?: string } {
  // Normalize IPv4-mapped IPv6 (e.g. ::ffff:127.0.0.1 or ::ffff:7f00:1)
  if (ip.startsWith("::ffff:")) {
    const v4 = ip.replace(/^::ffff:/, "");
    if (net.isIPv4(v4)) {
      if (SSRF_BLOCKLIST.check(v4, "ipv4")) {
        return { blocked: true, reason: `IPv4-mapped address ${ip} resolves to blocked IPv4 range (${v4}).` };
      }
    }
  }

  const type = net.isIP(ip);
  if (type === 4) {
    if (SSRF_BLOCKLIST.check(ip, "ipv4")) {
      return { blocked: true, reason: `IP address ${ip} is in a restricted/private network.` };
    }
  } else if (type === 6) {
    if (SSRF_BLOCKLIST.check(ip, "ipv6")) {
      return { blocked: true, reason: `IPv6 address ${ip} is in a restricted/private network.` };
    }
  } else {
    return { blocked: true, reason: `Invalid IP format: ${ip}.` };
  }

  return { blocked: false };
}

/**
 * Strict asynchronous URL validator.
 * Validates protocol, credentials, allowed ports, and resolves all DNS A/AAAA records
 * against the SSRF blocklist.
 */
export async function validateSafeUrlStrict(
  rawUrl: string,
  allowedPorts: Set<number> = DEFAULT_ALLOWED_PORTS,
): Promise<{ safe: boolean; error?: string; url?: URL }> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return { safe: false, error: "Invalid URL string." };
  }

  // 1. Protocol validation (HTTP/HTTPS only)
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return { safe: false, error: `Protocol "${parsed.protocol}" is blocked. Only HTTP/HTTPS allowed.` };
  }

  // 2. Reject credentials in URLs
  if (parsed.username || parsed.password) {
    return { safe: false, error: "Embedded credentials in URLs are forbidden." };
  }

  // 3. Port allowlist validation
  const port = parsed.port ? Number(parsed.port) : parsed.protocol === "https:" ? 443 : 80;
  if (!allowedPorts.has(port)) {
    return { safe: false, error: `Port ${port} is not in the allowed ports list (${Array.from(allowedPorts).join(", ")}).` };
  }

  const hostname = parsed.hostname.toLowerCase();

  // 4. Hostname check
  if (BLOCKED_HOSTNAMES.has(hostname) || hostname.endsWith(".local") || hostname.endsWith(".internal")) {
    return { safe: false, error: `Access to internal host "${hostname}" is blocked.` };
  }

  // 5. DNS Resolution check (resolves all A and AAAA records)
  try {
    const addresses = await dnsPromises.lookup(hostname, { all: true });
    if (!addresses || addresses.length === 0) {
      return { safe: false, error: `DNS resolution returned no addresses for host "${hostname}".` };
    }

    for (const addr of addresses) {
      const check = isIpBlocked(addr.address);
      if (check.blocked) {
        return {
          safe: false,
          error: `Host "${hostname}" resolved to restricted IP ${addr.address}: ${check.reason}`,
        };
      }
    }
  } catch (dnsErr) {
    return { safe: false, error: `DNS lookup failed for host "${hostname}": ${dnsErr instanceof Error ? dnsErr.message : "Lookup error"}` };
  }

  return { safe: true, url: parsed };
}

/**
 * Backwards-compatible synchronous validator.
 */
export function validateSafeUrl(rawUrl: string): { safe: boolean; error?: string; url?: URL } {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return { safe: false, error: `Protocol "${parsed.protocol}" is blocked. Only HTTP/HTTPS allowed.` };
    }
    if (parsed.username || parsed.password) {
      return { safe: false, error: "Embedded credentials in URLs are forbidden." };
    }
    const hostname = parsed.hostname.toLowerCase();
    if (BLOCKED_HOSTNAMES.has(hostname) || hostname.endsWith(".local") || hostname.endsWith(".internal")) {
      return { safe: false, error: `Access to internal host "${hostname}" is blocked.` };
    }
    // Check direct IP literals
    if (net.isIP(hostname)) {
      const check = isIpBlocked(hostname);
      if (check.blocked) return { safe: false, error: check.reason };
    }
    return { safe: true, url: parsed };
  } catch {
    return { safe: false, error: "Invalid URL string." };
  }
}

export interface SafeFetchOptions {
  method?: string;
  headers?: Record<string, string>;
  body?: string | Buffer;
  timeoutMs?: number;
  maxRedirects?: number;
  maxBytes?: number;
  allowedContentTypes?: string[];
  allowedPorts?: Set<number>;
}

export interface SafeFetchResponse {
  ok: boolean;
  status: number;
  statusText: string;
  headers: Record<string, string>;
  finalUrl: string;
  text: () => Promise<string>;
  json: () => Promise<unknown>;
}

/**
 * safeFetch: Secure, DNS-rebinding-safe HTTP client.
 *
 * Guarantees:
 *   1. Intercepts socket connection via custom DNS lookup, ensuring destination IP is validated at connect time (TOCTOU prevention).
 *   2. Handles redirects manually (redirect: "manual") up to maxRedirects (default 3), strictly re-validating every target.
 *   3. Enforces response byte size caps (default 5 MB) and request timeouts.
 *   4. Blocks private, loopback, link-local, and cloud metadata IPs.
 */
export async function safeFetch(
  rawUrl: string,
  options: SafeFetchOptions = {},
): Promise<SafeFetchResponse> {
  const allowedPorts = options.allowedPorts ?? DEFAULT_ALLOWED_PORTS;
  const maxRedirects = options.maxRedirects ?? DEFAULT_MAX_REDIRECTS;
  const maxBytes = options.maxBytes ?? DEFAULT_MAX_BYTES;
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;

  let currentUrl = rawUrl;
  let redirectCount = 0;

  while (redirectCount <= maxRedirects) {
    // 1. Validate URL syntax and initial DNS
    const validation = await validateSafeUrlStrict(currentUrl, allowedPorts);
    if (!validation.safe || !validation.url) {
      throw new Error(`SSRF Blocked: ${validation.error}`);
    }

    const parsed = validation.url;
    const isHttps = parsed.protocol === "https:";
    const client = isHttps ? https : http;

    const response = await new Promise<{
      status: number;
      statusText: string;
      headers: Record<string, string>;
      bodyBuffer: Buffer;
      redirectLocation?: string;
    }>((resolve, reject) => {
      let isSettled = false;

      // Custom DNS lookup at socket connection time (Rebinding Protection)
      const customLookup: http.RequestOptions["lookup"] = (hostname, opts, cb) => {
        dns.lookup(hostname, { all: true }, (err, addresses) => {
          if (err) return (cb as any)(err, "", 4);
          for (const addr of addresses) {
            const check = isIpBlocked(addr.address);
            if (check.blocked) {
              return (cb as any)(new Error(`SSRF Connection Guard: Blocked IP ${addr.address} (${check.reason})`), "", 4);
            }
          }
          // Connect to the verified address
          const selected = addresses[0];
          (cb as any)(null, selected.address, selected.family);
        });
      };

      const reqOptions: http.RequestOptions = {
        method: options.method ?? "GET",
        headers: {
          "User-Agent": "AAS-Security-SafeFetch/3.0",
          Accept: options.allowedContentTypes ? options.allowedContentTypes.join(", ") : "*/*",
          ...(options.headers ?? {}),
          Host: parsed.host,
        },
        lookup: customLookup,
        timeout: timeoutMs,
      };

      if (isHttps) {
        (reqOptions as https.RequestOptions).servername = parsed.hostname;
      }

      const req = client.request(parsed, reqOptions, (res) => {
        const statusCode = res.statusCode ?? 0;
        const statusText = res.statusMessage ?? "";
        const resHeaders: Record<string, string> = {};

        for (const [key, val] of Object.entries(res.headers)) {
          if (typeof val === "string") resHeaders[key.toLowerCase()] = val;
          else if (Array.isArray(val)) resHeaders[key.toLowerCase()] = val.join(", ");
        }

        // Handle Redirects (301, 302, 303, 307, 308)
        if ([301, 302, 303, 307, 308].includes(statusCode) && resHeaders.location) {
          res.resume(); // discard body
          isSettled = true;
          return resolve({
            status: statusCode,
            statusText,
            headers: resHeaders,
            bodyBuffer: Buffer.alloc(0),
            redirectLocation: resHeaders.location,
          });
        }

        // Validate Content-Type if restricted
        if (options.allowedContentTypes && options.allowedContentTypes.length > 0) {
          const contentType = (resHeaders["content-type"] ?? "").toLowerCase().split(";")[0].trim();
          const isAllowed = options.allowedContentTypes.some((act) => act.toLowerCase() === contentType);
          if (contentType && !isAllowed) {
            res.destroy();
            isSettled = true;
            return reject(new Error(`Content-Type '${contentType}' is not in allowlist (${options.allowedContentTypes.join(", ")}).`));
          }
        }

        const chunks: Buffer[] = [];
        let totalBytes = 0;

        res.on("data", (chunk: Buffer) => {
          totalBytes += chunk.length;
          if (totalBytes > maxBytes) {
            res.destroy();
            if (!isSettled) {
              isSettled = true;
              return reject(new Error(`Response size exceeded limit of ${maxBytes} bytes.`));
            }
          }
          chunks.push(chunk);
        });

        res.on("end", () => {
          if (!isSettled) {
            isSettled = true;
            resolve({
              status: statusCode,
              statusText,
              headers: resHeaders,
              bodyBuffer: Buffer.concat(chunks),
            });
          }
        });

        res.on("error", (err) => {
          if (!isSettled) {
            isSettled = true;
            reject(err);
          }
        });
      });

      req.on("timeout", () => {
        req.destroy();
        if (!isSettled) {
          isSettled = true;
          reject(new Error(`Request timed out after ${timeoutMs}ms.`));
        }
      });

      req.on("error", (err) => {
        if (!isSettled) {
          isSettled = true;
          reject(err);
        }
      });

      if (options.body) {
        req.write(options.body);
      }
      req.end();
    });

    // If redirected, prepare for next hop
    if (response.redirectLocation) {
      redirectCount++;
      if (redirectCount > maxRedirects) {
        throw new Error(`SSRF Redirect Guard: Exceeded maximum allowed redirects (${maxRedirects}).`);
      }
      // Resolve relative redirects against current URL
      currentUrl = new URL(response.redirectLocation, currentUrl).toString();
      continue;
    }

    // Success response
    const bodyStr = response.bodyBuffer.toString("utf8");
    return {
      ok: response.status >= 200 && response.status < 300,
      status: response.status,
      statusText: response.statusText,
      headers: response.headers,
      finalUrl: currentUrl,
      text: async () => bodyStr,
      json: async () => JSON.parse(bodyStr),
    };
  }

  throw new Error(`SSRF Redirect Guard: Exceeded maximum allowed redirects (${maxRedirects}).`);
}
