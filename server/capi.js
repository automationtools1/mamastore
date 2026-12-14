// Radhey Interior — tiny Meta Conversions API relay (no dependencies, Node 18+).
// The browser posts {event, id, data} to /api/event (nginx → 127.0.0.1:PORT);
// this adds the access token (from /etc/radheyinterior/site.env, never from git)
// and the visitor's IP / user agent / _fbp / _fbc, then sends it to Meta with the
// same event id the browser Pixel used, so Meta counts it once.
"use strict";
const http = require("http");
const fs = require("fs");

const ENV_FILE = process.env.SITE_ENV || "/etc/radheyinterior/site.env";
const env = {};
try {
  for (const line of fs.readFileSync(ENV_FILE, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m) env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
} catch (e) {
  console.error("[capi] cannot read", ENV_FILE, e.message);
}
const PIXEL_ID = env.META_PIXEL_ID || "";
const TOKEN = env.META_CAPI_TOKEN || "";
const TEST_CODE = env.META_TEST_EVENT_CODE || "";
const PORT = Number(env.CAPI_PORT || 3911);
const DEBUG = env.CAPI_DEBUG === "1" || process.env.CAPI_DEBUG === "1";
const ALLOWED = new Set(["Contact", "PageView", "ViewContent"]);

const cookie = (header, name) => {
  const m = (header || "").match(new RegExp("(?:^|;\\s*)" + name + "=([^;]+)"));
  return m ? decodeURIComponent(m[1]) : undefined;
};
const clean = (v, max) => (typeof v === "string" ? v.slice(0, max) : undefined);

// Very small per-IP limit: 30 events / minute.
const hits = new Map();
setInterval(() => hits.clear(), 60_000).unref();

http.createServer((req, res) => {
  if (req.method !== "POST" || req.url !== "/api/event") { res.writeHead(404); return res.end(); }
  const ip = String((req.headers["x-forwarded-for"] || "").split(",")[0].trim() || req.headers["x-real-ip"] || req.socket.remoteAddress || "");
  const n = (hits.get(ip) || 0) + 1; hits.set(ip, n);
  if (n > 30) { res.writeHead(429); return res.end(); }
  let body = "";
  req.on("data", (c) => { body += c; if (body.length > 4000) req.destroy(); });
  req.on("end", async () => {
    res.writeHead(204); res.end(); // never make the visitor wait
    let b; try { b = JSON.parse(body); } catch { return; }
    if (!b || !ALLOWED.has(b.event) || typeof b.id !== "string") return;
    const data = b.data && typeof b.data === "object" ? b.data : {};
    const u = b.user && typeof b.user === "object" ? b.user : {};
    const fbFmt = (v) => (typeof v === "string" && /^fb\.\d\.\d+\.[\w.-]+$/.test(v) ? v.slice(0, 300) : undefined);
    const extId = typeof u.external_id === "string" && /^[a-f0-9]{64}$/.test(u.external_id) ? u.external_id : undefined;
    const event = {
      event_name: b.event,
      event_time: Math.floor(Date.now() / 1000),
      event_id: clean(b.id, 100),
      action_source: "website",
      event_source_url: clean(b.url, 500) || clean(req.headers.referer, 500),
      user_data: {
        client_ip_address: ip || undefined,
        client_user_agent: clean(req.headers["user-agent"], 400),
        fbp: fbFmt(cookie(req.headers.cookie, "_fbp")) || fbFmt(u.fbp),
        fbc: fbFmt(cookie(req.headers.cookie, "_fbc")) || fbFmt(u.fbc),
        external_id: extId ? [extId] : undefined,
      },
      custom_data: {
        content_name: clean(data.content_name, 150),
        content_category: clean(data.content_category, 60),
        method: clean(data.method, 20),
      },
    };
    const payload = { data: [event] };
    if (TEST_CODE) payload.test_event_code = TEST_CODE;
    if (DEBUG) console.log("[capi] event", JSON.stringify(payload));
    if (!PIXEL_ID || !TOKEN) return;
    try {
      const r = await fetch(`https://graph.facebook.com/v21.0/${PIXEL_ID}/events?access_token=${encodeURIComponent(TOKEN)}`, {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload),
      });
      if (!r.ok) console.error("[capi]", r.status, (await r.text()).slice(0, 300));
    } catch (e) {
      console.error("[capi] send failed:", e.message);
    }
  });
}).listen(PORT, "127.0.0.1", () => console.log(`[capi] listening on 127.0.0.1:${PORT}, pixel ${PIXEL_ID ? "set" : "MISSING"}, token ${TOKEN ? "set" : "MISSING"}`));
