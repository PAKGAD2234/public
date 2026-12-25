import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

// Telegram slip review for the shop owner.
//   POST /telegram           { action: "notify", order_id }  customer, after submit_slip
//                            { action: "setup" | "status" }   admin, from /admin/settings
//   POST /telegram/webhook   Telegram -> us (button presses)
// verify_jwt = false: users are checked with auth.getUser; the webhook must carry the
// secret_token we registered with setWebhook, and button presses are accepted only from the owner's chat.

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

const BOT = Deno.env.get("TELEGRAM_BOT_TOKEN") ?? "";
const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const admin = createClient(SUPABASE_URL, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });

async function tg(method: string, body: Record<string, unknown> | FormData) {
  const res = await fetch(`https://api.telegram.org/bot${BOT}/${method}`, body instanceof FormData
    ? { method: "POST", body }
    : { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const data = await res.json();
  if (!data.ok) throw new Error(`telegram ${method}: ${data.description}`);
  return data.result;
}

async function sha256Hex(s: string | ArrayBuffer) {
  const buf = typeof s === "string" ? new TextEncoder().encode(s) : new Uint8Array(s);
  const h = await crypto.subtle.digest("SHA-256", buf);
  return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
// derived from the bot token, so there is no second secret to manage
const webhookSecret = () => sha256Hex("thuengthoe-webhook:" + BOT);

const esc = (s: unknown) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const bkk = (d: string | Date) => new Date(d).toLocaleString("th-TH", { timeZone: "Asia/Bangkok", dateStyle: "medium", timeStyle: "short" });

async function chatId(): Promise<number | null> {
  const { data } = await admin.from("telegram_config").select("chat_id").eq("id", 1).maybeSingle();
  return data?.chat_id ?? null;
}

async function currentUser(req: Request) {
  const jwt = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!jwt) return null;
  const { data } = await admin.auth.getUser(jwt);
  return data?.user ?? null;
}

async function isAdmin(userId: string) {
  const { data } = await admin.from("admins").select("user_id").eq("user_id", userId).maybeSingle();
  return !!data;
}

const ORDER_SELECT = "id, user_id, amount_thb, status, slip_path, slip_hash, reference, created_at, tg_message_id, project:projects(title, template:templates(name)), plan:plans(name)";

// ---------- customer: send the slip to the owner ----------
async function notify(userId: string, orderId: string) {
  const { data: o } = await admin.from("orders").select(ORDER_SELECT).eq("id", orderId).eq("user_id", userId).maybeSingle();
  if (!o) return json({ error: "order not found" }, 404);
  const chat = await chatId();
  if (!chat) return json({ ok: false, reason: "not_configured" });
  return json(await sendSlip(o, chat));
}

// deno-lint-ignore no-explicit-any
async function sendSlip(order: any, chat: number) {
  if (order.status !== "awaiting_review" || !order.slip_path) return { ok: false, reason: "not awaiting review" };
  const userId = order.user_id;

  const { data: file, error } = await admin.storage.from("payment-slips").download(order.slip_path);
  if (error || !file) throw error ?? new Error("slip missing");
  const bytes = await file.arrayBuffer();
  const hash = await sha256Hex(bytes);
  if (order.tg_message_id && order.slip_hash === hash) return { ok: true, already: true };

  const { data: dups } = await admin.from("orders").select("id").eq("slip_hash", hash).neq("id", order.id)
    .in("status", ["awaiting_review", "paid"]).limit(1);
  const { data: prof } = await admin.from("profiles").select("display_name, email").eq("id", userId).maybeSingle();

  const caption = [
    `💌 <b>สลิปใหม่</b> · <b>${esc(order.amount_thb)} บาท</b>`,
    `แพ็กเกจ: ${esc(order.plan?.name)}`,
    `ผลงาน: ${esc(order.project?.title || order.project?.template?.name)}`,
    `ลูกค้า: ${esc(prof?.display_name || "-")} ${esc(prof?.email || "")}`,
    order.reference ? `เลขอ้างอิง: <code>${esc(order.reference)}</code>` : "",
    `เวลา: ${bkk(new Date())}`,
    dups?.length ? `\n⚠️ <b>รูปสลิปนี้เคยถูกส่งมากับออเดอร์อื่นแล้ว</b>` : "",
    `\nเช็กยอดเงินเข้าในแอปธนาคารก่อนกดอนุมัตินะ`,
  ].filter(Boolean).join("\n");

  const form = new FormData();
  form.append("chat_id", String(chat));
  form.append("photo", new Blob([bytes], { type: file.type || "image/jpeg" }), "slip.jpg");
  form.append("caption", caption);
  form.append("parse_mode", "HTML");
  form.append("reply_markup", JSON.stringify({
    inline_keyboard: [[{ text: "✅ อนุมัติ", callback_data: `ok:${order.id}` }, { text: "❌ ไม่ผ่าน", callback_data: `no:${order.id}` }]],
  }));
  const msg = await tg("sendPhoto", form);
  await admin.from("orders").update({ slip_hash: hash, tg_message_id: msg.message_id }).eq("id", order.id);
  return { ok: true };
}

// ---------- admin: connect the bot to the owner's chat ----------
async function setup() {
  const me = await tg("getMe", {});
  await tg("deleteWebhook", { drop_pending_updates: false });
  // deno-lint-ignore no-explicit-any
  const updates: any[] = await tg("getUpdates", { limit: 100, allowed_updates: ["message"] });
  const last = updates.reverse().find((u) => u.message?.chat?.type === "private");
  const existing = await chatId();
  const chat = last?.message?.chat?.id ?? existing;
  if (!chat) return json({ ok: false, reason: "no_message", bot: me.username });

  await admin.from("telegram_config").upsert({ id: 1, chat_id: chat, updated_at: new Date().toISOString() });
  await tg("setWebhook", {
    url: `${SUPABASE_URL}/functions/v1/telegram/webhook`,
    secret_token: await webhookSecret(),
    allowed_updates: ["callback_query", "message"],
  });
  await tg("sendMessage", { chat_id: chat, text: "💌 เชื่อมต่อร้านถึงเธอสำเร็จ!\nต่อไปสลิปจากลูกค้าจะเด้งมาที่นี่ พร้อมปุ่มอนุมัติ" });

  // slips that arrived before the bot was connected
  const { data: waiting } = await admin.from("orders").select(ORDER_SELECT)
    .eq("status", "awaiting_review").is("tg_message_id", null).order("created_at").limit(20);
  let sent = 0;
  for (const o of waiting ?? []) {
    try { if ((await sendSlip(o, chat)).ok) sent++; } catch (e) { console.error("backlog", o.id, e); }
  }
  return json({ ok: true, bot: me.username, sent });
}

async function status() {
  const me = await tg("getMe", {});
  return json({ ok: true, bot: me.username, connected: !!(await chatId()) });
}

// ---------- Telegram: button presses ----------
async function webhook(req: Request) {
  if (req.headers.get("x-telegram-bot-api-secret-token") !== await webhookSecret()) return json({ error: "forbidden" }, 403);
  // deno-lint-ignore no-explicit-any
  const upd: any = await req.json().catch(() => ({}));
  const owner = await chatId();

  if (upd.message?.chat?.id) {
    if (upd.message.chat.id === owner) {
      await tg("sendMessage", { chat_id: owner, text: "บอทนี้ใช้แจ้งเตือนสลิปของร้านถึงเธอ 💌 สลิปใหม่จะเด้งมาพร้อมปุ่มอนุมัติ" });
    }
    return json({ ok: true });
  }

  const cb = upd.callback_query;
  if (!cb) return json({ ok: true });
  if (!owner || cb.from?.id !== owner || cb.message?.chat?.id !== owner) {
    await tg("answerCallbackQuery", { callback_query_id: cb.id, text: "ไม่มีสิทธิ์" });
    return json({ ok: true });
  }

  const m = /^(ok|no):([0-9a-f-]{36})$/i.exec(String(cb.data ?? ""));
  if (!m) return json({ ok: true });
  const [, act, orderId] = m;

  const { data: order } = await admin.from("orders").select("id, status").eq("id", orderId).maybeSingle();
  let result: string;
  if (!order) result = "ไม่พบออเดอร์นี้";
  else if (order.status === "paid") result = "✅ ออเดอร์นี้อนุมัติไปแล้ว";
  else if (order.status !== "awaiting_review") result = "ออเดอร์นี้ไม่ได้รอตรวจแล้ว";
  else if (act === "ok") {
    const { error } = await admin.rpc("fulfill_order", { p_order_id: orderId, p_note: "อนุมัติผ่าน Telegram" });
    result = error ? `เกิดข้อผิดพลาด: ${error.message}` : `✅ อนุมัติแล้ว · ${bkk(new Date())}\nลูกค้าได้ลิงก์ + QR ของขวัญแล้ว`;
  } else {
    const { error } = await admin.rpc("reject_order", { p_order_id: orderId, p_note: "ร้านตรวจไม่พบยอดโอน กรุณาตรวจสอบและแนบสลิปใหม่" });
    result = error ? `เกิดข้อผิดพลาด: ${error.message}` : `❌ ไม่ผ่าน · ${bkk(new Date())}\nลูกค้าจะเห็นให้แนบสลิปใหม่`;
  }

  await tg("answerCallbackQuery", { callback_query_id: cb.id, text: result.split("\n")[0] });
  const caption = `${cb.message.caption ?? ""}\n\n${result}`.slice(0, 1024);
  await tg("editMessageCaption", {
    chat_id: owner, message_id: cb.message.message_id, caption, reply_markup: { inline_keyboard: [] },
  }).catch(() => {});
  return json({ ok: true });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "method not allowed" }, 405);
  try {
    if (new URL(req.url).pathname.endsWith("/webhook")) {
      if (!BOT) return json({ ok: true });
      return await webhook(req);
    }
    const user = await currentUser(req);
    if (!user) return json({ error: "login required" }, 401);
    if (!BOT) return json({ ok: false, reason: "no_token" });
    const body = await req.json().catch(() => ({}));
    const action = String(body.action ?? "");
    if (action === "notify") return await notify(user.id, String(body.order_id ?? ""));
    if (action === "setup" || action === "status") {
      if (!(await isAdmin(user.id))) return json({ error: "admin only" }, 403);
      return action === "setup" ? await setup() : await status();
    }
    return json({ error: "bad action" }, 400);
  } catch (e) {
    console.error(e);
    return json({ error: "internal error" }, 500);
  }
});
