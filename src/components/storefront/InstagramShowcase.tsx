"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { Reveal } from "@/components/ui/MotionPrimitives";
import {
  IconArrowRight,
  IconChevronLeft,
  IconChevronRight,
  IconExternalLink,
  IconInstagram,
  IconLayers,
  IconPlay,
  IconWhatsApp,
} from "@/components/ui/Icons";
import { formatMoney } from "@/lib/format";
import {
  buildGeneralEnquiryMessage,
  buildProductEnquiryMessage,
  buildWhatsAppUrl,
} from "@/lib/whatsapp";
import type { PublicInstagramPost } from "@/lib/meta";
import type { SiteConfig } from "@/lib/settings";

function normalizeHandle(raw: string): string {
  return raw.replace(/^@/, "").trim();
}

export function InstagramShowcase({
  posts,
  isFallback,
  handles,
  contact,
  businessName,
  currencySymbol = "₹",
}: {
  posts: PublicInstagramPost[];
  isFallback: boolean;
  handles: string[];
  contact: SiteConfig["contact"];
  businessName: string;
  currencySymbol?: string;
}) {
  const pathname = usePathname();
  const [selectedHandle, setSelectedHandle] = useState("");
  const [activeIndex, setActiveIndex] = useState<number | null>(null);

  const cleanHandles = useMemo(() => {
    const base = handles.map(normalizeHandle).filter(Boolean);
    const fromPosts = posts.map((p) => normalizeHandle(p.igAccountHandle)).filter(Boolean);
    return Array.from(new Set([...base, ...fromPosts]));
  }, [handles, posts]);

  const postHandles = useMemo(
    () =>
      Array.from(
        new Set(posts.map((p) => normalizeHandle(p.igAccountHandle)).filter(Boolean))
      ),
    [posts]
  );

  const visiblePosts = useMemo(() => {
    const filtered = selectedHandle
      ? posts.filter(
          (p) => normalizeHandle(p.igAccountHandle).toLowerCase() === selectedHandle.toLowerCase()
        )
      : posts;
    return filtered.slice(0, 6);
  }, [posts, selectedHandle]);

  const activePost =
    activeIndex !== null && activeIndex >= 0 && activeIndex < visiblePosts.length
      ? visiblePosts[activeIndex]
      : null;

  useEffect(() => {
    if (activeIndex === null || visiblePosts.length <= 1) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        setActiveIndex((i) =>
          i === null ? 0 : (i - 1 + visiblePosts.length) % visiblePosts.length
        );
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        setActiveIndex((i) => (i === null ? 0 : (i + 1) % visiblePosts.length));
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeIndex, visiblePosts.length]);

  if (pathname?.startsWith("/checkout")) {
    return null;
  }

  if (posts.length === 0 && cleanHandles.length === 0) {
    return null;
  }

  const activeWaUrl = activePost
    ? buildWhatsAppUrl(
        contact,
        activePost.productName
          ? buildProductEnquiryMessage({
              businessName,
              productName: activePost.productName,
              sku: "",
            })
          : buildGeneralEnquiryMessage(
              businessName,
              activePost.caption
                ? `an Instagram piece ("${activePost.caption.slice(0, 60)}")`
                : `an item from @${normalizeHandle(activePost.igAccountHandle) || cleanHandles[0] || "ams3d.in"}`
            )
      )
    : "#";

  return (
    <section
      aria-label="Instagram showcase"
      className="w-full bg-[var(--surface)] border-t border-[var(--border)] pt-14 pb-16 lg:pt-20 lg:pb-24 px-5 sm:px-8 lg:px-12 xl:px-14"
    >
      <Reveal className="w-full space-y-8">
        {/* Header & Multi-Account Follow Pills */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <span className="font-script text-2xl sm:text-3xl text-[var(--accent)] block leading-snug">
              Fresh off the print bed
            </span>
            <h2 className="font-display font-bold text-3xl sm:text-4xl text-[var(--ink)] tracking-tight">
              Follow along on Instagram
            </h2>
            <p className="text-sm sm:text-base text-[var(--ink-muted)] leading-relaxed">
              Daily workshop builds, custom desk nameplates, and recent orders across our pages. Click any tile to shop the print or message us for custom work.
            </p>
          </div>

          {cleanHandles.length > 0 && (
            <div className="flex flex-wrap items-center gap-2.5">
              {cleanHandles.map((handle) => (
                <a
                  key={handle}
                  href={`https://instagram.com/${handle}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-press min-h-[40px] px-3.5 rounded-full border border-[var(--border-strong)] bg-[var(--bg)] hover:border-[var(--accent)] hover:text-[var(--accent)] text-xs font-mono font-semibold text-[var(--ink)] inline-flex items-center gap-2 transition-colors"
                >
                  <IconInstagram size={15} className="text-[var(--accent)]" />
                  <span>@{handle}</span>
                  <IconExternalLink size={12} className="opacity-65" />
                </a>
              ))}
            </div>
          )}
        </div>

        {/* Account Filter Tabs when synced posts come from multiple accounts */}
        {!isFallback && postHandles.length > 1 && (
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter Instagram posts by account">
            <button
              type="button"
              onClick={() => {
                setSelectedHandle("");
                setActiveIndex(null);
              }}
              className={`btn-press min-h-[38px] px-4 rounded-full text-xs font-semibold border cursor-pointer transition-colors ${
                selectedHandle === ""
                  ? "bg-[var(--surface-dark)] text-white border-[var(--surface-dark)]"
                  : "bg-[var(--bg)] text-[var(--ink)] border-[var(--border)] hover:border-[var(--border-strong)]"
              }`}
            >
              All ({posts.length})
            </button>
            {postHandles.map((handle) => {
              const active = selectedHandle.toLowerCase() === handle.toLowerCase();
              return (
                <button
                  key={handle}
                  type="button"
                  onClick={() => {
                    setSelectedHandle(handle);
                    setActiveIndex(null);
                  }}
                  className={`btn-press min-h-[38px] px-4 rounded-full text-xs font-mono font-semibold border cursor-pointer transition-colors ${
                    active
                      ? "bg-[var(--surface-dark)] text-white border-[var(--surface-dark)]"
                      : "bg-[var(--bg)] text-[var(--ink)] border-[var(--border)] hover:border-[var(--border-strong)]"
                  }`}
                >
                  @{handle}
                </button>
              );
            })}
          </div>
        )}

        {/* 6-Tile Responsive Lookbook Grid */}
        {visiblePosts.length > 0 && (
          <div className="w-full grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5 sm:gap-4 lg:gap-5">
            {visiblePosts.map((post, idx) => {
              const handle = normalizeHandle(post.igAccountHandle) || cleanHandles[0] || "ams3d.in";
              const tileLabel = post.productName
                ? `${post.productName} on @${handle}`
                : `Instagram post from @${handle}`;
              return (
                <button
                  key={post.id}
                  type="button"
                  onClick={() => setActiveIndex(idx)}
                  aria-label={tileLabel}
                  className="group relative w-full aspect-[4/5] rounded-[var(--radius-md)] overflow-hidden border border-[var(--border)] bg-[var(--surface-subtle)] text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)] focus-visible:ring-offset-2"
                >
                  <img
                    src={post.imageUrl}
                    alt={post.caption || post.productName || `${businessName} 3D print`}
                    loading="lazy"
                    className="w-full h-full object-cover transition-transform duration-500 ease-[cubic-bezier(0.23,1,0.32,1)] group-hover:scale-[1.04]"
                  />

                  {/* Top Handle & Media Type Indicators */}
                  <div className="absolute top-2.5 left-2.5 right-2.5 flex items-center justify-between gap-2 pointer-events-none">
                    {cleanHandles.length > 1 ? (
                      <span className="bg-black/65 backdrop-blur-sm text-white font-mono text-[11px] font-medium px-2 py-0.5 rounded-full truncate max-w-[78%]">
                        @{handle}
                      </span>
                    ) : (
                      <span />
                    )}

                    {post.mediaType === "REELS" && (
                      <span
                        className="w-7 h-7 rounded-full bg-black/65 backdrop-blur-sm text-white inline-flex items-center justify-center shrink-0"
                        title="Reel"
                      >
                        <IconPlay size={13} />
                      </span>
                    )}
                    {post.mediaType === "CAROUSEL_ALBUM" && (
                      <span
                        className="w-7 h-7 rounded-full bg-black/65 backdrop-blur-sm text-white inline-flex items-center justify-center shrink-0"
                        title="Carousel"
                      >
                        <IconLayers size={13} />
                      </span>
                    )}
                  </div>

                  {/* Subtle Bottom Caption & Shoppable Pill */}
                  <div className="absolute inset-x-0 bottom-0 pt-10 p-3 bg-gradient-to-t from-black/85 via-black/40 to-transparent flex flex-col justify-end gap-1.5">
                    {post.productName ? (
                      <span className="inline-flex items-center gap-1 self-start max-w-full bg-white/95 text-[var(--ink)] text-[11px] font-semibold px-2 py-0.5 rounded-full truncate shadow-sm">
                        <span className="truncate">{post.productName}</span>
                      </span>
                    ) : post.caption ? (
                      <p className="text-xs text-white/95 line-clamp-2 leading-snug font-medium">
                        {post.caption}
                      </p>
                    ) : null}

                    {(post.likesCount > 0 || post.commentsCount > 0) && (
                      <div className="text-[11px] font-mono text-white/85 flex items-center gap-2.5">
                        {post.likesCount > 0 && <span>{post.likesCount} likes</span>}
                        {post.commentsCount > 0 && (
                          <span>{post.commentsCount} comments</span>
                        )}
                      </div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </Reveal>

      {/* Shoppable Lightbox Modal */}
      <Modal
        open={activePost !== null}
        onClose={() => setActiveIndex(null)}
        title={
          activePost
            ? `@${normalizeHandle(activePost.igAccountHandle) || cleanHandles[0] || "ams3d.in"}`
            : "Instagram Showcase"
        }
        description={activePost?.productName || "Workshop gallery post"}
        maxWidthClass="max-w-3xl"
      >
        {activePost && (
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
            <div className="md:col-span-7">
              <div className="relative aspect-[4/5] w-full rounded-[var(--radius-md)] overflow-hidden bg-[var(--surface-subtle)] border border-[var(--border)]">
                <img
                  src={activePost.imageUrl}
                  alt={activePost.caption || activePost.productName || businessName}
                  className="w-full h-full object-cover"
                />
                {activePost.mediaType !== "IMAGE" && (
                  <span className="absolute top-3 left-3 bg-black/70 text-white text-xs font-mono px-2.5 py-1 rounded-full inline-flex items-center gap-1.5">
                    {activePost.mediaType === "REELS" ? (
                      <>
                        <IconPlay size={12} />
                        <span>Reel</span>
                      </>
                    ) : (
                      <>
                        <IconLayers size={12} />
                        <span>Carousel</span>
                      </>
                    )}
                  </span>
                )}
              </div>
            </div>

            <div className="md:col-span-5 flex flex-col gap-4">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--border)]">
                <span className="inline-flex items-center gap-1.5 text-sm font-mono font-semibold text-[var(--ink)]">
                  <IconInstagram size={16} className="text-[var(--accent)]" />
                  <span>
                    @{normalizeHandle(activePost.igAccountHandle) || cleanHandles[0] || "ams3d.in"}
                  </span>
                </span>
                <a
                  href={activePost.permalink}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs font-semibold text-[var(--accent)] hover:underline inline-flex items-center gap-1 py-1.5"
                >
                  <span>View on Instagram</span>
                  <IconExternalLink size={12} />
                </a>
              </div>

              {activePost.caption && (
                <p className="text-sm text-[var(--ink)] leading-relaxed whitespace-pre-line">
                  {activePost.caption}
                </p>
              )}

              {activePost.hashtags && (
                <p className="text-xs font-mono text-[var(--ink-muted)] leading-relaxed break-words">
                  {activePost.hashtags}
                </p>
              )}

              {(activePost.likesCount > 0 || activePost.commentsCount > 0) && (
                <div className="flex items-center gap-4 text-xs font-mono text-[var(--ink-muted)] pt-1">
                  {activePost.likesCount > 0 && (
                    <span>{activePost.likesCount} likes</span>
                  )}
                  {activePost.commentsCount > 0 && (
                    <span>{activePost.commentsCount} comments</span>
                  )}
                </div>
              )}

              {activePost.productSlug && (
                <div className="rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg)] p-3.5 space-y-3">
                  <div className="flex items-center gap-3">
                    {(activePost.productImageUrl || activePost.imageUrl) && (
                      <img
                        src={activePost.productImageUrl || activePost.imageUrl}
                        alt={activePost.productName}
                        className="w-12 h-12 rounded-[var(--radius-sm)] object-cover border border-[var(--border)] shrink-0"
                      />
                    )}
                    <div className="min-w-0">
                      <div className="font-display font-semibold text-sm text-[var(--ink)] truncate">
                        {activePost.productName}
                      </div>
                      {activePost.productPricePaise > 0 && (
                        <div className="font-mono text-xs font-semibold text-[var(--accent)] tabular-nums">
                          {formatMoney(activePost.productPricePaise, currencySymbol)}
                        </div>
                      )}
                    </div>
                  </div>
                  <Link
                    href={`/products/${activePost.productSlug}`}
                    onClick={() => setActiveIndex(null)}
                    className="block"
                  >
                    <Button variant="accent" size="sm" fullWidth>
                      <span>Customize &amp; Order</span>
                      <IconArrowRight size={14} />
                    </Button>
                  </Link>
                </div>
              )}

              <a
                href={activeWaUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="block"
              >
                <Button variant="whatsapp" size="md" fullWidth>
                  <IconWhatsApp size={17} />
                  <span>Ask on WhatsApp</span>
                </Button>
              </a>

              {visiblePosts.length > 1 && activeIndex !== null && (
                <div className="flex items-center justify-between gap-2 pt-3 mt-1 border-t border-[var(--border)]">
                  <button
                    type="button"
                    onClick={() =>
                      setActiveIndex(
                        (activeIndex - 1 + visiblePosts.length) % visiblePosts.length
                      )
                    }
                    className="btn-press min-h-[38px] px-3 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg)] hover:border-[var(--border-strong)] text-xs font-medium text-[var(--ink)] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <IconChevronLeft size={15} />
                    <span>Previous</span>
                  </button>
                  <span className="text-xs font-mono text-[var(--ink-muted)] tabular-nums">
                    {activeIndex + 1} / {visiblePosts.length}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setActiveIndex((activeIndex + 1) % visiblePosts.length)
                    }
                    className="btn-press min-h-[38px] px-3 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg)] hover:border-[var(--border-strong)] text-xs font-medium text-[var(--ink)] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <span>Next</span>
                    <IconChevronRight size={15} />
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>
    </section>
  );
}
