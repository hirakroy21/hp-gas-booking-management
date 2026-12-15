/**
 * Free WhatsApp Web click-to-chat reminder utilities for Customer Due / বাকি খাতা.
 * Generates desktop WhatsApp Web links with properly encoded Bengali messages
 * for Indian (+91) mobile numbers—no paid APIs or SMS gateways.
 */

export function formatWhatsAppAmount(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.max(0, Math.round(amount * 100) / 100) : 0;
  const hasDecimals = Math.round(safe * 100) % 100 !== 0;
  return safe.toLocaleString('en-IN', {
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: 2,
  });
}

/**
 * Normalizes Indian mobile numbers into WhatsApp international digit format (e.g. 919876543210).
 * Accepts 10-digit numbers, 0-prefixed 11-digit numbers, +91 / 91 / 0091 prefixed numbers,
 * and strips spaces, dashes, and parentheses. Returns null if no valid phone number is present.
 */
export function formatIndianWhatsAppPhone(rawPhone: string): string | null {
  const digits = (rawPhone || '').replace(/\D/g, '');
  if (!digits) return null;

  if (digits.length === 14 && digits.startsWith('0091')) {
    return digits.slice(2);
  }
  if (digits.length === 12 && digits.startsWith('91')) {
    return digits;
  }
  if (digits.length === 11 && digits.startsWith('0')) {
    return `91${digits.slice(1)}`;
  }
  if (digits.length === 10) {
    return `91${digits}`;
  }
  if (digits.length >= 11 && digits.length <= 15 && !digits.startsWith('0')) {
    return digits;
  }
  return null;
}

/**
 * Generates the Bengali Due Reminder message with the customer's latest outstanding balance.
 * If the customer's current due is zero, generates a full-payment confirmation message instead.
 */
export function buildBengaliDueReminderMessage(currentDue: number): string {
  const safeDue = Number.isFinite(currentDue) ? Math.max(0, Math.round(currentDue * 100) / 100) : 0;
  if (safeDue <= 0) {
    return 'প্রিয় গ্রাহক, HIRAK GAS STORE-এ আপনার সম্পূর্ণ বকেয়া পরিশোধ হয়ে গেছে এবং বর্তমানে আপনার কোনো বকেয়া নেই। ধন্যবাদ।';
  }
  const formattedDue = formatWhatsAppAmount(safeDue);
  return `প্রিয় গ্রাহক, HIRAK GAS STORE-এ আপনার বর্তমানে ₹${formattedDue} টাকা বকেয়া রয়েছে। অনুগ্রহ করে যত তাড়াতাড়ি সম্ভব দোকানে এসে আপনার বকেয়া টাকা পরিশোধ করে যাবেন। ধন্যবাদ।`;
}

/**
 * Generates the Bengali Payment Received message.
 * When remainingDue is zero, generates a full-payment confirmation message.
 */
export function buildBengaliPaymentReceivedMessage(
  paymentAmount: number,
  remainingDue: number
): string {
  const paidText = formatWhatsAppAmount(paymentAmount);
  const safeRemaining = Number.isFinite(remainingDue)
    ? Math.max(0, Math.round(remainingDue * 100) / 100)
    : 0;

  if (safeRemaining <= 0) {
    return `প্রিয় গ্রাহক, HIRAK GAS STORE-এ আপনার ₹${paidText} টাকা জমা হয়েছে। আপনার সম্পূর্ণ বকেয়া পরিশোধ হয়ে গেছে এবং বর্তমানে আপনার কোনো বকেয়া নেই। ধন্যবাদ।`;
  }

  const remainingText = formatWhatsAppAmount(safeRemaining);
  return `প্রিয় গ্রাহক, HIRAK GAS STORE-এ আপনার ₹${paidText} টাকা জমা হয়েছে। বর্তমানে আপনার ₹${remainingText} টাকা বকেয়া রয়েছে। ধন্যবাদ।`;
}

/**
 * Builds a WhatsApp Web click-to-chat URL for desktop browsers (and wa.me on mobile devices)
 * so the user only needs to press the final Send button in WhatsApp.
 */
export function buildWhatsAppWebUrl(rawPhone: string, message: string): string | null {
  const phone = formatIndianWhatsAppPhone(rawPhone);
  if (!phone) return null;

  const encodedMessage = encodeURIComponent(message);
  const isMobileDevice =
    typeof navigator !== 'undefined' &&
    /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);

  if (isMobileDevice) {
    return `https://wa.me/${phone}?text=${encodedMessage}`;
  }
  return `https://web.whatsapp.com/send?phone=${phone}&text=${encodedMessage}`;
}
