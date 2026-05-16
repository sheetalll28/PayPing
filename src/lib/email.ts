import { Resend } from "resend";

// Singleton pattern — same reason as Prisma client
// One Resend instance shared across the entire app
export const resend = new Resend(process.env.RESEND_API_KEY);

export const FROM_EMAIL =
  process.env.RESEND_FROM_EMAIL ?? "onboarding@resend.dev";
