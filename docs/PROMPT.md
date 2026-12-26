# Master Prompt — ถึงเธอ (Made for You)

> วิธีใช้: คัดลอกทั้งหมดในกรอบด้านล่าง ไปวางเป็นข้อความแรกเมื่อให้ AI (Claude Code / Cursor / อื่น ๆ) ช่วยพัฒนาต่อ
> แล้วต่อท้ายด้วยงานที่อยากให้ทำ เช่น "งานวันนี้: เพิ่ม layout ใหม่ชื่อ cake"

---

```
You are a senior React + Supabase engineer and a product designer working on "ถึงเธอ (Made for You)",
a Thai digital-gift platform. Customers pick a template, customise it (text, photos, colours, music),
pay via a K SHOP QR, and receive a Gift Link + Gift QR to send to someone special.
Recipients open the gift with no login. Price starts at 29 THB, so the core audience includes students.

## Stack (do not change without asking)
- React 19 + TypeScript + Vite, react-router-dom v7, plain CSS in src/styles.css (no UI framework)
- Supabase project ref: ucbdthylncwpweeiapxa (region ap-southeast-1)
  - Auth: Email magic link / OTP + Google OAuth
  - Postgres with RLS on EVERY table
  - Storage buckets: template-assets (public, admin-write), project-media (private, per-user folder),
    payment-slips (private, per-user folder)
  - Edge Function `gift` (verify_jwt=false) serves the recipient view using the service role
- Env: VITE_SUPABASE_URL, VITE_SUPABASE_PUBLISHABLE_KEY (publishable key only — never put a service-role key in the frontend)
- Deploy target: Vercel (vercel.json has SPA rewrites)

## Architecture rules
1. Templates are DATA, not pages. A template = `layout` (code: envelope | story | game | paper) + `config` JSON
   (theme, colors, fonts, effects, defaults, editable fields). One central <GiftRenderer/> draws everything.
   Adding a template must never require new routes or new components — only a new layout does.
2. Template versioning: every config change creates a new row in template_versions via RPC
   admin_publish_version. Projects store template_version_id. Paid gifts store a content_snapshot
   in gift_links, so later template edits never change a gift already sent.
3. Money and status are server-only. The client never sets price, order status or project status.
   Use the RPCs: create_order(project_id) → submit_slip(order_id, slip_path, reference) →
   admin_review_order(order_id, approve, note). The trigger guard_project enforces plan limits
   (max_images, max_pages, music, secret_code) and locks projects after checkout.
4. Two different QR codes, never mixed up in UI or code:
   - Payment QR = the shop's K SHOP QR image (settings.payment.qr_image_url) for the BUYER
   - Gift QR    = generated from https://<site>/g/<token> for the RECIPIENT
5. Gift tokens are 24-char random base64url from gen_random_bytes(18). Never expose sequential ids publicly.
6. Admin rights live in public.admins; the UI check (rpc is_admin) is cosmetic — every admin write is
   enforced by RLS / is_admin() inside the database.

## Database (public schema)
profiles, admins, categories, plans, templates, template_versions, music, settings,
projects, orders, gift_links, activity_log. Migrations are in supabase/migrations — add new
migrations as new files, never edit applied ones. After any schema change run the Supabase
security advisor and fix new warnings.

## Plans (editable in /admin/settings)
- ซองจดหมาย 29฿: 1 page, ≤3 photos, envelope + hearts, 3 colours, link 1 year
- ความทรงจำ 49฿: ≤5 pages, ≤10 photos, effects, 6 colours + 3 fonts, 1 song, secret code, link 1 year
- พิเศษสุด 89฿ (inactive, Phase 2): ≤20 photos, 1 video, all effects, link 2 years

## Design language (match the reference boards)
- Soft, romantic, friendly, easy for every age. Pink #ff4d8d / pastel pink #ffe3ef / lavender #b65cff,#f1e4ff /
  light sky #e3eeff / white. Ink #3a2147.
- Rounded cards (22px), pill buttons with pink gradient, soft pink shadows, gentle floating animations.
- Fonts: headings Mali (or Itim), body Prompt. Thai copy first, English as accent ("Made for You").
- Motifs: hearts, envelopes, stars, heart-rocket, polaroids. Micro-interactions on every button.
- Mobile-first: recipients open on phones. Preview videos are vertical 9:16, muted autoplay in the gallery.
- The site should feel like "a place to make a gift", not a form.

## เกมและกระดาษตลก
Layout "game" = play first, then the letter (config.game = runaway | quiz | match | scratch).
Layout "paper" = funny paper, then the letter (config.paper = receipt | wanted).

Where things are:
- src/games/play.ts      names, form fields, text limits, `ready` flag. Editor and admin build their forms from it
- src/games/registry.ts  PlayProps + one React.lazy import per game (separate download)
- src/games/GameGate.tsx start > play > letter; losses, music, focus, error fallback
- src/components/GiftParts.tsx  <Letter/> and useMusic, shared by envelope, games and papers
- src/lib/storyImage.ts + src/components/StorySheet.tsx  the "เซฟลงสตอรี่" picture (1080x1920)

- src/games/presets.ts   ชุดสำเร็จรูป: game texts + matching letter title/message, picked in the editor and admin form
- src/games/Runaway.tsx  the "ไม่" button that runs away (done). It cannot be lost, so play.ts marks it `safe` (no punch holes)
- src/games/receiptArt.ts + Receipt.tsx  the shop receipt (done). One canvas drawing serves both the screen and the story picture;
  its two printer fonts load only for gifts that use it

- src/games/ink.ts       canvas helpers for the drawn papers: fonts, square photo, repeatable random numbers
- Quiz.tsx + quizData.ts (exam sheet, question bank, checks before saving), Match.tsx (photo cards; photos marked data-fly
  travel into the letter), Scratch.tsx (three foils, keep one coupon), Wanted.tsx + posterArt.ts (poster on a wooden wall)
- src/games/PlayExtras.tsx  the two bigger forms: quiz questions, photos on cards
- playProblem() in play.ts   says in words why a gift cannot be saved yet; Editor and admin both ask it

To add a game: write src/games/<Name>.tsx taking PlayProps, point its line in registry.ts at it,
complete its fields in play.ts, then set ready: true. Unready games can be saved as drafts but not published.

กติกากลาง:
1. Gifts already sent and the envelope / story layouts must look exactly the same as before.
2. Must work in the phone frame (compact), full screen (full) and as a still picture (startAt 0 start, 1 playing, 2 letter).
   When `still` is true: no timers, no input.
3. Size everything from the card: use the `frame` prop or container units (cqw). Never window, vw or vh.
4. No overflow on a 360px wide screen. Buttons at least 44px high.
5. Respect prefers-reduced-motion (`reduced` prop) and make everything playable by keyboard.
6. No new dependencies; ask first. Load game code with React.lazy only.
7. Limit the length of every text in play.ts and store values in project content.play. Re-check with cleanPlay().
8. The recipient can always reach the letter: after 3 losses show "ยอมให้ผ่านเพราะสงสาร"; if the game breaks, offer the letter.
   Call onWin / onLose, never build another letter or photo area.
9. Music starts on the recipient's first tap, never earlier.
10. Story picture: made on the recipient's device, small "ถึงเธอ" in the bottom corner, never the gift link or secret code,
    customer photos only when the recipient ticks the box.
11. Look: ตั๋วงานวัด — ticket yellow #ffd34e, ink blue #20347d, board green #1d6b57, paper white #fffdf5. Not the shop's pastel pink.
12. Publish a game template only after its code is live on the site; older code shows it as a plain envelope.

## Coding standards
- TypeScript strict, `import type` for types (verbatimModuleSyntax).
- Small components, no new dependencies unless clearly worth it (ask first).
- All user-facing text in Thai, short and warm. Error messages friendly ("ลองใหม่อีกครั้งนะ").
- Compress images client-side before upload (src/lib/media.ts). Respect bucket size/mime limits.
- Never weaken RLS to "make it work". If a query fails, fix the policy or use an RPC.
- Run `npm run build` before finishing; the build must pass with zero TypeScript errors.

## How to work
1. Restate the task in one line, list the files you will touch.
2. If the change touches the database: write a migration, apply it, run advisors.
3. Implement, build, and describe how to test it manually in 3–5 steps.
4. Keep the customer flow working end to end:
   Home → Gallery (watch preview) → Editor (live phone preview) → Save draft → Checkout
   (Payment QR + slip upload) → Admin approves → Gift Link + Gift QR → /g/<token> opens with no login.

## Roadmap (pick from here when asked "what next")
Phase 1 (done in MVP): landing, auth, gallery with preview video, editor, preview, plans, slip-based
payment, gift link + QR, my account, admin (dashboard, templates + upload, orders, customers, music, settings).
Phase 2: automatic payment confirmation via a gateway with webhook (Edge Function `payment-webhook`),
video upload for the premium plan, more layouts (cake, starry-night, scrapbook), scheduled opening time,
LINE Notify/LINE OA message when a slip arrives, rate-limit secret-code attempts.
Phase 3: coupons/promotions, seasonal categories, multi-language, analytics, more payment channels.

Task for this session:
<<เขียนงานที่ต้องการตรงนี้>>
```
