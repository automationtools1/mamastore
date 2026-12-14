// Radhey Interior — Meta Conversions API relay + junk-lead job (Node 18+, no dependencies).
//
// Browser → POST /api/event (nginx → 127.0.0.1:PORT) with {event, id, url, data, user}.
//   Contact / ViewContent / QualifiedLead → forwarded to Meta with the same event id the
//                                   browser Pixel used (Meta counts it once).
//   Visit (internal)              → only remembered here, never sent to Meta.
// Every 10 minutes: a visitor seen ≥ JUNK_AFTER_HOURS (default 8) ago who never
// clicked Call / WhatsApp gets one server-side "JunkLead" event.
//
// The access token comes from /etc/radheyinterior/site.env — never from git.
"use strict";
const http = require("http");
const fs = require("fs");
const path = require("path");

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
const DATA_DIR = env.DATA_DIR || "/var/lib/radheyinterior";
const JUNK_AFTER_MS = Number(env.JUNK_AFTER_MS || 0) || Number(env.JUNK_AFTER_HOURS || 8) * 3600_000;
const CHECK_EVERY_MS = Number(env.JUNK_CHECK_MS || 10 * 60_000);
const KEEP_MS = 3 * 86_400_000; // forget visitors after 3 days
const FORWARD = new Set(["Contact", "ViewContent", "QualifiedLead"]);

// ---- visitor store (small JSON file) ----
const DB_FILE = path.join(DATA_DIR, "visitors.json");
let visitors = {};
try { fs.mkdirSync(DATA_DIR, { recursive: true }); visitors = JSON.parse(fs.readFileSync(DB_FILE, "utf8")); } catch { visitors = {}; }
let dirty = false;
function save() {
  if (!dirty) return;
  dirty = false;
  try { fs.writeFileSync(DB_FILE + ".tmp", JSON.stringify(visitors)); fs.renameSync(DB_FILE + ".tmp", DB_FILE); }
  catch (e) { console.error("[capi] cannot save visitors:", e.message); }
}
setInterval(save, 30_000).unref();
process.on("SIGINT", () => { save(); process.exit(0); });
process.on("SIGTERM", () => { save(); process.exit(0); });

const cookie = (header, name) => {
  const m = (header || "").match(new RegExp("(?:^|;\\s*)" + name + "=([^;]+)"));
  return m ? decodeURIComponent(m[1]) : undefined;
};
const clean = (v, max) => (typeof v === "string" ? v.slice(0, max) : undefined);
const fbFmt = (v) => (typeof v === "string" && /^fb\.\d\.\d+\.[\w.-]+$/.test(v) ? v.slice(0, 300) : undefined);

async function sendToMeta(event) {
  const payload = { data: [event] };
  if (TEST_CODE) payload.test_event_code = TEST_CODE;
  if (DEBUG) console.log("[capi] event", JSON.stringify(payload));
  if (!PIXEL_ID || !TOKEN) return false;
  try {
    const r = await fetch(`https://graph.facebook.com/v21.0/${PIXEL_ID}/events?access_token=${encodeURIComponent(TOKEN)}`, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload),
    });
    if (!r.ok) {
      // Meta echoes the token in some errors — never let it reach the log.
      const msg = (await r.text()).replace(/EAA[A-Za-z0-9]+/g, "EAA…(hidden)").slice(0, 300);
      console.error("[capi]", event.event_name, r.status, msg);
      return false;
    }
    return true;
  } catch (e) {
    console.error("[capi] send failed:", String(e.message).replace(/EAA[A-Za-z0-9]+/g, "EAA…(hidden)"));
    return false;
  }
}

// Very small per-IP limit: 60 requests / minute.
const hits = new Map();
setInterval(() => hits.clear(), 60_000).unref();

