# PayPing - Engineering Design Document

**Author:** Sheetal Lodhi  
**Version:** 1.0  
**Status:** Final  
**Last Updated:** May 2026

---

## Table of Contents

1. [Project Overview](#1-project-overview)
2. [Goals & Non-Goals](#2-goals--non-goals)
3. [System Architecture](#3-system-architecture)
4. [Technology Stack Decisions](#4-technology-stack-decisions)
5. [Data Model Design](#5-data-model-design)
6. [API & Action Design](#6-api--action-design)
7. [Frontend Architecture](#7-frontend-architecture)
8. [Payment Integration](#8-payment-integration)
9. [Email System](#9-email-system)
10. [Security Design](#10-security-design)
11. [Deployment Architecture](#11-deployment-architecture)
12. [Known Trade-offs & Future Work](#12-known-trade-offs--future-work)

---

## 1. Project Overview

PayPing is a **payment reminder SaaS** for freelancers and small businesses. It allows a business owner to create client profiles, generate invoices, send professional email payment reminders (with embedded Razorpay payment links), and track payment status - all from a single dashboard.

### Core User Story
> As a freelancer, I want to send a professional payment reminder to my client with a direct payment link, so that I can get paid faster without manually chasing invoices.

### The Problem it Solves
Without a tool like PayPing, freelancers typically:
- Manually write reminder emails in Gmail
- Track invoice status in a spreadsheet
- Forget to follow up after 2 weeks
- Have no central view of outstanding amounts

PayPing eliminates all of this with a single dashboard and one-click reminders.

---

## 2. Goals & Non-Goals

### Goals
- ✅ CRUD for clients and invoices
- ✅ Email reminders with embedded Razorpay payment links
- ✅ Automatic invoice status update on payment (via webhook)
- ✅ Audit log of all sent reminders
- ✅ Dashboard with outstanding balance overview
- ✅ URL-based filtering for invoices (bookmarkable)
- ✅ Production deployment on Vercel

### Non-Goals (Explicit Scope Decisions)
- ❌ **Multi-user / Authentication** - single owner app; auth would require NextAuth/Clerk and adds significant scope
- ❌ **Recurring invoices** - out of scope for v1
- ❌ **PDF invoice generation** - nice-to-have for v2
- ❌ **Mobile app** - responsive web is sufficient
- ❌ **Automated scheduled reminders (cron)** - manual trigger is sufficient for v1

---

## 3. System Architecture

```
┌─────────────────────────────────────────────────────────┐
│                      Browser (Client)                    │
│         React 19 · Tailwind CSS · shadcn/ui             │
└────────────────────┬────────────────────────────────────┘
                     │ HTTP (Next.js App Router)
┌────────────────────▼────────────────────────────────────┐
│                   Next.js 16 Server                      │
│                                                          │
│  ┌─────────────────┐   ┌──────────────────────────────┐ │
│  │  Server Actions  │   │    API Route Handlers         │ │
│  │  (mutations)     │   │  /api/webhooks/razorpay       │ │
│  └────────┬─────────┘   └──────────────┬───────────────┘ │
│           │                            │                  │
│  ┌────────▼────────────────────────────▼───────────────┐ │
│  │              Prisma ORM (v7)                         │ │
│  │         with PrismaNeon Driver Adapter               │ │
│  └────────────────────┬────────────────────────────────┘ │
└───────────────────────┼─────────────────────────────────┘
                        │
        ┌───────────────┼──────────────────┐
        ▼               ▼                  ▼
   ┌─────────┐    ┌──────────┐      ┌───────────┐
   │  Neon   │    │  Resend  │      │ Razorpay  │
   │ Postgres│    │  Email   │      │ Payments  │
   └─────────┘    └──────────┘      └───────────┘
```

### Data Flow: Sending a Payment Reminder

```
User clicks "Send Reminder"
  → Server Action (sendPaymentReminder) runs on server
  → Prisma fetches invoice + client from Neon
  → Calls Razorpay API → gets payment link URL
  → Builds HTML email with payment link embedded
  → Calls Resend API → email delivered to client
  → Logs reminder to DB (success/failure)
  → revalidatePath() → page refreshes with new reminder history
```

### Data Flow: Auto-marking Invoice PAID

```
Client clicks Pay Now → pays on Razorpay
  → Razorpay sends POST to /api/webhooks/razorpay
  → Route handler verifies HMAC SHA256 signature
  → Extracts invoice_id from payment link notes
  → Prisma updates invoice.status = "PAID"
  → revalidatePath() → dashboard updates
```

---

## 4. Technology Stack Decisions

### 4.1 Framework: Next.js 16 (App Router)

**Decision:** Use Next.js 16 App Router with Server Actions.

**Alternatives Considered:**

| Option | Pros | Cons | Decision |
|--------|------|------|----------|
| Next.js App Router | Full-stack in one repo, Server Actions eliminate API boilerplate, RSC for zero-JS data fetching | Newer, less community examples | ✅ **Chosen** |
| Next.js Pages Router | More mature, more examples | No Server Actions, requires manual API routes for mutations | ❌ Rejected |
| Separate Express backend | Clear separation of concerns | Two repos, two deployments, CORS setup, no RSC | ❌ Rejected |
| Remix | Similar full-stack model | Less ecosystem, fewer jobs | ❌ Rejected |

**Why App Router specifically:**  
Server Actions allow us to write database mutations directly in server functions called from form submissions — no API endpoints needed for CRUD. This dramatically reduces boilerplate and keeps the mutation logic co-located with the UI that triggers it.

---

### 4.2 Database: PostgreSQL via Neon Serverless

**Decision:** Use PostgreSQL hosted on Neon Serverless.

**Alternatives Considered:**

| Option | Pros | Cons | Decision |
|--------|------|------|----------|
| Neon (PostgreSQL) | Serverless, free tier, HTTP-based connections, Vercel integration | Newer service | ✅ **Chosen** |
| PlanetScale (MySQL) | Excellent DX, branching | Discontinued free tier, MySQL not Postgres | ❌ Rejected |
| Supabase | More features (auth, storage) | Heavier than needed for this scope | ❌ Rejected |
| MongoDB Atlas | Flexible schema | Relational data fits SQL better, Prisma's Mongo support is less mature | ❌ Rejected |
| SQLite (local) | Zero config | Not suitable for production/Vercel serverless | ❌ Rejected |

**Why Neon specifically:**  
Neon uses an HTTP-based connection protocol ideal for serverless environments (like Vercel) where traditional persistent TCP connections are impossible due to function cold starts. The `@neondatabase/serverless` driver is purpose-built for this use case.

---

### 4.3 ORM: Prisma v7

**Decision:** Use Prisma v7 with the PrismaNeon driver adapter.

**Alternatives Considered:**

| Option | Pros | Cons | Decision |
|--------|------|------|----------|
| Prisma v7 | Type-safe, schema-first, excellent DX, migrations | v7 is a major change requiring driver adapters | ✅ **Chosen** |
| Drizzle ORM | Lightweight, SQL-like syntax, no code generation | Less mature tooling, no visual studio extension | ❌ Considered |
| Raw SQL (pg) | Maximum control | No type safety, manual migrations | ❌ Rejected |
| Prisma v5/v6 | More examples | Not compatible with PrismaNeon adapter pattern needed for Neon serverless | ❌ Rejected |

**Critical Architecture Change in Prisma v7:**  
In Prisma v7, the `url` field was removed from `schema.prisma`. Instead, connections are managed via driver adapters at runtime:

```ts
// ❌ Old Prisma (v5/v6) - doesn't work with Neon serverless in v7
new PrismaClient({ datasources: { db: { url: process.env.DATABASE_URL } } })

// ✅ Prisma v7 - driver adapter pattern
const neon = new PrismaNeon({ connectionString: process.env.DATABASE_URL });
const prisma = new PrismaClient({ adapter: neon });
```

This was a non-trivial discovery - most documentation and StackOverflow answers still show the old pattern.

---

### 4.4 Styling: Tailwind CSS v4 + shadcn/ui

**Decision:** Use Tailwind CSS v4 with shadcn/ui component library.

**Alternatives Considered:**

| Option | Pros | Cons | Decision |
|--------|------|------|----------|
| Tailwind CSS v4 + shadcn/ui | Utility-first, accessible components, copy-paste ownership | v4 is breaking change from v3 | ✅ **Chosen** |
| Material UI (MUI) | Mature, lots of components | Heavy bundle, opinionated design hard to customize | ❌ Rejected |
| Chakra UI | Good DX | Slower than Tailwind, limited v3 support | ❌ Rejected |
| Plain CSS | Maximum control | Too slow to build production UI | ❌ Rejected |

**Why shadcn/ui specifically:**  
shadcn/ui is not a component library in the traditional sense - it's a **component installer** that copies accessible, Radix UI-based components directly into your codebase. This means:
- No external dependency version lock-in
- Full customization freedom
- Components are owned by the project

---

### 4.5 Form Handling: React Hook Form + Zod

**Decision:** Use React Hook Form for form state management and Zod v4 for validation schema.

**Alternatives Considered:**

| Option | Pros | Cons | Decision |
|--------|------|------|----------|
| React Hook Form + Zod | Performance (no re-renders), schema validation, great DX | Zod v4 has resolver compatibility issues | ✅ **Chosen** |
| Formik + Yup | Mature, well-documented | Heavier, more re-renders | ❌ Rejected |
| Native HTML form + Server Action | Simplest, progressive enhancement | No client-side validation, poor UX | ❌ Considered for simple forms |

**Key Technical Decision - Type Mismatch Resolution:**  
A non-obvious challenge: RHF stores all form values as strings (because HTML inputs return strings), but the database schema expects `number` (amount) and `Date` (dueDate). Three options were considered:

1. **Zod `.transform()` on the schema** - transforms values during parse. Problem: changes the Zod output type, causing `Resolver<>` generic mismatch with `@hookform/resolvers` v5.
2. **Transform in `onSubmit` handler** - keep schema as strings, convert manually before calling server action. ✅ **Chosen** - cleanest separation.
3. **Use `zod.coerce`** - coerces input to number automatically. Problem: doesn't work well with RHF's string-based field registration.

**Resolver Type Cast Pattern:**  
Zod v4 distinguishes between input types and output types. `@hookform/resolvers` v5 expects both to match, causing a TypeScript error. The accepted workaround:

```ts
// Required for Zod v4 + @hookform/resolvers v5 compatibility
resolver: zodResolver(InvoiceFormSchema) as Resolver<InvoiceFormValues>
```

This is the community-accepted pattern until `@hookform/resolvers` ships native Zod v4 support.

---

## 5. Data Model Design

### Entity Relationship Diagram

```
Client
  id          String  @id @default(cuid())
  name        String
  email       String
  phone       String?
  company     String?
  createdAt   DateTime
  invoices    Invoice[]   // one-to-many

Invoice
  id            String   @id @default(cuid())
  invoiceNumber String
  amount        Float
  currency      String   @default("INR")
  status        String   @default("PENDING")  // PENDING | PAID | OVERDUE
  dueDate       DateTime
  description   String?
  notes         String?
  createdAt     DateTime
  client        Client    // many-to-one
  clientId      String
  reminders     Reminder[]  // one-to-many

Reminder
  id        String   @id @default(cuid())
  subject   String
  body      String   // full HTML stored for audit
  success   Boolean
  sentAt    DateTime @default(now())
  invoice   Invoice   // many-to-one
  invoiceId String
```

### Key Design Decisions

**Why store full HTML in Reminder.body?**  
For a true audit trail, storing the full email HTML ensures you can always answer "exactly what did we send and when?" This is important for dispute resolution—trade-off: more storage - acceptable given typical reminder volumes.

**Why `status` as String, not Enum?**  
Prisma enums require a migration to add values. Using a string with application-level validation allows you to add statuses (e.g., `DISPUTED`, `CANCELLED`) without schema migrations. The valid values are enforced at the application layer via TypeScript union types.

**Why CUID not UUID?**  
CUIDs are collision-resistant and URL-safe. They're shorter than UUIDs and don't reveal sequential information (unlike auto-increment IDs, which reveal your total invoice count to competitors).

---

## 6. API & Action Design

### Server Actions vs API Routes

**Decision:** Use Server Actions for all mutations. Use API Route Handlers only for webhooks.

**Rationale:**
- Server Actions run on the server, have direct database access, and require no serialization/deserialization overhead
- API routes are required for webhook endpoints because they need to receive raw POST bodies from external services (Razorpay) with custom headers (`x-razorpay-signature`)
- Server Actions cannot receive arbitrary external HTTP requests - they're tied to the Next.js session/origin system

### Action Return Type Pattern

All server actions return a discriminated union:

```ts
type ActionResult<T> =
  | { success: true; data: T }
  | { success: false; error: string }
```

**Why not throw errors?**  
Thrown errors in Server Actions become unhandled Promise rejections in client components unless wrapped in `try/catch`. The discriminated union pattern forces the caller to handle both cases explicitly at compile time.

### Webhook Security Pattern

**Problem:** How do we know a webhook POST is actually from Razorpay and not an attacker?

**Solution:** HMAC SHA256 signature verification.

```
Razorpay signs the request body using your webhook secret
→ We recompute the signature independently
→ If they match → request is authentic
→ If they don't → reject with 400
```

**Critical implementation detail:** The signature is computed over the **raw request body bytes**, not the parsed JSON. This means we must read the body as `request.text()` before parsing as JSON. Using `request.json()` would consume the stream and we couldn't re-read it.

**Return code semantics:**
- `200` for non-transient errors (wrong invoice ID, already paid) → Razorpay won't retry
- `500` for transient errors (DB connection failure) → Razorpay will retry with exponential backoff

---

## 7. Frontend Architecture

### Routing Structure

```
app/
├── (dashboard)/          ← Route group (no URL segment)
│   ├── layout.tsx         ← AppShell with sidebar nav
│   ├── page.tsx           ← Dashboard (overview stats)
│   ├── loading.tsx        ← Skeleton UI (Suspense boundary)
│   ├── error.tsx          ← Error boundary (Client Component)
│   ├── not-found.tsx      ← 404 page
│   ├── invoices/
│   │   ├── page.tsx       ← Invoice list with URL filters
│   │   ├── new/page.tsx   ← Create invoice
│   │   └── [id]/page.tsx  ← Invoice detail
│   ├── clients/
│   │   ├── page.tsx       ← Client list
│   │   ├── new/page.tsx   ← Create client
│   │   └── [id]/page.tsx  ← Client profile
│   └── reminders/
│       └── page.tsx       ← Global reminder audit log
└── api/
    └── webhooks/
        └── razorpay/
            └── route.ts   ← Razorpay webhook endpoint
```

### URL-Based Filtering Design

**Decision:** Store all filter state (search query, status filter) in URL search params, not in React state (`useState`).

**Why:**
- **Bookmarkable/shareable** - users can share a filtered URL
- **Browser back/forward** works correctly
- **No hydration mismatch** - server renders the filtered data directly
- **No client-server sync** - the URL IS the state

**Implementation:**
```
/invoices?search=rahul&status=OVERDUE
```
The server component reads `searchParams`, passes to Prisma `where` clause. No `useEffect`, no API calls.

**Alternative considered:** `useState` + `useEffect` client-side fetch. Rejected because it requires extra API endpoints, causes loading spinners, and doesn't support bookmarking.

### Loading State Strategy

Next.js `loading.tsx` files create automatic Suspense boundaries. Any async data fetching in Server Components within the route segment is wrapped in Suspense automatically.

**Design choice:** Generic skeleton UI in `(dashboard)/loading.tsx` covers all dashboard pages. Individual pages could have more specific skeletons if needed in v2.

### Error Boundary Design

`error.tsx` must be a Client Component (`"use client"`) - React's error boundary API requires class components or the `react-error-boundary` pattern, which Next.js abstracts into this file convention.

**Production consideration:** The `error.digest` property is a unique error ID that Next.js generates. In production, this ID can be cross-referenced with Vercel function logs. In a real production app, this is where you'd call `Sentry.captureException(error)`.

---

## 8. Payment Integration

### Why Razorpay over Stripe

| Criteria | Razorpay | Stripe |
|---|---|---|
| Indian UPI support | ✅ Native | ⚠️ Limited |
| INR currency | ✅ Native | ✅ Supported |
| KYC requirement | Indian PAN | International bank |
| Transaction fees | 2% | 2.9% + $0.30 |
| Indian netbanking | ✅ 100+ banks | ❌ |
| Target market | 🇮🇳 India | 🌍 Global |

For an India-focused B2B SaaS serving Indian freelancers, Razorpay is the clear choice.

### Payment Link vs Payment Gateway Embed

**Decision:** Use Razorpay **Payment Links** (not embedded checkout in the app).

**Alternatives considered:**

| Approach | Pros | Cons |
|---|---|---|
| Payment Links (chosen) | Client doesn't need to visit our app, link sent in email, no frontend JS needed | Less control over checkout UI |
| Embedded Razorpay.js | More control, in-app payment | Client must be on our site, complex JS integration |
| UPI Deep Links | Zero cost, instant | Gmail blocks `upi://` links, desktop doesn't support |

**Payment Link flow:**
1. We call Razorpay API → get a `short_url` (e.g., `rzp.io/i/xyz123`)
2. Embed in email HTML as a standard `https` link → works in all email clients
3. Client clicks → goes to Razorpay-hosted checkout page → pays
4. Razorpay fires webhook → our server auto-marks invoice PAID

**Why we store `invoice_id` in Razorpay payment link notes:**  
Razorpay's `notes` field is a key-value store attached to each payment link. When the webhook fires, this data comes back in the payload, allowing us to identify which invoice was paid without any stateful session tracking.

```ts
notes: {
  invoice_id: invoice.id,  // used by webhook to find & update the invoice
  invoice_number: invoice.invoiceNumber
}
```

### Non-Blocking Payment Link Creation

**Key design decision:** If Razorpay payment link creation fails, the email still sends.

```ts
const paymentLink = await createRazorpayPaymentLink(...);
// paymentLink is null if it fails — non-blocking
const { subject, html } = buildReminderEmail({
  ...invoiceData,
  paymentLink, // null = no Pay Now button, but email still goes out
});
```

**Rationale:** Email delivery is more important than the payment link. If Razorpay is down, the client should still receive the reminder. The next reminder attempt will generate a new payment link.

---

## 9. Email System

### Why Resend over SendGrid/Nodemailer

| Criteria | Resend | SendGrid | Nodemailer |
|---|---|---|---|
| Developer experience | Excellent (API-first) | Good | Poor (SMTP config) |
| Free tier | 100 emails/day | 100/day | N/A (needs SMTP server) |
| Next.js Server Action compatible | ✅ | ✅ | ⚠️ |
| TypeScript SDK | ✅ Native | ⚠️ Third-party types | ❌ |
| Domain verification | Simple DNS | Complex | N/A |

### Email Template Design

**Decision:** Plain HTML string template, not React Email.

**Alternatives considered:**
- **React Email** - React components that render to HTML, excellent DX. Rejected because it adds a dependency and build step for what is a single email template.
- **MJML** - Email-specific markup language. Rejected — too complex for one template.
- **Plain HTML strings** - verbose but zero dependencies, full control. ✅ **Chosen.**

**Email client compatibility decisions:**
- All styles are **inline** - Gmail strips `<style>` tags
- No `flexbox` for layout - Outlook doesn't support it
- `upi://` deep links removed - Gmail blocks non-http/https protocols
- Only `https` links used - universally supported

### Test Mode Restriction

In development, Resend only delivers to the account's own email address. To send to arbitrary recipients, a custom domain must be verified. This is a deliberate Resend policy to prevent abuse.

**Production solution:** Verify a custom domain → set `RESEND_FROM_EMAIL=noreply@yourdomain.com` → send to anyone.

---

## 10. Security Design

### Webhook Signature Verification

Every incoming Razorpay webhook is verified before processing:

```ts
const expectedSignature = crypto
  .createHmac("sha256", process.env.RAZORPAY_WEBHOOK_SECRET!)
  .update(rawBody)  // must be raw bytes, not parsed JSON
  .digest("hex");

if (signature !== expectedSignature) {
  return new Response("Invalid signature", { status: 400 });
}
```

Without this check, any attacker could send a fake `payment_link.paid` event and mark any invoice as paid for free.

### Environment Variable Security

Sensitive credentials are never committed to git:
- `.env` is in `.gitignore`
- Vercel stores secrets encrypted at rest
- All secrets accessed only via `process.env` on the server - never exposed to the browser

### Server-Side Data Fetching

All database queries run in **Server Components** or **Server Actions** - never in client components. This means:
- No database credentials in the browser bundle
- No client-side API calls that could be intercepted
- SQL queries are never exposed in network traffic

### No Auth - Acknowledged Risk

The current version has no authentication. This is an **explicit scope decision** documented here. Anyone with the URL can access the dashboard. For a personal freelancer tool deployed on a private URL, this is acceptable. For a multi-tenant SaaS, NextAuth.js or Clerk would be required.

---

## 11. Deployment Architecture

### Why Vercel over Railway/EC2

| Criteria | Vercel | Railway | EC2 |
|---|---|---|---|
| Next.js optimization | ✅ Built by Vercel | Good | Manual |
| Zero-config deployment | ✅ | ✅ | ❌ |
| Edge network (CDN) | ✅ Global | Limited | Manual CloudFront |
| Free tier | ✅ | Limited | ❌ |
| Serverless functions | ✅ Native | Containers | Manual Lambda |

### Prisma Build Step

**Problem discovered during deployment:**  
The `src/generated/prisma/` directory (containing the Prisma Client) is `.gitignore`d - correctly, as generated code should never be committed. But Vercel's build server has no local copy.

**Solution:** Added `prisma generate` to the build script:
```json
"build": "prisma generate && next build"
```

This runs generation fresh on every Vercel deployment using the schema in `prisma/schema.prisma`.

**Why the `prisma.config.ts` pattern:**  
Prisma v7 uses `prisma.config.ts` for CLI operations (migrations, generation) rather than `schema.prisma` datasource blocks. This separation allows:
- CLI tools to use direct connection strings (for migrations)
- Runtime code to use the driver adapter (for serverless connections)

---

## 12. Known Trade-offs & Future Work

### Current Trade-offs

| Decision | Trade-off | Acceptable Because |
|---|---|---|
| No authentication | Anyone with URL can access | Personal tool, obscurity via random Vercel URL |
| No automated reminders | Manual trigger only | Reduces scope, cron jobs need separate infrastructure |
| Manual reconciliation for UPI | Business owner must check bank | UPI doesn't support server-side payment confirmation without Razorpay |
| Single-tenant data model | No multi-user support | Designed for one business owner |
| No PDF invoices | Text-only invoices | v1 scope decision |

### v2 Roadmap

1. **Authentication** - Add Clerk or NextAuth for multi-user support
2. **Automated reminders** - Vercel Cron Jobs to send reminders X days before due date
3. **PDF generation** - Use `@react-pdf/renderer` to generate invoice PDFs
4. **Email templates** - Migrate to React Email for better DX
5. **Analytics** - Payment rate, average collection time, client payment history
6. **Multi-currency** - Already in schema, needs frontend currency conversion display
7. **Stripe integration** - For international clients alongside Razorpay

---

## Appendix: Key Commands

```bash
# Development
npm run dev                    # Start dev server
npx prisma studio              # Visual database browser
npx prisma migrate dev         # Create and apply migrations
npx tsc --noEmit               # Type check without build

# Production
npm run build                  # prisma generate + next build
git push origin main           # Triggers Vercel auto-deploy
```

## Appendix: Environment Variables Reference

| Variable | Required | Description |
|---|---|---|
| `DATABASE_URL` | ✅ | Neon pooled PostgreSQL connection string |
| `RESEND_API_KEY` | ✅ | Resend API key for email delivery |
| `RESEND_FROM_EMAIL` | ✅ | Verified sender email address |
| `RAZORPAY_KEY_ID` | ✅ | Razorpay API key ID (live or test) |
| `RAZORPAY_KEY_SECRET` | ✅ | Razorpay API secret key |
| `RAZORPAY_WEBHOOK_SECRET` | ✅ | Secret for webhook signature verification |
| `BUSINESS_NAME` | ⚠️ Optional | Displayed in email footer (defaults to "PayPing Business") |
