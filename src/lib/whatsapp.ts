/**
 * A wa.me link that opens WhatsApp with the message typed in. With the brand
 * contact's number it opens that chat; without one, WhatsApp asks who to send it to.
 */
export function whatsappLink(text: string, phone?: string | null): string {
  let digits = (phone ?? "").replace(/\D/g, "");
  if (digits.length === 11 && digits.startsWith("0")) digits = digits.slice(1);
  // A bare 10-digit number is an Indian mobile: add the country code.
  if (digits.length === 10) digits = `91${digits}`;
  return `https://wa.me/${digits.length >= 11 ? digits : ""}?text=${encodeURIComponent(text)}`;
}
