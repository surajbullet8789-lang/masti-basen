// Bridges an incoming web Request to the original MastiBase Express-style app.
import app from "./app";
import { db } from "./db";
import { createRes } from "./shims/express";

const CORS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS, PATCH",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, x-api-key, X-Requested-With, Range, Accept",
  "Access-Control-Expose-Headers": "Content-Range, Accept-Ranges, Content-Length, Content-Type",
};

export async function handleLegacy(request: Request): Promise<Response> {
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });

  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const url = new URL(request.url);
  const bucket = supabaseAdmin.storage.from("uploads");

  // Media files: serve from Lovable Cloud storage via a signed link (supports video seeking).
  if (url.pathname.startsWith("/uploads/")) {
    const name = decodeURIComponent(url.pathname.slice("/uploads/".length));
    const { data, error } = await bucket.createSignedUrl(name, 60 * 60 * 24 * 7);
    if (error || !data) {
      return Response.json({ success: false, error: "Media file not found" }, { status: 404, headers: CORS });
    }
    return new Response(null, { status: 302, headers: { ...CORS, Location: data.signedUrl, "Cache-Control": "public, max-age=3600" } });
  }

  // Load the permanent database state.
  const { data: row } = await supabaseAdmin.from("app_state").select("data").eq("id", 1).maybeSingle();
  db.__dirty = false;
  db.__hydrate(row?.data);

  const headers: Record<string, string> = {};
  request.headers.forEach((v, k) => (headers[k.toLowerCase()] = v));
  headers["host"] = headers["x-forwarded-host"] || url.host;
  if (!headers["x-forwarded-proto"]) headers["x-forwarded-proto"] = url.protocol.replace(":", "");

  const query: Record<string, any> = {};
  url.searchParams.forEach((v, k) => {
    if (k in query) query[k] = ([] as any[]).concat(query[k], v);
    else query[k] = v;
  });

  let body: any = {};
  let formData: FormData | undefined;
  const ct = headers["content-type"] || "";
  if (!["GET", "HEAD"].includes(request.method)) {
    try {
      if (ct.includes("application/json")) body = await request.json();
      else if (ct.includes("multipart/form-data") || ct.includes("application/x-www-form-urlencoded")) {
        formData = await request.formData();
        formData.forEach((v, k) => {
          if (typeof v === "string") body[k] = k in body ? ([] as any[]).concat(body[k], v) : v;
        });
      } else {
        const t = await request.text();
        if (t) { try { body = JSON.parse(t); } catch { body = t; } }
      }
    } catch {
      body = {};
    }
  }

  const req: any = {
    method: request.method,
    url: url.pathname + url.search,
    originalUrl: url.pathname + url.search,
    path: url.pathname,
    baseUrl: "",
    query,
    params: {},
    body,
    headers,
    protocol: headers["x-forwarded-proto"],
    hostname: url.hostname,
    ip: headers["cf-connecting-ip"] || headers["x-forwarded-for"] || "",
    _formData: formData,
    get(n: string) { return headers[n.toLowerCase()]; },
    header(n: string) { return headers[n.toLowerCase()]; },
    _saveUpload: async (name: string, file: File, type: string) => {
      const { error } = await bucket.upload(name, file, { contentType: type, upsert: true });
      if (error) throw new Error(`Upload failed: ${error.message}`);
    },
  };
  const res = createRes();

  const result: any = await (app as any).handle(req, res);
  if (!res.ended) {
    if (result?.err) {
      console.error("[MastiBase] Unhandled error:", result.err);
      res.status(500).json({ success: false, error: result.err?.message || "Server error" });
    } else {
      res.status(404).json({ success: false, error: "Endpoint not found" });
    }
  }

  if (db.__dirty) {
    const { error } = await supabaseAdmin
      .from("app_state")
      .upsert({ id: 1, data: db.__snapshot() as any, updated_at: new Date().toISOString() });
    if (error) console.error("[MastiBase] Failed to save data:", error.message);
  }

  const out = new Headers(res.headers);
  Object.entries(CORS).forEach(([k, v]) => { if (!out.has(k)) out.set(k, v); });
  return new Response(request.method === "HEAD" ? null : res.body, { status: res.statusCode, headers: out });
}
