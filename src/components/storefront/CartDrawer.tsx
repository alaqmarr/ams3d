"use client";

import React from "react";
import Link from "next/link";
import { Drawer } from "@/components/ui/Drawer";
import { Button } from "@/components/ui/Button";
import {
  IconCart,
  IconMinus,
  IconPlus,
  IconTrash,
  IconWhatsApp,
} from "@/components/ui/Icons";
import { useCart } from "@/lib/cart-context";
import { formatMoney } from "@/lib/format";
import { buildCartEnquiryMessage, buildWhatsAppUrl } from "@/lib/whatsapp";
import type { SiteConfig } from "@/lib/settings";

export function CartDrawer({
  currencySymbol = "₹",
  contact,
  businessName = "AMS 3D Printing",
  freeShippingAbovePaise = 0,
}: {
  currencySymbol?: string;
  contact?: SiteConfig["contact"];
  businessName?: string;
  freeShippingAbovePaise?: number;
}) {
  const {
    items,
    isOpen,
    closeCart,
    updateQuantity,
    removeItem,
    subtotalPaise,
    totalCount,
  } = useCart();

  const whatsappQueueUrl = buildWhatsAppUrl(
    contact,
    buildCartEnquiryMessage({
      businessName,
      items: items.map((item) => ({
        name: item.name,
        variantName: item.variantName,
        colorName: item.colorName,
        quantity: item.quantity,
        lineTotalFormatted: formatMoney(
          item.unitPricePaise * item.quantity,
          currencySymbol
        ),
        customizations: item.customizations.map((c) => ({
          label: c.label,
          displayValue: c.displayValue,
        })),
      })),
      subtotalFormatted: formatMoney(subtotalPaise, currencySymbol),
    })
  );

  return (
    <Drawer
      open={isOpen}
      onClose={closeCart}
      title={`Your Cart (${totalCount})`}
      subtitle="All your custom text, colors, and sizes are saved here."
      footer={
        items.length > 0 ? (
          <div className="flex flex-col gap-2.5">
            <div className="flex items-center justify-between text-base">
              <span className="text-[var(--ink-muted)]">Subtotal</span>
              <span className="font-display font-bold text-xl tabular-nums text-[var(--ink)]">
                {formatMoney(subtotalPaise, currencySymbol)}
              </span>
            </div>
            <p className="text-xs text-[var(--ink-muted)]">
              Order online right here, or send your cart on WhatsApp if you want custom changes.
            </p>
            <Link href="/checkout" onClick={closeCart} className="w-full">
              <Button variant="accent" fullWidth size="lg">
                Proceed to checkout
              </Button>
            </Link>
            <a
              href={whatsappQueueUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={closeCart}
              className="w-full"
            >
              <Button variant="whatsapp-outline" fullWidth size="md">
                <IconWhatsApp size={17} />
                <span>Send cart on WhatsApp</span>
              </Button>
            </a>
          </div>
        ) : undefined
      }
    >
      {items.length === 0 ? (
        <div className="py-12 text-center flex flex-col items-center gap-3">
          <div className="w-12 h-12 rounded-full bg-[var(--surface-subtle)] text-[var(--ink-muted)] flex items-center justify-center">
            <IconCart size={22} />
          </div>
          <h3 className="font-display font-semibold text-lg text-[var(--ink)]">
            Your cart is empty
          </h3>
          <p className="text-sm text-[var(--ink-muted)] max-w-xs">
            Pick a custom nameplate, gift, or cultural piece and choose your colors.
          </p>
          <Link href="/products" onClick={closeCart}>
            <Button variant="primary" size="md">
              Shop all items
            </Button>
          </Link>
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {freeShippingAbovePaise > 0 && (
            <div className="rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg)] p-3 space-y-2">
              <div className="flex items-center justify-between text-xs">
                {subtotalPaise >= freeShippingAbovePaise ? (
                  <span className="font-semibold text-[var(--ok)]">
                    You unlocked free standard shipping!
                  </span>
                ) : (
                  <span className="text-[var(--ink)]">
                    Add{" "}
                    <strong className="font-mono">
                      {formatMoney(
                        freeShippingAbovePaise - subtotalPaise,
                        currencySymbol
                      )}
                    </strong>{" "}
                    more for free standard shipping
                  </span>
                )}
                <span className="font-mono text-[11px] text-[var(--ink-muted)] tabular-nums">
                  {Math.min(
                    100,
                    Math.round((subtotalPaise / freeShippingAbovePaise) * 100)
                  )}
                  %
                </span>
              </div>
              <div className="w-full h-1.5 rounded-full bg-[var(--surface-subtle)] overflow-hidden">
                <div
                  className="h-full rounded-full transition-all duration-300"
                  style={{
                    width: `${Math.min(
                      100,
                      Math.round((subtotalPaise / freeShippingAbovePaise) * 100)
                    )}%`,
                    backgroundColor:
                      subtotalPaise >= freeShippingAbovePaise
                        ? "var(--ok)"
                        : "var(--accent)",
                  }}
                />
              </div>
            </div>
          )}
          {items.map((item) => (
            <div
              key={item.cartItemId}
              className="rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg)] p-3.5 flex flex-col gap-3"
            >
              <div className="flex items-start gap-3">
                {item.imageUrl ? (
                  <img
                    src={item.imageUrl}
                    alt={item.name}
                    className="w-16 h-16 rounded-[var(--radius-sm)] object-cover border border-[var(--border)] bg-[var(--surface)] shrink-0"
                  />
                ) : (
                  <div
                    className="w-16 h-16 rounded-[var(--radius-sm)] border border-[var(--border)] shrink-0 flex items-center justify-center"
                    style={{ backgroundColor: item.colorHex || "var(--surface-subtle)" }}
                  >
                    <span className="w-5 h-5 rounded-full bg-white/80 border border-black/15" />
                  </div>
                )}

                <div className="min-w-0 flex-1">
                  <Link
                    href={`/products/${item.slug}`}
                    onClick={closeCart}
                    className="font-display font-semibold text-sm text-[var(--ink)] hover:text-[var(--accent)] line-clamp-2"
                  >
                    {item.name}
                  </Link>
                  <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[var(--ink-muted)]">
                    {item.variantName && <span>{item.variantName}</span>}
                    {item.colorName && (
                      <span className="inline-flex items-center gap-1">
                        <span
                          className="w-2.5 h-2.5 rounded-full border border-black/20"
                          style={{ backgroundColor: item.colorHex || "#1B1A18" }}
                        />
                        {item.colorName}
                      </span>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => removeItem(item.cartItemId)}
                  aria-label={`Remove ${item.name}`}
                  className="p-1.5 text-[var(--ink-muted)] hover:text-[var(--danger)] cursor-pointer"
                >
                  <IconTrash size={16} />
                </button>
              </div>

              {item.customizations.length > 0 && (
                <div className="rounded-[var(--radius-sm)] bg-[var(--surface)] border border-[var(--border)] px-3 py-2 text-xs space-y-1">
                  {item.customizations.map((c) => (
                    <div
                      key={c.fieldKey}
                      className="flex items-center justify-between gap-2"
                    >
                      <span className="text-[var(--ink-muted)] truncate">
                        {c.label}:
                      </span>
                      <span className="font-medium text-[var(--ink)] inline-flex items-center gap-1.5 truncate max-w-[180px]">
                        {c.hex && (
                          <span
                            className="w-2.5 h-2.5 rounded-full border border-black/20 shrink-0"
                            style={{ backgroundColor: c.hex }}
                          />
                        )}
                        <span className="truncate">{c.displayValue}</span>
                      </span>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex items-center justify-between gap-3">
                <div className="inline-flex items-center rounded-[var(--radius-sm)] border border-[var(--border-strong)] bg-[var(--surface)]">
                  <button
                    type="button"
                    aria-label="Decrease quantity"
                    onClick={() =>
                      updateQuantity(item.cartItemId, item.quantity - 1)
                    }
                    className="w-9 h-9 flex items-center justify-center text-[var(--ink)] hover:bg-[var(--surface-subtle)] cursor-pointer"
                  >
                    <IconMinus size={14} />
                  </button>
                  <span className="w-9 text-center text-sm font-mono tabular-nums">
                    {item.quantity}
                  </span>
                  <button
                    type="button"
                    aria-label="Increase quantity"
                    onClick={() =>
                      updateQuantity(item.cartItemId, item.quantity + 1)
                    }
                    className="w-9 h-9 flex items-center justify-center text-[var(--ink)] hover:bg-[var(--surface-subtle)] cursor-pointer"
                  >
                    <IconPlus size={14} />
                  </button>
                </div>

                <span className="font-mono font-semibold text-sm tabular-nums text-[var(--ink)]">
                  {formatMoney(
                    item.unitPricePaise * item.quantity,
                    currencySymbol
                  )}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </Drawer>
  );
}
