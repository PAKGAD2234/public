import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

// Public endpoint for recipients: returns a paid gift by its random token.
// Deployed with verify_jwt = false. Uses the service role server-side only.
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "method not allowed" }, 405);

  let token = "", code = "";
  try {
    const body = await req.json();
    token = String(body.token ?? "").trim();
    code = String(body.code ?? "").trim();
  } catch { return json({ error: "bad request" }, 400); }
  if (!/^[A-Za-z0-9_-]{16,64}$/.test(token)) return json({ error: "not found" }, 404);

  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false },
  });

  const { data: link } = await admin
    .from("gift_links")
    .select("id, content_snapshot, secret_code, views, is_active, expires_at")
    .eq("token", token)
    .maybeSingle();

  if (!link || !link.is_active) return json({ error: "not found" }, 404);
  if (link.expires_at && new Date(link.expires_at) < new Date()) return json({ error: "expired" }, 410);

  if (link.secret_code) {
    if (!code) return json({ locked: true });
    if (code !== link.secret_code) return json({ locked: true, wrong: true });
  }

  const snap = link.content_snapshot as Record<string, any>;
  const content = { ...(snap.content ?? {}) };

  // Sign private customer images for 6 hours
  const images: any[] = Array.isArray(content.images) ? content.images : [];
  const paths = images.map((i) => i?.path).filter((p) => typeof p === "string");
  let signed: Record<string, string> = {};
  if (paths.length) {
    const { data } = await admin.storage.from("project-media").createSignedUrls(paths, 60 * 60 * 6);
    for (const s of data ?? []) if (s.path && s.signedUrl) signed[s.path] = s.signedUrl;
  }
  content.images = images.map((i) => ({ ...i, url: signed[i?.path] ?? null })).filter((i) => i.url);

  if (content.music?.id) {
    const { data: m } = await admin.from("music").select("title, artist, file_url").eq("id", content.music.id).maybeSingle();
    content.music = m ? { ...content.music, ...m } : null;
  }

  await admin.from("gift_links").update({ views: (link.views ?? 0) + 1 }).eq("id", link.id);

  return json({ layout: snap.layout, config: snap.config ?? {}, content });
});
