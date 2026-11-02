# Changelog

Versions follow the project convention: a new phase or major feature bumps the middle number (v0.5.0 to v0.6.0), smaller fixes bump the last one (v0.2.0 to v0.2.1). Each release is a tag on `main`.

## Unreleased (Phase 5: hardening)

- **Two-step login** (#39): staff need a 6-digit code from an authenticator app (plus one-time recovery codes) to use the dashboard, point of sale, staff API and Django admin. Set up under **Account → Two-step login**; optional for customers. `STAFF_REQUIRE_TWO_FACTOR` turns the requirement off; `make reset-2fa EMAIL=…` or the admin's **Reset two-step login** action helps someone who lost their phone.
- **Infinite scroll at scale** (#40): the shop loads further products by cursor instead of page number, so deep scrolling stays fast with a large catalog and products added meanwhile don't repeat or go missing.
- **Media on S3** (#41): with `USE_S3=true`, product photos are served from S3 through a CDN and cached for a year; customers' return photos go in a private folder with links that expire after an hour. Setup steps in [configuration](docs/configuration.md#media-on-s3).
- **Analytics** (#42): Plausible (cookie-free) or Google Analytics 4, off until `NEXT_PUBLIC_PLAUSIBLE_DOMAIN` or `NEXT_PUBLIC_GA_MEASUREMENT_ID` is set. Tracks product views, searches, add to cart, checkout started and orders placed with their value.
- **Browser tests, accessibility and page-speed budget** (#43): `make e2e` and a new CI workflow run the production build on a throwaway copy (port 8090, own database). Playwright places a real order on desktop and phone, axe checks 14 pages for WCAG 2.1 AA problems, and Lighthouse enforces a budget.
- **Accessibility fixes** found by the audit: stronger colour contrast (the orange accent is a shade darker, grey text one step darker), labelled sign-in and sign-up fields, a named account link and sort menu on phones. Every audited page now scores 100 for accessibility in Lighthouse.
- **SEO:** the shop and every product have a meta description, sent in the page head to every visitor, and the homepage banner image loads first.

## v0.6.1: Email verification, one local setup, documentation

- **Documentation** (#38): owner's guide, configuration reference, API overview and this changelog.
- **Email verification** (#36): new accounts get a confirmation link (valid 3 days); Google sign-ins count as verified; signed-in customers with an unconfirmed email see a banner with a resend link. Checkout isn't blocked.
- **One local setup** (#37): the production-like stack on http://localhost:8080 is the default, run with `make up` / `make admin` / `make seed`. Fixes `NEXT_PUBLIC_*` values (Google sign-in, contact details) not reaching the local build, and nginx returning 502 after a rebuild.

## v0.6.0: Running the store (Phase 4)

- **Owner dashboard** (#32) at `/dashboard` for staff: today's and 7-day sales, 14-day revenue chart, order queue, orders awaiting payment, low stock, best sellers. Order queue with status tabs, search and one-click next steps; order detail with mark paid, cancel and a printable packing slip. Daily 07:00 low-stock email. Store time zone is Africa/Kampala.
- **Returns and refunds** (#33): customers request returns within 7 days of delivery (items, reason, up to 3 photos); staff approve or reject, receive (restocks) and record the refund; each step emails the customer.
- **Branded Django admin** (#34): logo and colours, a "today at a glance" row, status badges, product thumbnails, stock list with inline restocking.
- **Sales reports** (#35): revenue by day, category, payment method and channel for any period; orders CSV export.

## v0.5.0: Promotions (Phase 3)

- **Voucher codes** (#29): percent (with cap) or fixed amount, minimum spend, dates, overall and per-customer limits; checked server-side; released when an order is cancelled.
- **Flash sales** (#30): time-boxed sale price with a unit cap; homepage rail with countdown and "% sold" bars, `/flash-sales` page, product page timer.
- **Server-side cart and abandoned-cart email** (#31): signed-in carts follow the customer across devices; one reminder after 24 hours.

## v0.4.0: Trust and discovery (Phase 2)

- **Ratings and reviews** (#26) from verified buyers, with a Bayesian "Top rated" sort.
- **Saved items and recently viewed** (#27).
- **Typo-tolerant search** (#28) with suggestions (Postgres trigram), product JSON-LD, sitemap and robots.

## v0.3.0: Checkout that works in Uganda (Phase 1)

- **Delivery zones, pickup stations and order tracking** (#19) with an order timeline.
- **Payments** (#22, #24): MTN MoMo and Airtel Money through Flutterwave, cash on delivery, pay at pickup, bank transfer, card (Stripe); one-page checkout.
- **SMS order updates** (#25) through Africa's Talking.
- **Production build on your machine** (#20), About and Contact redesign and auth rate limits that actually apply (#23), filter sidebar that stays reachable (#21).

## v0.2.1: Phase 0 polish

- Consistent "Add to cart" buttons, confirm password at sign-up, infinite scroll, Jiji-style account settings, Google account linking (#18).
- Demo data: ~1,000 seeded products with a safe clear (#16); search as you type (#15); account page redesign (#14); Nald Store branding (#12).

## v0.2.0: Marketplace redesign

- Storefront redesigned as a general marketplace (departments, Jiji-style product page and cards) and dependency security patches (#11).

## v0.1.0

- Initial platform: Django REST API, Next.js storefront, Postgres, Redis, Celery, Docker.
