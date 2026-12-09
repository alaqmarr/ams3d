export interface WhatsAppContactInput {
  whatsappNumber?: string;
  phone?: string;
}

/**
 * Extract clean WhatsApp digits while ignoring zeroed placeholders such as +91 00000 00000.
 */
export function normalizeWhatsAppDigits(
  whatsappNumber?: string,
  fallbackPhone?: string
): string {
  const candidates = [whatsappNumber || "", fallbackPhone || ""];
  for (const raw of candidates) {
    const digits = raw.replace(/[^\d]/g, "");
    if (!digits) continue;
    // Ignore placeholder phone patterns like 0000000000 or 910000000000
    if (/^0+$/.test(digits) || /^(91)?0{6,}$/.test(digits)) continue;
    if (digits.length === 10) return `91${digits}`;
    if (digits.length >= 8) return digits;
  }
  return "";
}

/**
 * Build a pre-filled WhatsApp enquiry URL. Uses direct wa.me/<digits> when configured,
 * or falls back to WhatsApp share intent if studio WhatsApp number hasn't been added yet.
 */
export function buildWhatsAppUrl(
  contact: WhatsAppContactInput | undefined,
  message: string
): string {
  const digits = normalizeWhatsAppDigits(contact?.whatsappNumber, contact?.phone);
  const encoded = encodeURIComponent(message);
  if (digits) {
    return `https://wa.me/${digits}?text=${encoded}`;
  }
  return `https://api.whatsapp.com/send?text=${encoded}`;
}

export function buildProductEnquiryMessage(opts: {
  businessName: string;
  productName: string;
  sku?: string;
  variantName?: string;
  colorName?: string;
  quantity?: number;
  totalFormatted?: string;
  customizations?: Array<{ label: string; displayValue: string }>;
  pageUrl?: string;
  note?: string;
}): string {
  const lines = [
    `Hi ${opts.businessName} team, I'd like to enquire / order a custom 3D print:`,
    `• Product: ${opts.productName}${opts.sku ? ` (${opts.sku})` : ""}`,
  ];
  if (opts.variantName) lines.push(`• Edition / Size: ${opts.variantName}`);
  if (opts.colorName) lines.push(`• Filament Color: ${opts.colorName}`);
  if (opts.quantity) lines.push(`• Quantity: ${opts.quantity}`);
  if (opts.totalFormatted) lines.push(`• Estimated Total: ${opts.totalFormatted}`);
  if (opts.customizations && opts.customizations.length > 0) {
    lines.push("• Custom Specifications:");
    for (const c of opts.customizations) {
      lines.push(`  - ${c.label}: ${c.displayValue}`);
    }
  }
  if (opts.pageUrl) lines.push(`• Product Link: ${opts.pageUrl}`);
  if (opts.note) lines.push(`• Note: ${opts.note}`);
  lines.push("Please let me know print feasibility, custom artwork steps, and dispatch timeline.");
  return lines.join("\n");
}

export function buildCartEnquiryMessage(opts: {
  businessName: string;
  items: Array<{
    name: string;
    variantName?: string;
    colorName?: string;
    quantity: number;
    lineTotalFormatted: string;
    customizations: Array<{ label: string; displayValue: string }>;
  }>;
  subtotalFormatted: string;
  pincode?: string;
}): string {
  const lines = [
    `Hi ${opts.businessName} studio, I'd like to review and process my custom print build queue on WhatsApp:`,
  ];
  opts.items.forEach((item, idx) => {
    const meta = [item.variantName, item.colorName].filter(Boolean).join(" | ");
    lines.push(
      `${idx + 1}. ${item.quantity}x ${item.name}${meta ? ` (${meta})` : ""} — ${item.lineTotalFormatted}`
    );
    for (const c of item.customizations) {
      lines.push(`   - ${c.label}: ${c.displayValue}`);
    }
  });
  lines.push(`Estimated Subtotal: ${opts.subtotalFormatted}`);
  if (opts.pincode) lines.push(`Delivery PIN Code: ${opts.pincode}`);
  lines.push("Please confirm print slots, customization details, and payment/dispatch options.");
  return lines.join("\n");
}

export function buildCustomBriefMessage(opts: {
  businessName: string;
  projectTitle?: string;
  description?: string;
  material?: string;
  color?: string;
  quantity?: number;
  pincode?: string;
  name?: string;
  referenceId?: string;
}): string {
  const lines = [
    `Hi ${opts.businessName} print studio, I have a bespoke 3D print request:`,
  ];
  if (opts.referenceId) lines.push(`• Web Quote Ref: ${opts.referenceId}`);
  if (opts.name) lines.push(`• Name: ${opts.name}`);
  if (opts.projectTitle) lines.push(`• Project: ${opts.projectTitle}`);
  if (opts.material) lines.push(`• Preferred Material: ${opts.material}`);
  if (opts.color) lines.push(`• Filament Color: ${opts.color}`);
  if (opts.quantity) lines.push(`• Quantity: ${opts.quantity}`);
  if (opts.pincode) lines.push(`• Delivery PIN: ${opts.pincode}`);
  if (opts.description) lines.push(`• Details: ${opts.description}`);
  lines.push("I can also share my STL / logo / reference image right here on WhatsApp.");
  return lines.join("\n");
}

export function buildGeneralEnquiryMessage(
  businessName: string,
  topic: string
): string {
  return `Hi ${businessName} team, I'd like to enquire about ${topic}. Please guide me on customization, filament options, pricing, and delivery timelines.`;
}
