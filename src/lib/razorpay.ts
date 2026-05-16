import Razorpay from "razorpay";

// Lazy initialization — only creates client if keys are present
// This prevents module-level crash if env vars are missing
function getRazorpayClient(): Razorpay | null {
  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;

  if (!keyId || !keySecret) {
    console.warn("Razorpay keys missing — payment links will be skipped");
    return null;
  }

  try {
    return new Razorpay({ key_id: keyId, key_secret: keySecret });
  } catch {
    console.error("Razorpay client initialization failed");
    return null;
  }
}

/**
 * Creates a Razorpay Payment Link for an invoice.
 * Returns the short URL to embed in the reminder email.
 * Returns null if keys are missing or API call fails — email still sends.
 */
export async function createRazorpayPaymentLink({
  invoiceId,
  invoiceNumber,
  amount,
  clientName,
  clientEmail,
  description,
}: {
  invoiceId: string;
  invoiceNumber: string;
  amount: number;
  clientName: string;
  clientEmail: string;
  description?: string | null;
}): Promise<string | null> {
  const razorpay = getRazorpayClient();
  if (!razorpay) return null; // Skip gracefully if not configured

  try {
    const paymentLink = await razorpay.paymentLink.create({
      amount: Math.round(amount * 100), // Razorpay uses paise (₹1 = 100 paise)
      currency: "INR",
      accept_partial: false,
      description: description ?? `Payment for Invoice ${invoiceNumber}`,
      customer: {
        name: clientName,
        email: clientEmail,
      },
      notify: {
        email: false, // We send our own email via Resend
        sms: false,
      },
      reminder_enable: false,
      notes: {
        invoice_id: invoiceId,
        invoice_number: invoiceNumber,
      },
    });

    return paymentLink.short_url ?? null;
  } catch (error) {
    console.error("Razorpay payment link creation failed:", error);
    return null; // Non-blocking — email still sends without the link
  }
}

