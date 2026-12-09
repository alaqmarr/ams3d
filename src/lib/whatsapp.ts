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
    `Hi ${opts.businessName}, I'd like to order this custom 3D item:`,
    `• Item: ${opts.productName}${opts.sku ? ` (${opts.sku})` : ""}`,
  ];
  if (opts.variantName) lines.push(`• Size / Option: ${opts.variantName}`);
  if (opts.colorName) lines.push(`• Color: ${opts.colorName}`);
  if (opts.quantity) lines.push(`• Quantity: ${opts.quantity}`);
  if (opts.totalFormatted) lines.push(`• Estimated Total: ${opts.totalFormatted}`);
  if (opts.customizations && opts.customizations.length > 0) {
    lines.push("• Custom Details:");
    for (const c of opts.customizations) {
      lines.push(`  - ${c.label}: ${c.displayValue}`);
    }
  }
  if (opts.pageUrl) lines.push(`• Link: ${opts.pageUrl}`);
  if (opts.note) lines.push(`• Note: ${opts.note}`);
  lines.push("Please confirm how soon it can be printed and delivered.");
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
    `Hi ${opts.businessName}, here is my cart from your website:`,
  ];
  opts.items.forEach((item, idx) => {
    const meta = [item.variantName, item.colorName].filter(Boolean).join(" | ");
    lines.push(
      `${idx + 1}. ${item.quantity}x ${item.name}${meta ? ` (${meta})` : ""} (${item.lineTotalFormatted})`
    );
    for (const c of item.customizations) {
      lines.push(`   - ${c.label}: ${c.displayValue}`);
    }
  });
  lines.push(`Estimated Subtotal: ${opts.subtotalFormatted}`);
  if (opts.pincode) lines.push(`Delivery PIN Code: ${opts.pincode}`);
  lines.push("Please confirm print time and payment or delivery options.");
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
    `Hi ${opts.businessName}, I have a custom 3D print request:`,
  ];
  if (opts.referenceId) lines.push(`• Quote Ref: ${opts.referenceId}`);
  if (opts.name) lines.push(`• Name: ${opts.name}`);
  if (opts.projectTitle) lines.push(`• Item / Idea: ${opts.projectTitle}`);
  if (opts.material) lines.push(`• Material: ${opts.material}`);
  if (opts.color) lines.push(`• Color: ${opts.color}`);
  if (opts.quantity) lines.push(`• Quantity: ${opts.quantity}`);
  if (opts.pincode) lines.push(`• Delivery PIN: ${opts.pincode}`);
  if (opts.description) lines.push(`• Details: ${opts.description}`);
  lines.push("I can share my 3D file, logo, or photo right here on WhatsApp.");
  return lines.join("\n");
}

export function buildGeneralEnquiryMessage(
  businessName: string,
  topic: string
): string {
  return `Hi ${businessName}, I'd like to ask about ${topic}. Could you share color options, price, and delivery time?`;
}
