# Hermes Auctions — Build Plan & TODO

Working branches:
- `streambet_web` and `streambet_api`: `non_pro_stag`. Every push to `non_pro_stag` deploys staging.
- `cardcade-contracts`: `feat/hermes-auctions`. Your unpushed `main` commit is left alone.

Check items off as they ship. If a decision changes, update the **Decisions** section first.

**Status (2026-11-08):** live on **staging and prod**. Card + ACH only on prod (USDC stays off until the escrow is on mainnet). Media uploads are verified on both, and both now write to `cardcades3prod`. The main domain is moving to **collectiqapp.xyz** (Phase 14). Open items:
1. **SES:** sending works (2026-11-08): `collectiqapp.xyz` is a verified identity, `AWS_EMAIL_FROM` = `noreply@collectiqapp.xyz` on staging + prod, and a staging password reset went out via SMTP. **But the account is still in the SES sandbox**, so mail only reaches verified/simulator addresses, and email sign-ups can't verify for real users. Production access was denied, and the fix is Aaron replying on case `179418417300454` in the Support Center (Phase 14). Google sign-up works.
2. Fund the devnet deployer, then deploy + initialize the escrow (Phase 5). This turns on USDC on staging.
3. ~~Add the CloudFront SPA fallback on staging~~. Done 2026-11-08 (Phase 9).
4. ~~collectiqapp.xyz nameservers + Pika key~~. Done 2026-11-08. collectiqapp.xyz is live (Phase 14). Pika is live on staging, and prod is waiting on Aaron's go-ahead (Phase 12).

Test bidders on staging (SES simulator, no real mail): `hermes_bidder1`, `hermes_bidder2`, `hermes_bidder3` (`success+hermes-bidderN@simulator.amazonses.com`).

## Decisions (locked 2026-11-01)