http.createServer((req, res) => {
  if (req.method !== "POST" || req.url !== "/api/event") { res.writeHead(404); return res.end(); }
  const ip = String((req.headers["x-forwarded-for"] || "").split(",")[0].trim() || req.headers["x-real-ip"] || req.socket.remoteAddress || "");
  const n = (hits.get(ip) || 0) + 1; hits.set(ip, n);
  if (n > 60) { res.writeHead(429); return res.end(); }
  let body = "";
  req.on("data", (c) => { body += c; if (body.length > 4000) req.destroy(); });
  req.on("end", () => {
    res.writeHead(204); res.end(); // never make the visitor wait
    let b; try { b = JSON.parse(body); } catch { return; }
    if (!b || typeof b.event !== "string") return;
    const data = b.data && typeof b.data === "object" ? b.data : {};
    const u = b.user && typeof b.user === "object" ? b.user : {};
    const extId = typeof u.external_id === "string" && /^[a-f0-9]{64}$/.test(u.external_id) ? u.external_id : undefined;
    const userData = {
      client_ip_address: ip || undefined,
      client_user_agent: clean(req.headers["user-agent"], 400),
      fbp: fbFmt(cookie(req.headers.cookie, "_fbp")) || fbFmt(u.fbp),
      fbc: fbFmt(cookie(req.headers.cookie, "_fbc")) || fbFmt(u.fbc),
      external_id: extId ? [extId] : undefined,
    };
    const url = clean(b.url, 500) || clean(req.headers.referer, 500);

    // Remember the visitor (for the junk-lead job). Keyed by the hashed visitor id.
    if (extId) {
      const now = Date.now();
      const v = visitors[extId] || (visitors[extId] = { first: now, contacted: false, junk: false });
      v.last = now;
      v.url = v.url || url;
      v.user = { ...v.user, ...Object.fromEntries(Object.entries(userData).filter(([, x]) => x)) };
      if (b.event === "Contact" || b.event === "QualifiedLead") v.contacted = true;
      dirty = true;
    }

    if (!FORWARD.has(b.event) || typeof b.id !== "string") return;
    sendToMeta({
      event_name: b.event,
      event_time: Math.floor(Date.now() / 1000),
      event_id: clean(b.id, 100),
      action_source: "website",
      event_source_url: url,
      user_data: userData,
      custom_data: {
        content_name: clean(data.content_name, 150),
        content_category: clean(data.content_category, 60),
        method: clean(data.method, 20),
        lead_type: clean(data.lead_type, 30),
      },
    });
  });
}).listen(PORT, "127.0.0.1", () => {
  if (TOKEN && (TOKEN.indexOf("EAA", 3) !== -1 || !/^EAA[A-Za-z0-9]+$/.test(TOKEN))) console.error("[capi] WARNING: META_CAPI_TOKEN looks wrong (pasted twice, or has spaces/quotes)");
  console.log(`[capi] listening on 127.0.0.1:${PORT}, pixel ${PIXEL_ID ? "set" : "MISSING"}, token ${TOKEN ? "set" : "MISSING"}, junk after ${JUNK_AFTER_MS / 3600_000}h, visitors ${Object.keys(visitors).length}`);
});

// ---- junk-lead job ----
let running = false;
async function junkJob() {
  if (running) return;
  running = true;
  try {
    const now = Date.now();
    let sent = 0;
    for (const [id, v] of Object.entries(visitors)) {
      if (now - (v.last || v.first) > KEEP_MS) { delete visitors[id]; dirty = true; continue; }
      if (v.contacted || v.junk || now - v.first < JUNK_AFTER_MS) continue;
      const ok = await sendToMeta({
        event_name: "JunkLead",
        event_time: Math.floor(now / 1000),
        event_id: "junk_" + id.slice(0, 24),
        action_source: "website",
        event_source_url: v.url,
        user_data: v.user || { external_id: [id] },
        custom_data: { lead_type: "junk", reason: "no_call_or_whatsapp_8h" },
      });
      if (ok || !TOKEN) { v.junk = true; dirty = true; sent++; }
    }
    if (sent) console.log(`[capi] JunkLead sent for ${sent} visitor(s)`);
    save();
  } finally {
    running = false;
  }
}
setTimeout(junkJob, Math.min(60_000, CHECK_EVERY_MS)).unref();
setInterval(junkJob, CHECK_EVERY_MS).unref();
