# 💸 PayPing — Payment Reminder System

> A production-grade payment reminder SaaS for freelancers and small businesses. Send professional invoice reminders with embedded Razorpay payment links, track payment status in real-time, and get automatically notified when clients pay — all from a single dashboard.

🔗 **Live Demo:** [pay-ping-nu.vercel.app](https://pay-ping-nu.vercel.app)  
📄 **Design Document:** [DESIGN.md](./DESIGN.md)

---

## ✨ Features

- **📋 Client Management** — Add and manage client profiles with contact information
- **🧾 Invoice Tracking** — Create invoices, track amounts, due dates, and payment status (PENDING / PAID / OVERDUE)
- **📧 Email Reminders** — Send professional HTML email reminders with one click via Resend
- **💳 Razorpay Integration** — Each reminder email includes a direct payment link accepting Cards, UPI, Netbanking, and EMI
- **⚡ Auto-mark PAID** — When a client pays via Razorpay, the invoice status updates automatically via webhook — zero manual intervention
- **📊 Dashboard** — Real-time overview of total invoices, outstanding amount, paid invoices, and overdue count
- **🔍 Smart Filtering** — Filter invoices by status and search by client name — all URL-based (bookmarkable)
- **📝 Reminder Audit Log** — Full history of every reminder sent per invoice (success/failure)
- **💀 Error Boundaries** — Production-grade error handling with custom 404 and error pages
- **⏳ Loading Skeletons** — Smooth skeleton UIs during data fetching

---

## 🛠 Tech Stack

| Layer | Technology |
|---|---|
| **Framework** | Next.js 16 (App Router + Server Actions) |
| **Language** | TypeScript |
| **Styling** | Tailwind CSS v4 + shadcn/ui |
| **Database** | PostgreSQL via Neon Serverless |
| **ORM** | Prisma v7 with PrismaNeon Driver Adapter |
| **Email** | Resend |
| **Payments** | Razorpay (Payment Links + Webhooks) |
| **Forms** | React Hook Form + Zod v4 |
| **Deployment** | Vercel |

---

## 🚀 How It Works

### The Payment Reminder Flow

```
Business Owner                    PayPing                      Client
─────────────                    ────────                      ──────
Creates invoice        →    Stored in Neon DB
Clicks "Send Reminder" →    Razorpay API called
                            → Payment link generated
                            → Professional email built
                            → Sent via Resend          →    Client receives email
                                                            Clicks "Pay Now" button
                                                            → Razorpay checkout
                                                            → Pays via GPay/Card/UPI
                       ←    Webhook fires (payment_link.paid)
                            → Signature verified (HMAC SHA256)
                            → Invoice marked PAID ✅
Dashboard updates      ←    revalidatePath() called
```

### Architecture

```
Browser (React 19)
    │
    ▼
Next.js 16 Server (Vercel)
    ├── Server Components  → Data fetching (no client JS)
    ├── Server Actions     → Mutations (CRUD, send reminder)
    └── API Route Handler  → /api/webhooks/razorpay
            │
            ▼
        Prisma v7 (PrismaNeon adapter)
            │
    ┌───────┴──────────┐
    ▼                  ▼
 Neon DB           External APIs
(PostgreSQL)    Resend + Razorpay
```

---

## 📦 Local Setup

### Prerequisites
- Node.js 20+
- A [Neon](https://neon.tech) account (free)
- A [Resend](https://resend.com) account (free)
- A [Razorpay](https://razorpay.com) account (test or live)

### 1. Clone & Install

```bash
git clone https://github.com/sheetalll28/PayPing.git
cd PayPing
npm install
```

### 2. Set Environment Variables

Create a `.env` file in the root:

```env
# Database — Neon pooled connection string
DATABASE_URL="postgresql://user:pass@ep-xxx-pooler.region.aws.neon.tech/dbname?sslmode=require"

# Email — Resend
RESEND_API_KEY="re_xxxxxxxxxxxx"
RESEND_FROM_EMAIL="you@yourdomain.com"

# Payments — Razorpay
RAZORPAY_KEY_ID="rzp_test_xxxxxxxxxxxx"
RAZORPAY_KEY_SECRET="your_razorpay_secret"
RAZORPAY_WEBHOOK_SECRET="your_webhook_secret"

# Business
BUSINESS_NAME="Your Name"
```

### 3. Set Up Database

```bash
npx prisma migrate dev --name init
```

### 4. Run

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000)

---

## 🔐 Razorpay Webhook Setup (for Auto-PAID)

After deploying to production:

1. Go to **Razorpay Dashboard → Account & Settings → Webhooks**
2. Add webhook:
   - **URL:** `https://your-domain.vercel.app/api/webhooks/razorpay`
   - **Secret:** any strong string (same as `RAZORPAY_WEBHOOK_SECRET` in Vercel)
   - **Event:** ✅ `payment_link.paid`
3. Add `RAZORPAY_WEBHOOK_SECRET` to Vercel environment variables
4. Redeploy

---

## 🗂 Project Structure

```
src/
├── app/
│   ├── (dashboard)/          # All dashboard pages
│   │   ├── page.tsx           # Overview stats
│   │   ├── invoices/          # Invoice list, create, detail
│   │   ├── clients/           # Client list, create, profile
│   │   └── reminders/         # Global reminder audit log
│   └── api/
│       └── webhooks/
│           └── razorpay/      # Webhook endpoint
│               └── route.ts
├── actions/
│   ├── invoice.actions.ts     # Invoice CRUD server actions
│   ├── client.actions.ts      # Client CRUD server actions
│   └── reminder.actions.ts    # Send reminder + email build
└── lib/
    ├── db.ts                  # Prisma client (PrismaNeon adapter)
    ├── razorpay.ts            # Razorpay payment link creation
    └── resend.ts              # Resend email client

prisma/
├── schema.prisma              # Data model
└── prisma.config.ts           # Prisma v7 CLI config

DESIGN.md                      # Engineering design document
```

---

## 🎨 Key Design Decisions

See the full [Engineering Design Document](./DESIGN.md) for detailed rationale on every architectural choice. Highlights:

- **Server Actions over API routes** — Mutations run directly on the server; no API boilerplate needed for CRUD operations
- **PrismaNeon adapter** — Required for Prisma v7 with Neon's HTTP-based serverless driver
- **URL-based filtering** — Invoice filters stored in search params, not React state — enables bookmarkable, shareable filtered views
- **Non-blocking payment links** — Razorpay failure never blocks email delivery
- **Webhook HMAC verification** — All incoming webhooks verified via HMAC SHA256 before processing
- **Reminder audit log** — Full HTML stored per reminder for complete audit trail

---

## 🚀 Deploy to Vercel

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https://github.com/sheetalll28/PayPing)

Add all environment variables in the Vercel dashboard before deploying.

---

## 📄 License

MIT — feel free to use this as a portfolio piece or starting point for your own SaaS.

---

<div align="center">
  Built with ❤️ by <a href="https://github.com/sheetalll28">Sheetal Lodhi</a>
</div>
