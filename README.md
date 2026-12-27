# CC Art House

CC Art House is the codebase behind CC Art Works, a storefront and virtual exhibition for handmade paintings, personalized gifts, and commissioned artwork. The museum gives visitors a way to discover the studio's work remotely and continue to the same catalogue used by the shop.

[Live storefront](https://cc-art-house.netlify.app/) · [Virtual Museum](https://cc-art-house.netlify.app/gallery)

![CC Art Works studio artwork](public/studio-hero-scene.webp)

## Features

- Searchable catalogue, category and budget filters, product galleries, wishlist, and cart.
- Customer sign-in, order history, wallet, referrals, and custom-art quote tracking.
- Cash-on-delivery checkout, coupons, gift wrapping, and personalized photo uploads. Razorpay integration requires separate configuration and acceptance testing.
- A guided 3D museum, first-person exploration, and a WebGL-independent Gallery View.
- Admin tools for catalogue, commissions, fulfillment, promotions, and store configuration.

## Architecture

Next.js App Router and TypeScript handle the storefront, admin pages, server actions, and API routes. React Three Fiber and Three.js render the museum. Supabase provides authentication, PostgreSQL, and Storage. SQL migrations define database functions and row-level policies. Netlify hosts the app, and SMTP delivers application notifications when configured.

| Directory | Purpose |
| --- | --- |
| `src/app` | Routes, Admin, server actions, and API endpoints |
| `src/components` | Storefront, account, and museum UI |
| `src/lib` | Data access, pricing, authentication, and shared logic |
| `supabase/migrations` | Versioned database migrations |
| `tests` | Automated checks and commerce smoke-test notes |
| `public` | Studio artwork and museum assets |

## Local development

Use Node.js 22 and npm. Copy `.env.example` to `.env.local` and configure an authorized development or QA project. Review the migration history against that project's schema before applying migrations.

```sh
npm ci
npm run dev
npm run lint
npm test
npm run build
```

Open [localhost:3000](http://localhost:3000). The CI build runs without production credentials and does not cover signed-in commerce. Use dedicated QA records for authentication, inventory, wallet and payment verification.

### Environment variables

| Variables | Purpose |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Browser-safe Supabase configuration |
| `SUPABASE_SERVICE_ROLE_KEY`, `ART_HOUSE_ADMIN_EMAIL` | Server-only privileged configuration |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM` | Server-side application email |
| `NEXT_PUBLIC_RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET` | Payment integration. Keep the secret and webhook secret server-side. |
| `NEXT_PUBLIC_RECOVERY_OTP_ENABLED` | Enable only after configuring the recovery-code email template |
| `OPENAI_API_KEY`, `OPENAI_RECOMMENDATION_MODEL` | Optional server-side recommendations |

Supabase Auth email delivery is configured separately in Supabase. See the checked-in example for placeholders. Keep local environment files and generated credentials out of commits.

## Roadmap and limitations

Physical-device WebGL performance, accessibility across all mouse and touch interactions, and signed-in commerce regressions need recurring QA. The museum provides Gallery View on devices without WebGL. Deployments may lag behind `main`; GitHub review and Netlify production are separate release steps.

See [contributing](CONTRIBUTING.md), [security reporting](SECURITY.md), and the [changelog](CHANGELOG.md). Repository licensing is pending owner approval.