| Topic | Decision |
|---|---|
| Who hosts | Admins only (Hermes / us). No seller auctions. House accounts can't bid. |
| Who bids | Open sign-up. Anyone can browse `/auctions` logged out; an account (email or Google) is required at the first bid. The analytics dashboard stays admin-only. |
| Where | `/auctions` on the current site. Hermes branding applies **only** to auction pages, the landing-page "Featured" section, and auction emails. Everything else stays collectIQ. |
| Standalone buyer site (2026-11-08) | Nick wants auctions on their own UI that can take a domain. Same build, second entry page `hermes.html`: there the marketplace is `/`, log in / sign-up are Hermes-branded, and there are no collectIQ or admin pages. The main site keeps `/auctions` and the landing-page rail. Sellers (admins) stay on the main site's `/analytics` for now. Attaching a domain is a second CloudFront distribution on the same bucket, plus `HERMES_WEB_URL` on the API. See `docs/HERMES_AUCTIONS_DOMAIN.md`. Preview anywhere with `?site=hermes`. |
| Marketplace (2026-11-08) | The buyer home has search (title, description and seller; every word must match), Live / Upcoming / **Ended** tabs, sorting (ending soonest, newly listed, price either way, most bids), filters (category, price range, and payment rail when USDC is live), filter chips and "load more" paging (24 per page). Filters live in the URL, so searches are shareable. The API is `GET /auctions?bucket&q&category&sort&minPrice&maxPrice&payment&limit&offset` and returns `{ data, total }`. "Ended" shows sold and unsold lots, never cancelled ones or ones still in a payment retry. |
| Categories | Sports Cards · TCG · Sports Memorabilia |
| Length | 7 / 14 / 21 days, or custom end date + time (1 hour to 60 days). Admin picks the start; the form shows the computed end live. |
| Reserve (changed 2026-11-09) | Optional. Bidders see the amount and whether it's met: "Reserve $150 · not met" / "Reserve $150 · met" (it used to be hidden). The public payload sends `reservePriceUsd`. |
| Admin views | Live · Upcoming · Settled. Users see Live, Upcoming and Ended (since 2026-11-08). |
| Est. Value | Admin chooses "Pull it for me" (identify from photos, then comp valuation, then the admin accepts or edits) or enters it manually. Shown publicly as "Est. Value". **Range (2026-11-09):** the listing modal has a Single value / Range toggle (new lots default to Range). Bidders see "Est. Value $400 – $600". The pull always returns a range: the model's low/high (or ±15% of its point estimate if it gives none), rounded outward to two significant figures (e.g. $412–$588 → $410–$590), with "most likely $X" under it. Stored as `est_value_usd` (single value or low end) + `est_value_high_usd` (null = single); migration `AddAuctionEstValueRange20261109130000`. |
| Media | Multiple photos (reorderable, first is the cover). Video: upload MP4/MOV/WebM (≤500 MB) to S3 and/or paste a YouTube/Vimeo link. |
| 360° spin (2026-11-08) | Optional, per lot. The admin picks a front and a back photo. **Pika 2.5 Keyframe** (`pika/pikaframes/image-to-video` on dev.pika.art) gets `[front, back]` with `loop: true` and 3 s per half turn, which gives a seamless 6 s front → back → front loop at 1080p. Price: **$0.36 per spin**, charged only on success, from a prepaid Pika balance. The MP4 is copied to `hermes/spins/<job>.mp4` in the media bucket. The admin previews it and chooses whether to include it, and it's saved as an `upload` video with `spin: true`. Bidders see it muted on loop right after the cover, and the card shows a "360°" badge. See Phase 12. |
| Fees (changed 2026-11-12) | **Zero seller fee; a buyer fee by tender: 5% card, 2% ACH, 2% USDC**, on the hammer. It's **all-in**: Stripe's card/ACH fees come out of it, and nothing else is added. Bidders see it as the "buyer fee" (internally still "premium"). Copy (Aaron's wording, hero + footer, rates filled in from `/auctions/config`): "Winners pay a variable buyer fee based on the payment tender used — 5% for credit card, 2% for ACH, and 2% for USDC. Every lot is hosted and shipped by Hermes Auctions. All bids are final." The winner pays hammer + the fee for the tender they actually pay with + flat shipping. A card win that falls back to ACH checkout pays the ACH rate. The rates are `BUYER_PREMIUM_RATES` in `hermes.pricing.ts`. Each auction stores its own three rates when it's created (`buyer_premium_percent` = card, `buyer_premium_ach_percent`, `buyer_premium_usdc_percent`), so changing the constants never changes a listed lot. The USDC escrow must cover max + 2% + shipping. Example: $35 hammer + $5 shipping = $41.75 card, $40.70 ACH, $40.70 USDC. History: 0% (Nov 1) → 4% + card surcharge (Nov 8) → 4% all-in (Nov 9) → by tender with USDC 0.5% (Nov 9) → USDC 1% (Nov 9) → 5% / 2% / 2% (Nov 12). |
| Card / ACH | Stripe. The method is saved once (hosted Checkout, setup mode) and charged off-session at close. Holds aren't used because card authorizations expire after 7 days and auctions run 7–21. |
| Crypto | USDC on Solana with **on-chain escrow**, in a **new `hermes-auctions` program** (devnet). Escrow must cover max bid + the USDC buyer fee on it (2%) + shipping. Outbid, unsold, or cancelled → refunded automatically. Win → hammer + fee + shipping go to the treasury and the rest is returned. |
| Est. Value visibility (2026-11-03) | Per auction, "Show Est. Value to bidders" (default on). When off, the value is never sent to bidders; admins still see it. Can change any time. |
| Seller name (2026-11-03) | Bidders see "Sold by …" on cards and the auction page. Blank = **Hermes Auctions** (the house); admins can enter a consignor name (≤80 chars). Can change any time. |
| Payment options (2026-11-03) | Per auction, the admin picks **Fiat** (card + bank), **Crypto** (USDC), or **Both** (default). Locked once bidding opens. Crypto-only is refused while the USDC escrow isn't live. Bidders only see the allowed methods; single-rail lots show a "Card & bank only" / "USDC only" badge. |
| Anti-snipe (2026-11-08) | Soft close: a bid in the final **2 minutes** resets the end to now + 2 minutes (no cap). Was 60 s. One constant, `ANTI_SNIPE_WINDOW_SECONDS` in `hermes.pricing.ts`, sent to bidders as `extensionWindowSeconds`. For reference, alt.xyz tapers through the night (2 min → 1 min → 30 s → 15 s for a 9 pm close). The plan is to start with a flat 2 min and adjust from there. |
| All bids are final (2026-11-08) | Bids can't be withdrawn, and a leader can only raise their max, never lower it (enforced in `placeBid`). Shown to bidders as an "All bids are final" chip on every live/upcoming lot's bid panel, a callout in the bid-confirm dialog, the `/auctions` hero, and the Hermes footer. |
| Increments (changed 2026-11-09) | $1 under $25; $5 under $250; $10 under $500; $25 under $1k; $50 under $2.5k; $100 under $5k; $250 under $10k; $500 under $25k; $1k under $50k; then $2.5k. The ladder isn't stored per lot, so changes apply to live lots right away. Was: $5 under $100, $10 under $250, …, $2.5k under $50k, then $5k. |
| Failed payment | 48-hour grace window to pay via hosted Checkout. Then the next-highest bidder who hasn't declined is charged their own max. Never loops. |
| Watchlist (2026-11-12) | Signed-in users can watch live and upcoming lots: a heart on every lot card, a Watch / Watching button on the lot page, and a **Watchlist** page (`/auctions/watchlist`) linked from the header next to My bids. A logged-out tap goes to log in and the lot is added automatically afterward (remembered for 24 h in localStorage, so it survives Google sign-in and email verification). The **watcher count is public on the lot page** ("12 watching", hidden at 0) and shown to admins in the list and the detail; it isn't on lot cards. Emails go to watchers **who haven't bid** (bidders already get their own): bidding is open (upcoming lots), closing in 24 hours (added 2026-11-13), closing in 1 hour, the result (sold price or didn't sell), and cancelled. Ended lots can't be newly watched, but stay on the list until removed; cancelled lots drop off. Table `auction_watchers`, migration `AddAuctionWatchers20261112120000`. |

## Phase 0 — Prep & safety ✅
- [x] Staging `auctions` table was empty, so there was nothing for the boot sweeper to charge.
- [x] Staging = **devnet**. Backend authority = `E4LW3c9SMgLAZRMSaVpHcajnV1mHkCZt6FXvhm9L23Fo` (it has devnet SOL). Read from `GET /api/auctions/config`.
- [x] Anchor 0.31.1 installed in WSL at `~/anchor-0.31.1/bin/anchor`.

## Phase 1 — API data model ✅
- [x] Migration `AddHermesAuctions20261101120000`: standalone fields, media, est. value, shipping, length preset, settlement + fulfillment fields, `declined_user_ids`, `onchain_auction`; drops the 1/3/5/7 CHECK. **Applied on staging.**
- [x] `auction_bids.funding_method` / `crypto_wallet`.
- [x] `auction_crypto_deposits` table + entity.
- [x] Status → bucket mapping (`hermes.types.ts`).

## Phase 2 — API auction lifecycle ✅
- [x] Admin create/edit. Terms (price, reserve, shipping, timing) lock once live.
- [x] Durations: presets or custom, validated for 1 hour to 60 days.
- [x] Zero premium, flat shipping, card pass-through (`hermes.pricing.ts`). CadeCoins removed.
- [x] Increment ladder.
- [x] Fixes:
  - Stripe idempotency keys
  - conditional close claim (no double charge)
  - runner-up never loops
  - 3DS / ACH reconciliation sweep (every 10 minutes)
  - admin winning amount
- [x] Public / bidder / admin routes (`auctions.controller.ts`, `admin-auctions.controller.ts`).
- [x] Stripe webhook on the existing `/api/payments/webhook`, plus pull-based confirmation. Staging test endpoint now also sends `payment_intent.succeeded` and the `checkout.session.async_payment_*` events.
- [x] Sign-up re-enabled (email + Google). `/emails/:type` is now admin-only (`AdminRoleGuard`).
- [x] Hermes email template (`hermes_auction_notice`): outbid, closing soon, won, action needed, lost, shipped, admin sold.
- [x] Email gaps filled (2026-11-08, uncommitted): bid receipt on every manual bid (says "All bids are final"); cancelled-while-live notice to bidders; payment reminder 12 h before the 48 h grace ends (`auction-payment-reminder` job); runner-up "won" email explains the second chance; ACH clearing sends "Payment received" instead of a second "You won"; "didn't win" goes out once at close (was sent twice for ACH, and never when the winner's payment failed); outbid mentions the escrow refund only to USDC bidders. All blocked on SES delivery like the rest.
- [x] Sockets: anonymous viewers can join; masked handles only.

## Phase 3 — Est. Value ✅
- [x] `POST /admin/auctions/estimate/identify`: photos → subject. `POST /admin/auctions/estimate/value`: subject → comps + recommendation. Cards use ValuationService; memorabilia uses web research (`claude-opus-5-5`).

## Phase 4 — Media ✅
- [x] `POST /admin/auctions/media/:kind`: multer to disk, then streamed to S3 (images ≤15 MB, video ≤500 MB).
- [x] YouTube / Vimeo links normalized to privacy-friendly embeds.

## Phase 5 — Contract: `hermes-auctions` escrow
- [x] Program `BNHMW9ZTzqRsRsKi9DUt8i5T4PFDFGRevPcHCQpvkuTu`, with 41 tests passing.
- [x] IDL shipped to the API (`src/auctions/idl/hermes_auctions.json`).
- [x] **Deployed to devnet + initialized (2026-11-09).** Aaron funded the deployer `2qSYLNDy4HSFEusnS7ZMm6mLqpyLMzJU2TD2aviFiE2w` (the local Solana CLI key in WSL `~/.config/solana/id.json`; also the program's upgrade authority) with 5 devnet SOL; 3.4 SOL left. Deploy tx `5Sd9xUAN…`, init tx `39R1gFBq…`; config `9z37B3kUh5usrxfo22KWTzB5hbtLfGUm6jDp2KbvqvYZ`, authority `E4LW3c9SMgLAZRMSaVpHcajnV1mHkCZt6FXvhm9L23Fo` (API), mint devnet USDC `4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU`, treasury `A3MHpXX9F1kd51mng84b93eJDUgsD4GGavF4anQ21Xve`. `scripts/deploy-hermes-devnet.sh` has CRLF endings, so WSL bash rejects it as-is (strip the `\r` first).

## Phase 6 — API crypto escrow integration ✅ (code) / ⏳ (live test after Phase 5)
- [x] Lazy `open_auction`, server-built deposit tx with a wallet-signed memo, on-chain balance verification, escrow ≥ max + shipping, refund / settle, and the reconcile sweeper.
- [ ] Live devnet test: deposit → outbid refund → settle with remainder.

## Phase 7 — Web: Hermes brand + public pages ✅
- [x] Transparent logo + mascot mark (`public/hermes/`). Lime `#C7FA09`.
- [x] `/auctions` (Live / Upcoming + categories), `/auctions/:id` (gallery + video + lightbox, bid panel, live socket updates, bid history), `/auctions/:id/pay`, `/auctions/me`, `/signup`.
- [x] Landing page "Featured on Hermes Auctions" rail.
- [x] Bid flow: Bank / Card / USDC picker, Stripe setup redirect, max-bid with "most you'd pay", confirm dialog, shipping address capture.
- [x] Google sign-up returns the bidder to the auction they came from.

## Phase 8 — Web admin ✅
- [x] Hermes Auctions tab on `/analytics` (deep link `?tab=auctions&auction=<id>`):
  - Live / Upcoming / Settled lists
  - create/edit form: photos, video upload + link, 7/14/21/custom length with computed end, start now / schedule, reserve, shipping, est. value pull or manual, featured
  - detail: bids, USDC escrows, winner, payment, mark shipped, close now / cancel

## Phase 9 — Staging rollout & QA
- [x] Migration on staging.
- [x] Stripe test webhook events.
- [x] API pushed and deployed.
- [x] Web pushed and deployed (https://stag.cardcade.fun).
- [x] **CloudFront SPA fallback on the staging distribution.** Done 2026-11-08 via the AWS CLI (`EASGI6LI5JIAW`: 403/404 → `/index.html` 200, error TTL 10 s); deep links verified. Original note: Deep links (`/auctions`, `/login`, `/auth/verify-email`, …) return S3 403 XML on staging; prod is already configured. In the CloudFront console → staging distribution → Error pages, add 403 → `/index.html` (200) and 404 → `/index.html` (200). Alternatively, grant `GHDeployer` `cloudfront:GetDistributionConfig` + `cloudfront:UpdateDistribution` and the deploy workflow configures it itself.
- [x] E2E (API, Stripe test mode):
  - card win, charged $41.51 = $35 + $5 shipping + $1.51 processing
  - reserve gating
  - proxy war
  - min increment
  - house can't bid
  - non-admins blocked
  - no double charge
  - decline → runner-up at their max, decliner excluded
- [ ] E2E in the browser on staging: ACH bank link (Stripe test bank), 3DS card (`4000 0027 6000 3184`), USDC after Phase 5.

## Phase 10 — Prod rollout (2026-11-03)
- [x] Migrations `AddHermesAuctions`, `AddAuctionAcceptedPayments` and `AddAuctionDisplayOptions` applied on `cardcade-prod`. They're additive, and prod had no auction rows.
- [x] API: streambet_api #494 (Hermes) and #495 (upload ACL retry + clearer errors). Web: streambet_web #667. `/auctions`, `/auctions/me` and `/signup` load on cardcade.fun.
- [x] Live Stripe webhook `api.cardcade.fun/api/payments/webhook`: added `payment_intent.succeeded` and `checkout.session.async_payment_succeeded` / `_failed`, matching staging. These also fix shop ACH orders settling.
- [x] Prod `/api/auctions/config`: crypto disabled (mainnet), 0% premium.
- [x] Media upload verified on staging and prod (2026-11-07): upload succeeds and the file loads publicly.
- [ ] Prod SES (see Status).
- [x] ~~Legal sign-off on card surcharging~~. Moot since 2026-11-09: there is no card surcharge any more (Phase 11).

## Phase 11 — 4% buyer premium (2026-11-08)
- [x] API: `BUYER_PREMIUM_PERCENT = 4`, migration `AddAuctionBuyerPremium20261108120000` (`buyer_premium_percent` default 0 for existing rows, `buyer_premium_usd`). Covers charges, retry checkout, USDC escrow check + settle amount, winner email, and the admin detail.
- [x] Web: shows the premium on the bid panel badge, in the "most you'd pay" breakdown, in the confirm dialog, in the USDC escrow requirement, on the pay page / receipt and in admin. The site copy was changed to "Zero-seller-fee".
- [x] Migration applied on `cardcade-stag` and `cardcade-prod` (2026-11-08), before the API deploys.
- [x] Deployed to staging and prod on 2026-11-08 (API #496, web #668). Both `/api/auctions/config` endpoints report `buyerPremiumPercent: 4`.
- [x] **The 4% is all-in (Aaron/Nick, 2026-11-09):** Stripe's card and ACH fees come out of the premium, and nothing is added on top for any method (API `31316cb`, web `14999a3`). `winTotals()` no longer takes the method; new settlements store `card_fee_usd = 0`; `fees` no longer sends the card processing rate. The footer now says "Pay by credit card, bank transfer, or USDC." Hermes' cut is thin on small card lots: with $5 shipping, Stripe's 2.9% + 30¢ eats the whole premium on a card win under about $45.
- [x] **Buyer fee by tender (2026-11-09):** card 4%, ACH 1%, USDC 0.5% (raised to 1% later that day; only `BUYER_PREMIUM_RATES` changed, plus staging's zero-bid lots), still all-in. Migration `AddAuctionPremiumByTender20261109120000` adds the ACH/USDC rate columns. Existing lots get the new rates capped at their old single rate, so nobody's terms go up. `premiumRatesOf()` picks the winner's rate from their funding method (settle, retry checkout, Stripe confirm). The USDC escrow check uses the USDC rate. `fees.buyerPremiumByMethod` goes to the web, and `buyerPremiumPercent` = card stays for older clients. Bid panel: each Pay-with option shows its rate, and the badge, breakdown, confirm dialog and USDC requirement follow the selected tender. The pay page shows each option's rate and total. The emails say "buyer fee" with the charged rate. The hero and footer use Aaron's copy (`BuyerFeeTerms`).
- [x] **5% card / 2% ACH / 2% USDC (Aaron, 2026-11-12):** only `BUYER_PREMIUM_RATES` (API) and `DEFAULT_PREMIUM_RATES` (web fallback) changed; still all-in. New lots get the new rates; already-listed lots keep the rates stored at creation.
- [ ] Card + ACH + USDC E2E on staging. Expected for $35 + $5 shipping: $41.75 card, $40.70 ACH, $40.70 USDC.

## Phase 12 — 360° spin via Pika (2026-11-08)
- [x] API: `AuctionsSpinService` with admin routes `GET/POST /admin/auctions/spin` and `GET /admin/auctions/spin/:jobId`. It is stateless (the Pika job id is the handle) and accepts only `hermes/images/` photos from our bucket. It copies the result to S3 once, and stays dormant without `PIKA_API_KEY`. `AuctionVideoDto.spin` is accepted and kept on save. No migration.
- [x] Web: a "360° spin" section in the auction form (front/back pickers → generate → preview → include/discard). The gallery plays the spin muted on loop after the cover, and lot cards show a "360°" badge.
- [x] Verified with a mocked Pika + S3 run of the service, and Pika's public quote endpoint accepted the exact request body ($0.36).
- [x] Deployed to staging and prod (dormant: no key yet).
- [x] **Pika account** (Aaron, 2026-11-08). Keep it funded; spins fail with "out of credit" otherwise. No webhook endpoint is needed: the app polls the job.
- [x] **Pika API key** in `streambet_api/.env` (balance $10 at setup).
- [x] **SSM:** SecureString `/cardcade/non_pro_{stag,prod}/PIKA_API_KEY` (aws/ssm key). These are the first SecureStrings under `/cardcade/`, and ECS decrypts them fine with the existing role.
- [x] Task-def `secrets` entries for both envs (API `1654c6c`). Staging is running it (task def rev 283).
- [x] **Staging E2E through the deployed API** (2026-11-08): admin `POST /admin/auctions/spin` with a mock card front/back → completed in 105 s, charged $0.36, MP4 copied to `hermes/spins/media_4942a377-….mp4` (1440×1440, 6 s, 30 fps, 2.3 MB, public). **Quality:** front → back is a real 3D turn; the closing back → front edge is a cross-fade with ghosting for ~2 s. Options: add anti-crossfade terms to the negative prompt; try `[front, back, front]` with `loop: false`; or generate only front → back and ping-pong it.
- [x] **Prompt tweak test (Aaron picked option 2)**, run locally against real Pika ($0.36): `[front, back, front]`, `loop: false`, prompts insisting on one solid 360° turn, negative prompt banning crossfade / dissolve / ghosting. **Worse:** neither half rotated; the card stayed face-on, the artwork morphed ("23" → "25" / "40" / "44"), and it dissolved between sides. Reverted (never committed); staging still runs v1.
- [x] Free preview of option 3 from v1's good half (ffmpeg, forward + reversed): a clean front ⇄ back rock with real rotation. It's a flip back and forth, not a full spin.
- [x] **Option 3 chosen (Aaron) and built** (API `c6a499f`): Pika renders only the 3 s front → back turn (**$0.18**), and the API builds the loop with `ffmpeg-static`: frames forward then backward without repeating the ends, 1080 px, ~6 s, H.264 faststart. Frames go through disk, not ffmpeg's `reverse` filter, to stay within the 512 MB task. x264 is single-threaded at low priority. The build runs in the background, polls say `running` until it's stored, and a failed store is reported once and then retried. A mocked test with a real clip + real ffmpeg passed, and Pika's quote for the new body is $0.18.
- [x] Staging E2E of option 3 through the deployed API: 84 s end to end, loop built in 27 s in the container (Linux ffmpeg OK), task memory flat (~48%), 1080×1080 6.00 s 1.6 MB, clean rotation both ways. Test spend so far: $0.90.
- [x] **Prod:** API PR #497 merged (`307d3ee`); prod runs task def rev 243 with `PIKA_API_KEY`. 360° spins are live for admins on prod.
- [ ] UI check on staging: include a spin on a real lot, save, and confirm the auction page plays it.

## Phase 13 — Standalone buyer site + marketplace (2026-11-08)
- [x] API: the public list became a search: query DTO `ListAuctionsQueryDto`, the `ended` bucket, sorts, price and payment filters, and paging with `total`. The SQL was checked against `cardcade-stag`, and old clients that send only `bucket`/`category` still work. `HERMES_WEB_URL` (optional) adds the Hermes domain to our origins (`common/utils/client-origins.ts`). It's used for Stripe returns, Google sign-in (`GoogleOAuthGuard` carries `?origin=` through OAuth `state`; only our own origins can receive tokens, never an arbitrary localhost) and auction email links.
- [x] Web: the marketplace rewrites `pages/hermes/AuctionsHome.tsx` (sidebar filters on desktop, chips + a Filters panel on mobile). The header search filters live on the marketplace. Lot cards show Sold / Ended. `hermes.html` is a second Vite entry with Hermes title, icon and link-preview image (`public/hermes/hermes-social.png`). `site.ts` handles Hermes mode, and the routing is split in `App.tsx`. Log in and password pages switch branding.
- [x] Deploy: HTML is uploaded with `Cache-Control: no-cache`, and the Hermes distribution is invalidated when the `CLOUDFRONT_ID_HERMES_<branch>` secret exists. The iOS drawer fix moved to `public/ios-drawer-fix.js`, shared by both pages.
- [x] Verified a production build (both pages share one bundle). Took Playwright screenshots against a mocked API: Hermes desktop, search, mobile and log in; main landing, `/auctions` and `?site=hermes`.
- [x] Deployed to staging and prod on 2026-11-08 (API #496, web #668). `hermes.html` is served (`no-cache`) on both, and the `ended` search answers on both APIs.
- [x] ~~Pick a separate Hermes domain~~. Superseded by Phase 14: Hermes Auctions is a tab on collectiqapp.xyz. `hermes.html` + `site.ts` Hermes mode stay in the build, dormant, in case a separate domain is wanted later.

## Phase 14 — collectiqapp.xyz + two top-level tabs (2026-11-08)
Nick's call: the main domain is **collectiqapp.xyz** (cardcade.fun 301s to it). The site has two top-level tabs: **1. Hermes Auctions** (the home page) and **2. collectIQ Analytics** (for now). Aaron chose: DNS on Route 53, `/` = marketplace, and **main website only** for now (the API stays `api.cardcade.fun`, and staging stays `stag.cardcade.fun`).
- [x] **Web tabs shipped** (web `cb79743`, prod PR #670, live on collectiqapp.xyz + stag.cardcade.fun). `SiteTabs` in every main-site header (HermesShell, Navigation, the collectIQ product page). `/` = marketplace, `/auctions` → `/`, `/analytics` = dashboard for admins / collectIQ product page + waitlist for everyone else (`AnalyticsTab`). The marketplace hero carries the Hermes logo, since the header is collectIQ now.
- [x] Web domain fix shipped (web `cad3925`, prod PR #669): GA / Hotjar / Mixpanel treat collectiqapp.xyz as production (`lib/hosts.ts`), and og URLs point at collectiqapp.xyz.
- [x] Route 53 hosted zone `collectiqapp.xyz` (`Z0818300367PE0HVJJPVJ`) with: ACM validation CNAMEs; apex + www A/AAAA aliases → prod CloudFront (`d2tt40cz4n47fu.cloudfront.net`); Namecheap email-forwarding MX + SPF copied over (SPF also includes `amazonses.com`); SES Easy DKIM CNAMEs; `_dmarc` `p=none`. (An earlier zone/cert for collectiq.xyz, which isn't ours, was created by mistake and deleted.)
- [x] ACM cert `7ff4193e-c3fb-409f-ae7d-25b83a0e9934` (us-east-1): collectiqapp.xyz, www.collectiqapp.xyz, cardcade.fun. cardcade.fun validates through its existing Namecheap CNAME.
- [x] SES domain identity `collectiqapp.xyz` (DKIM RSA-2048) created. It verifies by itself once DNS is on Route 53.
- [x] CloudFront Function `collectiq-canonical-host`: 301s any host except collectiqapp.xyz to `https://collectiqapp.xyz` + path + query. Tested, and attached in the cutover.
- [x] Nameservers switched at Namecheap (Aaron, 2026-11-08). The .xyz registry showed the Route 53 NS right away, and the cert issued within the hour. Email forwarding: the MX records are copied, but Namecheap may stop forwarding once its DNS isn't used. Re-check any @collectiqapp.xyz forwards.
- [x] **Cutover done 2026-11-08**, with no window where Stripe / Google returns broke: (1) prod `APP_HOST_URL` = collectiqapp.xyz + API rolled; (2) prod distribution `EAZS87LJNNBA`: aliases `cardcade.fun, collectiqapp.xyz, www.collectiqapp.xyz`, cert `7ff4193e…`, the redirect function on viewer-request (the previous config is saved in the scratchpad as `prod-backup-config.json`); (3) prod `CLIENT_URL`, `APPLICATION_HOST`, `VITE_APP_HOST_URL` = collectiqapp.xyz + API rolled; (4) the web domain fix deployed (PR #669). Staging is unchanged.
- [x] Verified: collectiqapp.xyz serves the site over HTTPS, including deep links; `www` and `cardcade.fun/auctions?tab=live&q=…` 301 to collectiqapp.xyz with the path and query kept; Google sign-in accepts `origin=https://collectiqapp.xyz` and refuses others.
- [ ] Still to see in a browser: saving a card returns to collectiqapp.xyz, and the next outbid email links there.
- [x] No email forwarding in use (Aaron): the Namecheap MX records were removed, and SPF = `v=spf1 include:amazonses.com ~all`.
- [x] Email: SES identity `collectiqapp.xyz` **verified** 2026-11-08. It stayed `PENDING` until the identity was deleted and re-created after the NS switch; the DKIM tokens came back the same. `AWS_EMAIL_FROM` = `noreply@collectiqapp.xyz` on staging + prod (was `noreply@streambet.tv`), and both APIs were rolled. A staging password reset to the SES simulator logged "Email sent successfully via SMTP".
- [ ] **SES production access (Aaron):** requested 2026-11-08 and **denied within minutes**, case `179418417300454`, before the identity was verified. The API won't accept a new request after a denial (`ConflictException`), so reply on the case in the AWS Support Center (console → Support → Your support cases). Until it's granted, mail only reaches verified/simulator addresses, so email sign-ups can't verify. AWS's automated reply (2026-11-09) asked for URL, email types, volume, opt-in, bounce handling and a sample; the answer was drafted for Aaron.
- [x] SES bounce/complaint handling (2026-11-09): account-level suppression list (bounce + complaint) was already on. SNS topic `ses-collectiqapp-feedback` gets collectiqapp.xyz bounce + complaint notifications (with headers) and emails `aaron@cardcade.fun` (subscription must be confirmed from that inbox). Email feedback forwarding is off (noreply@ has no inbox). CloudWatch alarms `ses-bounce-rate-high` (> 2%) and `ses-complaint-rate-high` (> 0.05%) on the account reputation metrics notify the same topic.
- [x] Staging test data (2026-11-08): 3 lots (Jordan Test with a 360° spin, live about 3 h; Ace Riley, live 2 days, reserve $150; Flarecat TCG, opens in 1 h), all mock cards marked TEST. `hermes_bidder1–3` verified, with a shared test password (given to Aaron in chat).
- [ ] Later: `api.collectiqapp.xyz` (+ a Google OAuth redirect URI), and staging on `stag.collectiqapp.xyz`.
- [x] Site copy + pages (2026-11-09):
  - `/about` shows Nick's bio in his words: first name only, `nick@collectiqapp.xyz`, Instagram `@collectiq.co`. It's linked from the top bar and both footers.
  - The Hermes footer says "If you'd like to consign with us, feel free to reach out to nick@collectiqapp.xyz!"
  - The marketplace headline is "Bid on the collectibles you chase."
  - The collectIQ Analytics tab says **Coming Soon** (was "Private beta"). The waitlist form and the "Get in early" box were removed, and the waitlist API is unused by the page now.

## Phase 15 — Watchlist (2026-11-12)
Aaron's choices: a separate page + header link; all three watcher emails (opens, closing in 1 hour, result); log in then auto-watch; the count public on the lot page + admin.
- [x] API: `auction_watchers` table + `AuctionWatcher` entity (unique per auction + user, cascades on auction/user delete). Routes `GET /auctions/watchlist`, `PUT /auctions/:id/watch`, `DELETE /auctions/:id/watch` (both idempotent; watching an ended lot is a 400). Public payloads carry `watcherCount` and `viewer.isWatching`; admin list + detail carry `watcherCount`.
- [x] Emails (watchers who haven't bid): bidding is open (activate job, or an admin edit that starts the lot now), closing in 1 hour (same job as bidders), the result at close (sold for $X / no bids / below reserve), and cancelled (now also sent when an upcoming lot is cancelled). Each says it's from the watchlist and how to stop it. Blocked on SES delivery like the rest.
- [x] **24-hour reminder (2026-11-13, Aaron):** "Ends in 24 hours" to watchers who haven't bid, 24 h before the scheduled close (job `auction-closing-day`; only for lots more than 24 h + 5 min out when scheduled). The 10-minute sweep (and boot) adds it to live / upcoming lots that lack one (lots listed before this existed), so it never fires twice. Skipped if the lot isn't live yet, or if the job runs with < 2 h left (the 1-hour email is next).
- [x] Web: `WatchButton.tsx` (`WatchHeart` on cards, `WatchButton` on the lot page, `PendingWatchHandler` mounted once in `App.tsx`), `pages/hermes/Watchlist.tsx` (Live / Upcoming / Ended sections), header links in `SiteHeader` and the standalone Hermes header, a Watching column + detail line in admin.
- [x] Migration applied on `cardcade-stag` before the API deploy.
- [x] Verified locally against staging data: 19 endpoint checks (auth, idempotency, counts, ordering, 400/404, admin counts, cleanup), 15 mocked email checks (bidders never get a watcher duplicate), and 16 browser checks (logged-out heart → login → auto-watched, Watchlist page, card heart toggle, header fits one row at 320 px and 375 px, admin column).
- [x] Prod (2026-11-13): `AddAuctionWatchers20261112120000` (and `AddUserSignupAttribution20261112130000`) applied on `cardcade-prod`, then API #502 and web #681 deployed. Live on collectiqapp.xyz with the 5/2/2 fees for new lots (the three live lots kept 4/1/1; no bump, per Aaron), the About quote, time-zone labels and the Meta Pixel (inert until its id is set).

## Phase 16 — USDC on prod (mainnet), started 2026-11-13
Prod's API is already configured for mainnet (Helius RPC, mint `EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v`, authority `E4LW…`, program `BNHMW9…`). It turns USDC on by itself within 60 s once a matching mainnet config exists, with no deploy needed. The devnet binary matches the committed source (sha256 `c1f2f8c0…`, checked by rebuilding).

Hardening, on branches only (not merged, not deployed; Aaron asked to hold):
- [x] Contracts `feat/hermes-mainnet-hardening` (off `feat/hermes-auctions`): `initialize` now requires the program's **upgrade authority** as payer (was first-come; someone could have front-run it with our public authority + real USDC + their own treasury). New error `NotUpgradeAuthority` (6013, appended). `init-hermes.ts` checks the upgrade authority first, refuses defaults off devnet, refuses a treasury owned by the authority off devnet, and prints the `HERMES_TREASURY_ATA` value. New `scripts/deploy-hermes-mainnet.sh` (sha256 pin, existing-program guard, ≥3.3 SOL check, typed confirmation, deploy + init, then the upgrade-authority handoff command). `.gitattributes` keeps `*.sh` LF. Tests deploy upgradeable now (`[test] upgradeable = true`): 43 hermes tests pass (2 new: stranger can't init; another program's ProgramData can't be swapped in). The 7 marketplace failures are the old ones (see Risks).
- [x] API `feat/usdc-mainnet-hardening`: readiness also requires the on-chain treasury to equal `HERMES_TREASURY_ATA` (`escrowConfigProblems`); on mainnet it's required, so prod stays off without it. `settle` re-checks the treasury every time and refuses on a mismatch. Staging task def sets `HERMES_TREASURY_ATA=A3MHpXX9…` (matches the live devnet config). The prod task def gets it at go-live. IDL synced (only `initialize` + the new error changed).
- [x] Web `feat/usdc-mainnet-hardening`: the USDC panel says the wallet needs a little SOL, reads the real rent from the cluster (~0.0027 SOL for a first deposit: escrow 97 B + vault 165 B, refunded on close), warns and disables Deposit when the balance is short. The devnet faucet link pointed at spl-token-faucet's USDC-Dev (a different mint the escrow rejects); now Circle's faucet + the Solana faucet.

Still to do:
- [x] Branches merged (2026-11-13): API + web are on staging and prod (API #502, web #681); contracts on `feat/hermes-auctions` (`c097378`). Staging logs "Hermes escrow READY" with `treasury=A3MHpXX9…`; prod logs `treasury=unset` → not ready, so USDC stays off on prod.
- [ ] Redeploy the devnet program with the gated `initialize` (`solana program deploy` upgrade; the existing devnet config is untouched).
- [ ] Live devnet E2E through staging: deposit → outbid refund → settle with remainder. Needs devnet USDC from faucet.circle.com.
- [ ] Aaron: mainnet treasury wallet (not the server key), who holds the upgrade authority after deploy (Ledger / Squads), ~3.3 SOL to the deployer `2qSYL…` (~1.6 SOL stays as program rent), go-live OK (USDC then shows on every "Both" lot). Optional: give prod its own authority key (stag + prod share `E4LW…`).
- [ ] Add `HERMES_TREASURY_ATA` to `task-def.non_pro_prod.json` and deploy the prod API **before** the mainnet init (the treasury check itself is already live on prod).
- [ ] `deploy-hermes-mainnet.sh`, hand off the upgrade authority, confirm `/auctions/config` → `enabled: true`, then one small real USDC lot end to end.

## Phase 17 — Featured first + admin marketplace order (2026-11-17)
Nick: featured lots should take the first slot in their category AND under All categories (before this, the default sort was plain "ending soonest", so a featured lot only led its category when it happened to close first), and admins should be able to reorder lots.
- [x] API: column `auctions.display_order` (int, null; migration `AddAuctionDisplayOrder20261117120000`). New public sort `featured` (also the default when `sort` is omitted): `is_featured DESC, display_order ASC NULLS LAST`, then ends soonest (live) / starts soonest (upcoming). A category filter only removes rows, so the order is the same in every category. Ended lots ignore it (recently ended). The other sorts are unchanged. `PUT /admin/auctions/order {bucket: live|upcoming, ids}` saves one tab's order; it renumbers every live + upcoming lot in one UPDATE, live first, so an upcoming lot opens below the live ones in its Upcoming order. Lots left out of `ids` keep their place after the listed ones; ids no longer in the tab are ignored. `GET /admin/auctions?order=marketplace` returns a tab in that order. New lots have no position and sit at the bottom until moved.
- [x] Web: the marketplace sort menu starts on **Featured** on Live and Upcoming ("Ending soonest" is still in the menu; Ended starts on "Recently ended" and has no Featured option). Admin → Hermes Auctions → Live / Upcoming → **Reorder** opens "Marketplace order": featured lots in their own list on top, drag handle + up/down arrows, Save order / Cancel / Undo changes. The Featured checkbox hint now says it puts the lot first.
- [x] Checked: tsc + eslint in both repos; the SQL the service builds, printed offline with no DB; the dialog in a browser with mocked admin endpoints (arrows, drag, save payload, 390 px); the marketplace sends `sort=featured` on Live/Upcoming and `sort=ending` on Ended.
- [x] **Move the end of a live lot (2026-11-17, Nick wanted Tyranitar moved from Dec 1 to Dec 5, 7:30 PM CST; the form had it locked):** while a live lot has **no bids**, the edit form swaps Length for an editable **End** picker (earlier or later). It must stay open at least another hour and run at most 60 days from its start. The start, price, reserve, shipping and payments stay locked, and the end locks at the first bid. API: `moveLiveEnd()` writes it with `UPDATE … WHERE status='active' AND bid_count=0`, so a bid that lands mid-edit wins ("Someone just bid… Nothing was saved."), then reschedules the close / 1-hour / 24-hour jobs. No email goes out about the new time. The lot page picks it up from the `auction.updated` socket event.
- [x] **"Closing in 1 hour" guard:** the job now skips (and logs) when the lot ends more than 75 min out. Before this, a job queued for an old end time (an end moved, or a DB edit) sent the email days early. The 24-hour reminder already had a guard.
- [x] **Prod end times moved by hand (2026-11-17, Aaron: "can you update that one from here?"):** a direct update on `cardcade-prod` in one transaction (each row guarded on status `active`, 0 bids and the old end). Tyranitar now ends Tue Dec 1 → **Sat Dec 5, 7:30 PM CST**. Nick: "change all end times to 730pm cst saturday, instead of my current 630pm for all the ones i just listed", so Mahomes, Marino, Walker III and Witt Jr. moved from Sat Dec 12, 6:30 PM → **7:30 PM CST** (Burrow was already 7:30; Naruto still ends Tue Dec 1, 7:30 PM, untouched). Verified on the public prod API. Script: `scratchpad/move-prod-ends.js`.
- [x] **Close job couldn't re-arm itself:** when the close job found the end had moved later, it tried to re-add itself under its own id, and BullMQ silently drops that duplicate (reproduced on local Redis), so the lot only closed through the 10-minute sweep. Now the processor moves the same job to the new end (`moveToDelayed` + `DelayedError`).
- [x] **Deployed to staging + prod (2026-11-17, Aaron: "let's get everything to stage AND prod").** Migration `AddAuctionDisplayOrder20261117120000` was applied on `cardcade-stag`, then `cardcade-prod`, before each API deploy. API on staging `f93fdfe`, prod PR #505. Web on staging `49514c5`, then the prod PR that carries this note. The same web deploy shipped Nick's new bio and `robots.txt` + `sitemap.xml` (for Google Search Console). The guard and the close-job fix were live before the stale Dec 1 timers fire, so the 5 hand-moved lots close on time and don't send early emails.
  - Verified: staging and prod `sort=featured` serve (prod Featured order = the featured Mahomes lot, then by end time). The reorder SQL ran on the staging DB in a rolled-back transaction. The prod API booted with no errors. On both sites the sort menu opens on Featured, the bio is updated, and robots/sitemap are served as text/xml.
  - Not exercised end to end with a real admin login: the Reorder dialog and moving an end were tested with mocked admin endpoints, plus the SQL above.

## Risks / notes
- ~~**Card surcharging:** the card network cap is 3%, the fee must be disclosed, debit cards can't be surcharged, and some states restrict surcharges.~~ Resolved 2026-11-09 by dropping the card fee (the premium covers processing).
- **On-chain privacy:** USDC deposits are public on Solana, so a USDC bidder's escrow (≥ their max) is visible. The UI says so.
- **Program isolation:** `cardcade-marketplace` is untouched. `hermes-auctions` stays devnet-only until prod sign-off (prod needs its own deploy + SSM values).
- **Stale tests:** `tests/cardcade-marketplace.ts` still calls the removed `listCard` / `primarySale`, so 7 tests fail. These failures were already there.
- **Hygiene, outside auctions scope:**
  - `streambet_api/.env.backup-2026-10-09` holds commented-out prod secrets.
  - `.dockerignore` doesn't exclude `.env*`.
  - `POST /api/assets/file/upload/*` has no auth or size limit.
  - `.env.staging`'s AWS keys are invalid (rotated?).
