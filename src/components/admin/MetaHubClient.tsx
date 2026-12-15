"use client";

import React, { useState } from "react";
import Link from "next/link";
import { sileo } from "sileo";
import { Button } from "@/components/ui/Button";
import { Input, Select, Switch, Textarea } from "@/components/ui/Fields";
import { MediaUploader } from "@/components/ui/MediaUploader";
import { QuickDeleteButton } from "@/components/admin/QuickDeleteButton";
import { Badge } from "@/components/ui/Primitives";
import { Tabs } from "@/components/ui/Tabs";
import {
  IconCopy,
  IconExternalLink,
  IconInstagram,
  IconMegaphone,
  IconPlus,
  IconSettings,
} from "@/components/ui/Icons";
import { formatMoney } from "@/lib/format";
import type { HydratedProduct } from "@/lib/catalog";
import type { MaskedMetaStatus } from "@/lib/meta";

interface MetaPostItem {
  id: string;
  productId: string | null;
  productName: string;
  productSlug: string;
  productSku: string;
  igAccountHandle: string;
  igMediaId: string;
  permalink: string;
  mediaType: "IMAGE" | "REELS" | "CAROUSEL_ALBUM";
  imageUrl: string;
  caption: string;
  hashtags: string;
  status: "draft" | "published" | "synced" | "failed";
  likesCount: number;
  commentsCount: number;
  errorMessage: string;
  publishedAt: string | Date | null;
}

interface MetaCampaignItem {
  id: string;
  metaCampaignId: string;
  productId: string | null;
  productName: string;
  productSlug: string;
  name: string;
  objective: string;
  status: "PAUSED" | "ACTIVE" | "ARCHIVED";
  dailyBudgetPaise: number;
  currency: string;
  targetUrl: string;
  instagramPermalink: string;
  impressions: number;
  clicks: number;
  spendPaise: number;
  ctr: number;
}

interface IgCommentItem {
  id: string;
  text: string;
  username?: string;
  timestamp?: string;
  like_count?: number;
}

export function MetaHubClient({
  initialStatus,
  initialPosts,
  initialCampaigns,
  initialProducts,
  instagramHandles,
  siteUrl,
  businessName,
  studioCity = "India",
  currencySymbol,
  initialFeedUrl,
  initialProductId = "",
}: {
  initialStatus: MaskedMetaStatus;
  initialPosts: MetaPostItem[];
  initialCampaigns: MetaCampaignItem[];
  initialProducts: HydratedProduct[];
  instagramHandles: string[];
  siteUrl: string;
  businessName: string;
  studioCity?: string;
  currencySymbol: string;
  initialFeedUrl: string;
  initialProductId?: string;
}) {
  const [tab, setTab] = useState(
    initialProductId ? "publish" : "credentials"
  );
  const [status, setStatus] = useState<MaskedMetaStatus>(initialStatus);
  const [posts, setPosts] = useState<MetaPostItem[]>(initialPosts);
  const [campaigns, setCampaigns] =
    useState<MetaCampaignItem[]>(initialCampaigns);
  const [products, setProducts] = useState<HydratedProduct[]>(initialProducts);

  // Credentials form state
  const [graphApiVersion, setGraphApiVersion] = useState(
    initialStatus.graphApiVersion || "v21.0"
  );
  const [appId, setAppId] = useState(initialStatus.appId);
  const [appSecret, setAppSecret] = useState(initialStatus.maskedAppSecret);
  const [accessToken, setAccessToken] = useState(
    initialStatus.maskedAccessToken
  );
  const [pageId, setPageId] = useState(initialStatus.pageId);
  const [igBusinessId, setIgBusinessId] = useState(
    initialStatus.instagramBusinessAccountId
  );
  const [igHandle, setIgHandle] = useState(
    initialStatus.instagramHandle || instagramHandles[0] || "ams3d.in"
  );
  const [adAccountId, setAdAccountId] = useState(initialStatus.adAccountId);
  const [catalogId, setCatalogId] = useState(initialStatus.catalogId);
  const [pixelId, setPixelId] = useState(initialStatus.pixelId);
  const [capiTestEventCode, setCapiTestEventCode] = useState(
    initialStatus.capiTestEventCode
  );
  const [autoTagOnPublish, setAutoTagOnPublish] = useState(
    initialStatus.autoTagProductOnPublish
  );
  const [savingCreds, setSavingCreds] = useState(false);
  const [testingMeta, setTestingMeta] = useState(false);
  const [diagnostics, setDiagnostics] = useState<
    Array<{ surface: string; ok: boolean; detail: string }>
  >([]);

  // Publish & Tag state
  const firstProd =
    products.find((p) => p.id === initialProductId) || products[0];
  const [pubProductId, setPubProductId] = useState(firstProd?.id || "");
  const [pubMediaType, setPubMediaType] = useState<"IMAGE" | "REELS">("IMAGE");
  const [pubImageUrl, setPubImageUrl] = useState(
    firstProd?.images[0]?.url || ""
  );
  const cityTag = (studioCity || "India").replace(/[^A-Za-z0-9]/g, "") || "India";
  const [pubCaption, setPubCaption] = useState(
    firstProd
      ? `${firstProd.name}, printed to order in ${studioCity} by ${businessName} (${formatMoney(
          firstProd.basePricePaise,
          currencySymbol
        )}).\n\nPersonalize colors & text or order on WhatsApp directly from the shop (${firstProd.sku}).`
      : ""
  );
  const [pubHashtags, setPubHashtags] = useState(
    `#AMS3DPrinting #Custom3DPrint #3DPrintingIndia #${cityTag}Makers #MadeToOrder`
  );
  const [pubAutoLink, setPubAutoLink] = useState(true);
  const [pubAttachShoppingTag, setPubAttachShoppingTag] = useState(false);
  const [publishing, setPublishing] = useState(false);

  // Quick manual IG URL <-> Product link
  const [linkProductId, setLinkProductId] = useState(firstProd?.id || "");
  const [linkUrl, setLinkUrl] = useState(firstProd?.instagramPostUrl || "");
  const [linking, setLinking] = useState(false);

  // Sync & comments state
  const [syncingPosts, setSyncingPosts] = useState(false);
  const [showManualForm, setShowManualForm] = useState(false);
  const [manualHandle, setManualHandle] = useState(
    initialStatus.instagramHandle || instagramHandles[0] || "ams3d.in"
  );
  const [manualPermalink, setManualPermalink] = useState("");
  const [manualMediaType, setManualMediaType] = useState<
    "IMAGE" | "REELS" | "CAROUSEL_ALBUM"
  >("IMAGE");
  const [manualProductId, setManualProductId] = useState("");
  const [manualImageUrl, setManualImageUrl] = useState("");
  const [manualCaption, setManualCaption] = useState("");
  const [addingManual, setAddingManual] = useState(false);
  const [activeCommentPost, setActiveCommentPost] =
    useState<MetaPostItem | null>(null);
  const [comments, setComments] = useState<IgCommentItem[]>([]);
  const [loadingComments, setLoadingComments] = useState(false);
  const [replyText, setReplyText] = useState("");
  const [replyTargetId, setReplyTargetId] = useState("");

  // Ads Manager state
  const [syncingAds, setSyncingAds] = useState(false);
  const [creatingAd, setCreatingAd] = useState(false);
  const [adName, setAdName] = useState(
    firstProd ? `${firstProd.name} Traffic` : "Custom 3D Campaign"
  );
  const [adObjective, setAdObjective] = useState<
    "OUTCOME_TRAFFIC" | "OUTCOME_SALES" | "OUTCOME_ENGAGEMENT" | "OUTCOME_LEADS"
  >("OUTCOME_TRAFFIC");
  const [adBudgetRupees, setAdBudgetRupees] = useState("500");
  const [adProductId, setAdProductId] = useState(firstProd?.id || "");
  const [adTargetUrl, setAdTargetUrl] = useState(
    firstProd
      ? `${siteUrl.replace(/\/+$/, "")}/products/${firstProd.slug}`
      : siteUrl
  );
  const [adIgPermalink, setAdIgPermalink] = useState(
    firstProd?.instagramPostUrl || ""
  );

  // Catalog / CAPI actions
  const [syncingCatalog, setSyncingCatalog] = useState(false);
  const [testingCapi, setTestingCapi] = useState(false);

  const onSelectPubProduct = (id: string) => {
    setPubProductId(id);
    const p = products.find((item) => item.id === id);
    if (p) {
      setPubImageUrl(p.images[0]?.url || "");
      setPubCaption(
        `${p.name}, printed to order in ${studioCity} by ${businessName} (${formatMoney(
          p.basePricePaise,
          currencySymbol
        )}).\n\nPersonalize colors & text or order on WhatsApp directly from the shop (${p.sku}).`
      );
    }
  };

  const onSelectAdProduct = (id: string) => {
    setAdProductId(id);
    const p = products.find((item) => item.id === id);
    if (p) {
      setAdName(`${p.name} Campaign`);
      setAdTargetUrl(`${siteUrl.replace(/\/+$/, "")}/products/${p.slug}`);
      setAdIgPermalink(p.instagramPostUrl || "");
    }
  };

  const saveCredentials = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingCreds(true);
    try {
      const res = await fetch("/api/admin/meta/config", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          graphApiVersion,
          appId,
          appSecret,
          accessToken,
          pageId,
          instagramBusinessAccountId: igBusinessId,
          instagramHandle: igHandle,
          adAccountId,
          catalogId,
          pixelId,
          capiTestEventCode,
          autoTagProductOnPublish: autoTagOnPublish,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        sileo.error({ title: data.error || "Failed to save Meta credentials" });
        return;
      }
      setStatus(data.status);
      setAppSecret(data.status.maskedAppSecret);
      setAccessToken(data.status.maskedAccessToken);
      sileo.success({
        title: "Meta credentials encrypted & stored",
        description: "Saved safely in SQLite integration_secrets.",
      });
    } finally {
      setSavingCreds(false);
    }
  };

  const runDiagnostics = async () => {
    setTestingMeta(true);
    try {
      const res = await fetch("/api/admin/meta/config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "test" }),
      });
      const data = await res.json();
      setDiagnostics(data.checks || []);
      if (data.ok) {
        sileo.success({ title: "Meta Graph API connected", description: data.message });
      } else {
        sileo.warning({ title: "Diagnostics notice", description: data.message });
      }
    } finally {
      setTestingMeta(false);
    }
  };

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    setPublishing(true);
    try {
      const res = await fetch("/api/admin/meta/posts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "publish",
          productId: pubProductId || undefined,
          imageUrl: pubImageUrl,
          mediaType: pubMediaType,
          caption: pubCaption,
          hashtags: pubHashtags,
          autoLinkProduct: pubAutoLink,
          attachShoppingTag: pubAttachShoppingTag,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        sileo.error({
          title: "Instagram publish failed",
          description: data.error || "Check your IG Business Account ID and token.",
        });
        return;
      }
      setPosts(data.posts || []);
      if (data.permalink && pubProductId && pubAutoLink) {
        setProducts((prev) =>
          prev.map((p) =>
            p.id === pubProductId
              ? {
                  ...p,
                  instagramPostUrl: data.permalink,
                  instagramMediaId: data.igMediaId || "",
                }
              : p
          )
        );
      }
      sileo.success({
        title: "Published to Instagram & tagged product",
        description: data.permalink || data.igMediaId,
      });
    } finally {
      setPublishing(false);
    }
  };

  const handleManualLink = async (e: React.FormEvent) => {
    e.preventDefault();
    setLinking(true);
    try {
      const res = await fetch("/api/admin/meta/posts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "link",
          productId: linkProductId,
          permalink: linkUrl,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        sileo.error({ title: data.error || "Could not link Instagram post" });
        return;
      }
      setPosts(data.posts || []);
      setProducts((prev) =>
        prev.map((p) =>
          p.id === linkProductId
            ? { ...p, instagramPostUrl: data.permalink }
            : p
        )
      );
      sileo.success({
        title: "Product tagged to Instagram post",
        description: "Storefront cards & product page now link directly to this post.",
      });
    } finally {
      setLinking(false);
    }
  };

  const tagExistingPostToProduct = async (
    post: MetaPostItem,
    targetProductId: string
  ) => {
    if (!targetProductId) {
      await fetch("/api/admin/meta/posts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "unlink", postId: post.id }),
      }).then(async (r) => {
        const d = await r.json();
        if (d.posts) setPosts(d.posts);
      });
      setProducts((prev) =>
        prev.map((p) =>
          p.id === post.productId
            ? { ...p, instagramPostUrl: "", instagramMediaId: "" }
            : p
        )
      );
      sileo.success({ title: "Product link removed from post" });
      return;
    }

    const res = await fetch("/api/admin/meta/posts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "link",
        productId: targetProductId,
        permalink: post.permalink,
        igMediaId: post.igMediaId,
        imageUrl: post.imageUrl,
        caption: post.caption,
        igAccountHandle: post.igAccountHandle,
        mediaType: post.mediaType,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      sileo.error({ title: data.error || "Failed to tag post" });
      return;
    }
    setPosts(data.posts || []);
    setProducts((prev) =>
      prev.map((p) =>
        p.id === targetProductId
          ? {
              ...p,
              instagramPostUrl: data.permalink,
              instagramMediaId: post.igMediaId,
            }
          : p
      )
    );
    sileo.success({ title: "Instagram post tagged to product" });
  };

  const handleAddManualPost = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddingManual(true);
    try {
      const res = await fetch("/api/admin/meta/posts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create_manual",
          igAccountHandle: manualHandle,
          permalink: manualPermalink,
          mediaType: manualMediaType,
          productId: manualProductId || undefined,
          imageUrl: manualImageUrl,
          caption: manualCaption,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        sileo.error({ title: data.error || "Could not add showcase post" });
        return;
      }
      setPosts(data.posts || []);
      setManualPermalink("");
      setManualImageUrl("");
      setManualCaption("");
      setManualProductId("");
      setShowManualForm(false);
      sileo.success({
        title: "Added to storefront Instagram feed",
        description: `Showing under @${manualHandle.replace(/^@/, "")}`,
      });
    } finally {
      setAddingManual(false);
    }
  };

  const handleDeletePost = async (postId: string) => {
    const res = await fetch("/api/admin/meta/posts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "delete", postId }),
    });
    const data = await res.json();
    if (!res.ok) {
      sileo.error({ title: data.error || "Failed to delete post" });
      return;
    }
    setPosts(data.posts || []);
    if (activeCommentPost?.id === postId) {
      setActiveCommentPost(null);
      setComments([]);
    }
    sileo.success({ title: "Instagram post removed" });
  };

  const syncLiveMedia = async () => {
    setSyncingPosts(true);
    try {
      const res = await fetch("/api/admin/meta/posts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "sync" }),
      });
      const data = await res.json();
      if (!res.ok) {
        sileo.error({ title: "Sync failed", description: data.error });
        return;
      }
      setPosts(data.posts || []);
      sileo.success({
        title: `Synced ${data.syncedCount} Instagram posts`,
        description:
          data.autoMatchedCount > 0
            ? `Auto-matched ${data.autoMatchedCount} posts by SKU/name.`
            : undefined,
      });
    } finally {
      setSyncingPosts(false);
    }
  };

  const inspectComments = async (post: MetaPostItem) => {
    setActiveCommentPost(post);
    if (!post.igMediaId) {
      setComments([]);
      return;
    }
    setLoadingComments(true);
    try {
      const res = await fetch(
        `/api/admin/meta/comments?mediaId=${encodeURIComponent(post.igMediaId)}`
      );
      const data = await res.json();
      if (!res.ok) {
        sileo.error({ title: data.error || "Could not load comments" });
        setComments([]);
        return;
      }
      setComments(data.comments || []);
    } finally {
      setLoadingComments(false);
    }
  };

  const sendCommentReply = async (commentId: string) => {
    if (!replyText.trim()) return;
    const res = await fetch("/api/admin/meta/comments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ commentId, message: replyText }),
    });
    const data = await res.json();
    if (!res.ok) {
      sileo.error({ title: data.error || "Reply failed" });
      return;
    }
    sileo.success({ title: "Reply posted on Instagram" });
    setReplyText("");
    setReplyTargetId("");
  };

  const syncAds = async () => {
    setSyncingAds(true);
    try {
      const res = await fetch("/api/admin/meta/ads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "sync" }),
      });
      const data = await res.json();
      if (!res.ok) {
        sileo.error({ title: "Meta Ads sync failed", description: data.error });
        return;
      }
      setCampaigns(data.campaigns || []);
      sileo.success({ title: `Synced ${data.syncedCount} ad campaigns` });
    } finally {
      setSyncingAds(false);
    }
  };

  const createCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatingAd(true);
    try {
      const res = await fetch("/api/admin/meta/ads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "create",
          name: adName,
          objective: adObjective,
          dailyBudgetRupees: Number(adBudgetRupees) || 500,
          productId: adProductId || undefined,
          targetUrl: adTargetUrl,
          instagramPermalink: adIgPermalink,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        sileo.error({ title: data.error || "Failed to create campaign" });
        return;
      }
      setCampaigns(data.campaigns || []);
      sileo.success({
        title:
          data.mode === "live"
            ? "Campaign created on Meta Ads (PAUSED)"
            : "Campaign brief saved locally (PAUSED)",
        description:
          data.mode === "draft"
            ? "Connect Ad Account ID & token to push live."
            : undefined,
      });
    } finally {
      setCreatingAd(false);
    }
  };

  const toggleCampaignStatus = async (c: MetaCampaignItem) => {
    const nextStatus = c.status === "ACTIVE" ? "PAUSED" : "ACTIVE";
    const res = await fetch("/api/admin/meta/ads", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "status",
        id: c.id,
        status: nextStatus,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      sileo.error({ title: data.error || "Failed to update status" });
      return;
    }
    setCampaigns(data.campaigns || []);
    sileo.success({ title: `Campaign marked ${nextStatus}` });
  };

  const pushCatalog = async () => {
    setSyncingCatalog(true);
    try {
      const res = await fetch("/api/admin/meta/catalog", { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        sileo.error({ title: "Catalog sync failed", description: data.error });
        return;
      }
      sileo.success({
        title: `Pushed ${data.pushedCount} items to Meta Commerce`,
      });
    } finally {
      setSyncingCatalog(false);
    }
  };

  const fireTestCapi = async () => {
    setTestingCapi(true);
    try {
      const res = await fetch("/api/admin/meta/config", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "test_capi" }),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        sileo.warning({
          title: "CAPI notice",
          description: data.reason || data.message || "Pixel or token missing",
        });
        return;
      }
      sileo.success({ title: "Meta Conversions API test event received" });
    } finally {
      setTestingCapi(false);
    }
  };

  const copyFeedUrl = async () => {
    await navigator.clipboard.writeText(initialFeedUrl);
    sileo.success({ title: "Meta Catalog CSV feed URL copied" });
  };

  return (
    <div className="w-full flex flex-col gap-6">
      {/* Header + Capability Strip */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="font-display font-bold text-2xl sm:text-3xl text-[var(--ink)]">
            Meta, Instagram &amp; Ads Studio
          </h1>
          <p className="text-sm text-[var(--ink-muted)] mt-1">
            Publish posts &amp; reels, automatically tag products to their Instagram post link, sync comments, manage Meta Ads, and feed Meta Commerce &amp; Pixel.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={status.capabilities.instagramPublishing ? "ok" : "warn"}>
            IG API:{" "}
            {status.capabilities.instagramPublishing ? "Ready" : "Keys needed"}
          </Badge>
          <Badge tone={status.capabilities.adsManager ? "ok" : "neutral"}>
            Ads: {status.capabilities.adsManager ? "Ready" : "Draft mode"}
          </Badge>
          <Badge tone={status.capabilities.commerceCatalog ? "ok" : "neutral"}>
            Catalog:{" "}
            {status.capabilities.commerceCatalog ? "Connected" : "CSV Feed ready"}
          </Badge>
          <Badge tone={status.capabilities.pixelAndCapi ? "ok" : "neutral"}>
            Pixel: {status.capabilities.pixelAndCapi ? status.pixelId : "Off"}
          </Badge>
        </div>
      </div>

      <Tabs
        activeId={tab}
        onChange={setTab}
        tabs={[
          { id: "credentials", label: "API Credentials" },
          { id: "publish", label: "Publish & Tag Product" },
          {
            id: "posts",
            label: "Posts & Comments",
            badge: posts.length,
          },
          {
            id: "matrix",
            label: "Product Tagging",
            badge: products.filter((p) => p.instagramPostUrl).length,
          },
          {
            id: "ads",
            label: "Meta Ads Manager",
            badge: campaigns.length,
          },
          { id: "catalog", label: "Catalog Feed & Pixel" },
        ]}
      />

      {/* 1. API Credentials & Diagnostics */}
      {tab === "credentials" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={saveCredentials}
            className="lg:col-span-8 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-6 space-y-5"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <IconSettings size={18} className="text-[var(--accent)]" />
                <h2 className="font-display font-semibold text-lg text-[var(--ink)]">
                  Encrypted Meta Graph API Credentials
                </h2>
              </div>
              <Badge tone="neutral">AES-256-GCM DB Storage</Badge>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <Input
                label="Graph API Version"
                value={graphApiVersion}
                onChange={(e) => setGraphApiVersion(e.target.value)}
                placeholder="v21.0"
                className="font-mono"
              />
              <Input
                label="Meta App ID"
                value={appId}
                onChange={(e) => setAppId(e.target.value)}
                className="font-mono"
              />
              <Input
                label="Meta App Secret"
                type="password"
                value={appSecret}
                onChange={(e) => setAppSecret(e.target.value)}
                className="font-mono"
              />
            </div>

            <Input
              label="System User / Long-Lived Page Access Token"
              type="password"
              value={accessToken}
              onChange={(e) => setAccessToken(e.target.value)}
              placeholder="EAAG…"
              hint="Requires instagram_basic, instagram_content_publish, instagram_manage_comments, ads_management, and catalog_management scopes for full live API control."
              className="font-mono"
            />

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <Input
                label="Facebook Page ID"
                value={pageId}
                onChange={(e) => setPageId(e.target.value)}
                className="font-mono"
              />
              <Input
                label="Instagram Business Account ID"
                value={igBusinessId}
                onChange={(e) => setIgBusinessId(e.target.value)}
                placeholder="17841…"
                className="font-mono"
              />
              <Select
                label="Primary Instagram Handle"
                value={igHandle}
                onChange={(e) => setIgHandle(e.target.value)}
              >
                {[...new Set([igHandle, ...instagramHandles])]
                  .filter(Boolean)
                  .map((h) => {
                    const clean = h.replace(/^@/, "");
                    return (
                      <option key={clean} value={clean}>
                        @{clean}
                      </option>
                    );
                  })}
              </Select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <Input
                label="Meta Ad Account ID"
                value={adAccountId}
                onChange={(e) => setAdAccountId(e.target.value)}
                placeholder="act_1234567890"
                className="font-mono"
              />
              <Input
                label="Meta Commerce Catalog ID"
                value={catalogId}
                onChange={(e) => setCatalogId(e.target.value)}
                className="font-mono"
              />
              <Input
                label="Meta Pixel / Dataset ID"
                value={pixelId}
                onChange={(e) => setPixelId(e.target.value)}
                placeholder="Numeric Pixel ID"
                className="font-mono"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
              <Input
                label="CAPI Test Event Code (optional)"
                value={capiTestEventCode}
                onChange={(e) => setCapiTestEventCode(e.target.value)}
                placeholder="TEST12345"
                className="font-mono"
              />
              <Switch
                checked={autoTagOnPublish}
                onChange={setAutoTagOnPublish}
                label="Auto-link published IG post URL onto product"
              />
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Button type="submit" variant="accent" loading={savingCreds}>
                Save Encrypted Meta Keys
              </Button>
              <Button
                type="button"
                variant="secondary"
                loading={testingMeta}
                onClick={() => void runDiagnostics()}
              >
                Test All Meta Connections
              </Button>
            </div>
          </form>

          <div className="lg:col-span-4 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-6 space-y-4">
            <h3 className="font-display font-semibold text-base text-[var(--ink)]">
              Live Graph API Diagnostics
            </h3>
            {diagnostics.length === 0 ? (
              <p className="text-sm text-[var(--ink-muted)]">
                Save your credentials and click <strong>Test All Meta Connections</strong> to verify your Instagram Business account, Ad Account, Commerce Catalog, and Pixel.
              </p>
            ) : (
              <div className="space-y-2.5">
                {diagnostics.map((d) => (
                  <div
                    key={d.surface}
                    className={`p-3 rounded-[var(--radius-md)] border text-xs ${
                      d.ok
                        ? "bg-[var(--ok-soft)] border-[var(--ok)]/30 text-[var(--ink)]"
                        : "bg-[var(--warn-soft)] border-[var(--warn)]/30 text-[var(--ink)]"
                    }`}
                  >
                    <div className="font-semibold">
                      {d.surface}: {d.ok ? "Connected" : "Action required"}
                    </div>
                    <div className="text-[var(--ink-muted)] mt-0.5 break-all">
                      {d.detail}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 2. Publish Post & Auto-Tag Product + Quick Link */}
      {tab === "publish" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handlePublish}
            className="lg:col-span-7 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-6 space-y-5"
          >
            <div className="flex items-center gap-2">
              <IconInstagram size={18} className="text-[var(--accent)]" />
              <h2 className="font-display font-semibold text-lg text-[var(--ink)]">
                Publish to @{igHandle.replace(/^@/, "")} &amp; Tag Product
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Select
                label="Product to feature & tag"
                value={pubProductId}
                onChange={(e) => onSelectPubProduct(e.target.value)}
              >
                <option value="">General studio post (no product link)</option>
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.sku})
                  </option>
                ))}
              </Select>

              <Select
                label="Instagram format"
                value={pubMediaType}
                onChange={(e) =>
                  setPubMediaType(e.target.value as "IMAGE" | "REELS")
                }
              >
                <option value="IMAGE">Feed Image Post</option>
                <option value="REELS">Instagram Reel (Video URL)</option>
              </Select>
            </div>

            <Input
              label={
                pubMediaType === "REELS"
                  ? "Public MP4 Reel URL"
                  : "Public Image URL (auto-filled from product)"
              }
              required
              value={pubImageUrl}
              onChange={(e) => setPubImageUrl(e.target.value)}
              placeholder="/showcase/desk-nameplate.jpg or https://..."
            />

            <Textarea
              label="Instagram caption"
              rows={4}
              required
              value={pubCaption}
              onChange={(e) => setPubCaption(e.target.value)}
            />

            <Input
              label="Hashtags"
              value={pubHashtags}
              onChange={(e) => setPubHashtags(e.target.value)}
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Switch
                checked={pubAutoLink}
                onChange={setPubAutoLink}
                label="Auto-save post URL onto product page"
              />
              <Switch
                checked={pubAttachShoppingTag}
                onChange={setPubAttachShoppingTag}
                label="Attach Meta Shop product tag (Catalog ID)"
              />
            </div>

            <Button type="submit" variant="accent" size="lg" loading={publishing}>
              Publish Post &amp; Tag Product via Meta API
            </Button>
          </form>

          {/* Instant Manual Tagging (works even without Meta API approval) */}
          <form
            onSubmit={handleManualLink}
            className="lg:col-span-5 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-6 space-y-4"
          >
            <h2 className="font-display font-semibold text-lg text-[var(--ink)]">
              Tag Existing Instagram Post to Product
            </h2>
            <p className="text-xs text-[var(--ink-muted)] leading-relaxed">
              Already posted a product photo or Reel on{" "}
              <strong>@ams3d.in</strong>, <strong>@ams3d.store</strong>, or{" "}
              <strong>@ams3d.shop</strong>? Paste its link below to attach it directly to the storefront product card &amp; detail page.
            </p>

            <Select
              label="Target product"
              value={linkProductId}
              onChange={(e) => {
                const id = e.target.value;
                setLinkProductId(id);
                const found = products.find((p) => p.id === id);
                setLinkUrl(found?.instagramPostUrl || "");
              }}
            >
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </Select>

            <Input
              label="Instagram Post / Reel Permalink"
              required
              value={linkUrl}
              onChange={(e) => setLinkUrl(e.target.value)}
              placeholder="https://www.instagram.com/p/..."
            />

            <Button type="submit" variant="primary" fullWidth loading={linking}>
              Link Instagram Post to Product
            </Button>
          </form>
        </div>
      )}

      {/* 3. Posts & Comments */}
      {tab === "posts" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-8 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] p-4">
              <div className="text-sm text-[var(--ink-muted)] max-w-md">
                Pull live Instagram posts from Meta or curate posts from any handle (@ams3d.in, @ams3d.store, @ams3d.shop) to appear above the storefront footer.
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => setShowManualForm((v) => !v)}
                >
                  <IconPlus size={15} />
                  <span>{showManualForm ? "Close Form" : "Add Post to Feed"}</span>
                </Button>
                <Button
                  type="button"
                  variant="primary"
                  loading={syncingPosts}
                  onClick={() => void syncLiveMedia()}
                >
                  Sync Live Instagram Media
                </Button>
              </div>
            </div>

            {showManualForm && (
              <form
                onSubmit={handleAddManualPost}
                className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-5 space-y-4"
              >
                <div className="font-display font-semibold text-base text-[var(--ink)]">
                  Add Instagram Post to Pre-Footer Feed
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <Select
                    label="Instagram Account"
                    value={manualHandle}
                    onChange={(e) => setManualHandle(e.target.value)}
                  >
                    {[...new Set([igHandle, ...instagramHandles])]
                      .filter(Boolean)
                      .map((h) => {
                        const clean = h.replace(/^@/, "");
                        return (
                          <option key={clean} value={clean}>
                            @{clean}
                          </option>
                        );
                      })}
                  </Select>

                  <Select
                    label="Media Type"
                    value={manualMediaType}
                    onChange={(e) =>
                      setManualMediaType(
                        e.target.value as "IMAGE" | "REELS" | "CAROUSEL_ALBUM"
                      )
                    }
                  >
                    <option value="IMAGE">Photo Post</option>
                    <option value="REELS">Reel</option>
                    <option value="CAROUSEL_ALBUM">Carousel</option>
                  </Select>

                  <Select
                    label="Tag Product (optional)"
                    value={manualProductId}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      setManualProductId(nextId);
                      const prod = products.find((p) => p.id === nextId);
                      if (prod && !manualImageUrl && prod.images[0]?.url) {
                        setManualImageUrl(prod.images[0].url);
                      }
                    }}
                  >
                    <option value="">Behind-the-scenes / No product</option>
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.sku})
                      </option>
                    ))}
                  </Select>
                </div>

                <Input
                  label="Instagram Post / Reel URL (optional)"
                  type="url"
                  value={manualPermalink}
                  onChange={(e) => setManualPermalink(e.target.value)}
                  placeholder={`https://www.instagram.com/p/... (defaults to @${manualHandle.replace(/^@/, "")})`}
                />

                <MediaUploader
                  label="Cover Photo"
                  accept="image/*"
                  hint="Upload a photo or paste a URL. Leave blank if you tagged a product above."
                  value={manualImageUrl}
                  onChange={setManualImageUrl}
                />

                <Input
                  label="Direct Image URL (optional)"
                  value={manualImageUrl}
                  onChange={(e) => setManualImageUrl(e.target.value)}
                  placeholder="/showcase/desk-nameplate.jpg or https://..."
                />

                <Textarea
                  label="Short Caption"
                  rows={2}
                  value={manualCaption}
                  onChange={(e) => setManualCaption(e.target.value)}
                  placeholder="Dual-color desk nameplate printed in Warm Alabaster and Copper Gold..."
                />

                <div className="flex items-center justify-end gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => setShowManualForm(false)}
                  >
                    Cancel
                  </Button>
                  <Button type="submit" variant="accent" loading={addingManual}>
                    Save to Storefront Feed
                  </Button>
                </div>
              </form>
            )}

            {posts.length === 0 ? (
              <div className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-8 text-center text-sm text-[var(--ink-muted)]">
                No Instagram posts synced or linked yet. Publish a post or tag an existing post link in the <strong>Publish &amp; Tag Product</strong> tab.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {posts.map((post) => (
                  <div
                    key={post.id}
                    className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] overflow-hidden flex flex-col"
                  >
                    {post.imageUrl && (
                      <div className="aspect-[16/10] bg-[var(--surface-subtle)] border-b border-[var(--border)] overflow-hidden">
                        <img
                          src={post.imageUrl}
                          alt={post.caption || "Instagram post"}
                          className="w-full h-full object-cover"
                        />
                      </div>
                    )}
                    <div className="p-4 flex-1 flex flex-col gap-3">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <Badge
                          tone={
                            post.status === "failed"
                              ? "danger"
                              : post.status === "published"
                              ? "ok"
                              : "neutral"
                          }
                        >
                          {post.mediaType} · {post.status}
                        </Badge>
                        <span className="font-mono text-[var(--ink-muted)]">
                          @{post.igAccountHandle || "ams3d.in"}
                        </span>
                      </div>

                      <p className="text-xs text-[var(--ink-muted)] line-clamp-3">
                        {post.caption}
                      </p>

                      {post.errorMessage && (
                        <p className="text-xs text-[var(--danger)]">
                          {post.errorMessage}
                        </p>
                      )}

                      <div className="text-xs font-mono text-[var(--ink-muted)] flex items-center gap-4">
                        <span>{post.likesCount} likes</span>
                        <span>{post.commentsCount} comments</span>
                      </div>

                      <div className="pt-2 border-t border-[var(--border)] space-y-2 mt-auto">
                        <Select
                          label="Tagged storefront product"
                          value={post.productId || ""}
                          onChange={(e) =>
                            void tagExistingPostToProduct(post, e.target.value)
                          }
                        >
                          <option value="">Not linked to any product</option>
                          {products.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name} ({p.sku})
                            </option>
                          ))}
                        </Select>

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                          <div className="flex flex-wrap items-center gap-2">
                            {post.permalink && (
                              <a
                                href={post.permalink}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-xs font-semibold text-[var(--accent)] hover:underline inline-flex items-center gap-1"
                              >
                                <span>Open on IG</span>
                                <IconExternalLink size={12} />
                              </a>
                            )}
                            <Button
                              type="button"
                              size="sm"
                              variant="secondary"
                              onClick={() => void inspectComments(post)}
                            >
                              Comments ({post.commentsCount})
                            </Button>
                          </div>
                          <QuickDeleteButton
                            compact
                            label="Delete"
                            onConfirm={() => handleDeletePost(post.id)}
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Comment Inspector & Reply Panel */}
          <aside className="lg:col-span-4 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-5 space-y-4">
            <h3 className="font-display font-semibold text-base text-[var(--ink)]">
              Instagram Comment Moderation
            </h3>
            {!activeCommentPost ? (
              <p className="text-xs text-[var(--ink-muted)]">
                Select <strong>Comments</strong> on any Instagram post to read questions and reply with direct product &amp; WhatsApp links.
              </p>
            ) : (
              <div className="space-y-4">
                <div className="text-xs text-[var(--ink-muted)] border-b border-[var(--border)] pb-2">
                  Selected post:{" "}
                  <strong className="text-[var(--ink)]">
                    {activeCommentPost.productName || "Studio post"}
                  </strong>
                </div>

                {loadingComments ? (
                  <p className="text-xs text-[var(--ink-muted)]">
                    Fetching live comments from Meta…
                  </p>
                ) : comments.length === 0 ? (
                  <p className="text-xs text-[var(--ink-muted)]">
                    No comments found or live Meta token needed to query this post&apos;s comments.
                  </p>
                ) : (
                  <div className="space-y-3 max-h-[380px] overflow-y-auto">
                    {comments.map((cm) => (
                      <div
                        key={cm.id}
                        className="p-3 rounded-[var(--radius-sm)] border border-[var(--border)] bg-[var(--bg)] space-y-2 text-xs"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-[var(--ink)]">
                            @{cm.username || "user"}
                          </span>
                          <button
                            type="button"
                            onClick={() => setReplyTargetId(cm.id)}
                            className="text-[var(--accent)] hover:underline cursor-pointer"
                          >
                            Reply
                          </button>
                        </div>
                        <p className="text-[var(--ink-muted)]">{cm.text}</p>

                        {replyTargetId === cm.id && (
                          <div className="pt-2 space-y-2">
                            <Textarea
                              rows={2}
                              value={replyText}
                              onChange={(e) => setReplyText(e.target.value)}
                              placeholder="Type your reply…"
                            />
                            <div className="flex flex-wrap gap-2">
                              {activeCommentPost.productSlug && (
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="secondary"
                                  onClick={() =>
                                    setReplyText(
                                      `Order or customize this piece directly here: ${siteUrl.replace(
                                        /\/+$/,
                                        ""
                                      )}/products/${activeCommentPost.productSlug} or message on WhatsApp for custom colors.`
                                    )
                                  }
                                >
                                  Insert Product Link
                                </Button>
                              )}
                              <Button
                                type="button"
                                size="sm"
                                variant="accent"
                                onClick={() => void sendCommentReply(cm.id)}
                              >
                                Send Reply
                              </Button>
                            </div>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </aside>
        </div>
      )}

      {/* 4. Product Tagging Matrix */}
      {tab === "matrix" && (
        <div className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] overflow-x-auto">
          <table className="w-full text-left text-sm border-collapse">
            <thead>
              <tr className="border-b border-[var(--border)] bg-[var(--bg)] text-xs text-[var(--ink-muted)]">
                <th className="p-4 font-semibold">Product</th>
                <th className="p-4 font-semibold">Price / SKU</th>
                <th className="p-4 font-semibold">Tagged Instagram Link</th>
                <th className="p-4 font-semibold">Catalog ID</th>
                <th className="p-4 font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {products.map((p) => (
                <tr key={p.id}>
                  <td className="p-4">
                    <div className="flex items-center gap-3">
                      {p.images[0]?.url && (
                        <img
                          src={p.images[0].url}
                          alt={p.name}
                          className="w-11 h-11 rounded-[var(--radius-sm)] object-cover border border-[var(--border)] shrink-0"
                        />
                      )}
                      <div>
                        <div className="font-semibold text-[var(--ink)]">
                          {p.name}
                        </div>
                        <div className="text-xs text-[var(--ink-muted)]">
                          /products/{p.slug}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td className="p-4 font-mono text-xs">
                    <div>{formatMoney(p.basePricePaise, currencySymbol)}</div>
                    <div className="text-[var(--ink-muted)]">{p.sku}</div>
                  </td>
                  <td className="p-4 max-w-[260px]">
                    {p.instagramPostUrl ? (
                      <a
                        href={p.instagramPostUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs text-[var(--accent)] hover:underline break-all"
                      >
                        {p.instagramPostUrl}
                      </a>
                    ) : (
                      <span className="text-xs text-[var(--ink-muted)]">
                        Not linked
                      </span>
                    )}
                  </td>
                  <td className="p-4 font-mono text-xs text-[var(--ink-muted)]">
                    {p.metaCatalogItemId || "—"}
                  </td>
                  <td className="p-4">
                    <div className="flex flex-wrap gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        onClick={() => {
                          onSelectPubProduct(p.id);
                          setTab("publish");
                        }}
                      >
                        Publish / Tag
                      </Button>
                      <Link href={`/admin/products/${p.id}`}>
                        <Button type="button" size="sm" variant="ghost">
                          Edit
                        </Button>
                      </Link>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* 5. Meta Ads Manager */}
      {tab === "ads" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={createCampaign}
            className="lg:col-span-5 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-6 space-y-4"
          >
            <div className="flex items-center gap-2">
              <IconMegaphone size={18} className="text-[var(--accent)]" />
              <h2 className="font-display font-semibold text-lg text-[var(--ink)]">
                Create Meta Ad Campaign
              </h2>
            </div>
            <p className="text-xs text-[var(--ink-muted)]">
              All new campaigns are created <strong>PAUSED</strong> so you can review creatives &amp; audience inside Meta Ads Manager before any spend occurs.
            </p>

            <Select
              label="Promote product (auto-fills URL & IG link)"
              value={adProductId}
              onChange={(e) => onSelectAdProduct(e.target.value)}
            >
              <option value="">General Storefront Campaign</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </Select>

            <Input
              label="Campaign name"
              required
              value={adName}
              onChange={(e) => setAdName(e.target.value)}
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Select
                label="Campaign objective"
                value={adObjective}
                onChange={(e) =>
                  setAdObjective(
                    e.target.value as
                      | "OUTCOME_TRAFFIC"
                      | "OUTCOME_SALES"
                      | "OUTCOME_ENGAGEMENT"
                      | "OUTCOME_LEADS"
                  )
                }
              >
                <option value="OUTCOME_TRAFFIC">Website Traffic</option>
                <option value="OUTCOME_SALES">Catalog Conversions / Sales</option>
                <option value="OUTCOME_ENGAGEMENT">IG Post Engagement</option>
                <option value="OUTCOME_LEADS">WhatsApp / Custom Leads</option>
              </Select>

              <Input
                label="Daily budget (INR)"
                type="number"
                min={100}
                value={adBudgetRupees}
                onChange={(e) => setAdBudgetRupees(e.target.value)}
                className="font-mono"
              />
            </div>

            <Input
              label="Landing page URL"
              value={adTargetUrl}
              onChange={(e) => setAdTargetUrl(e.target.value)}
            />

            <Input
              label="Tagged Instagram Post URL (optional)"
              value={adIgPermalink}
              onChange={(e) => setAdIgPermalink(e.target.value)}
              placeholder="https://www.instagram.com/p/..."
            />

            <Button type="submit" variant="accent" fullWidth loading={creatingAd}>
              <IconPlus size={16} />
              <span>Create Paused Campaign</span>
            </Button>
          </form>

          <div className="lg:col-span-7 space-y-4">
            <div className="rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--surface)] p-4 flex flex-wrap items-center justify-between gap-3">
              <span className="text-sm font-semibold text-[var(--ink)]">
                Studio Campaigns ({campaigns.length})
              </span>
              <Button
                type="button"
                variant="primary"
                size="sm"
                loading={syncingAds}
                onClick={() => void syncAds()}
              >
                Sync Live Meta Campaigns
              </Button>
            </div>

            {campaigns.length === 0 ? (
              <div className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-8 text-center text-sm text-[var(--ink-muted)]">
                No campaigns synced or created yet. Create a campaign brief on the left or sync from your connected Ad Account.
              </div>
            ) : (
              <div className="space-y-3">
                {campaigns.map((c) => (
                  <div
                    key={c.id}
                    className="rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-5 flex flex-col gap-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <Badge tone={c.status === "ACTIVE" ? "ok" : "warn"}>
                            {c.status}
                          </Badge>
                          <span className="font-mono text-xs text-[var(--ink-muted)]">
                            {c.objective}
                          </span>
                        </div>
                        <h3 className="mt-1.5 font-display font-semibold text-lg text-[var(--ink)]">
                          {c.name}
                        </h3>
                        {c.metaCampaignId && (
                          <div className="text-[11px] font-mono text-[var(--ink-muted)]">
                            Meta ID: {c.metaCampaignId}
                          </div>
                        )}
                      </div>

                      <Button
                        type="button"
                        size="sm"
                        variant={c.status === "ACTIVE" ? "secondary" : "primary"}
                        onClick={() => void toggleCampaignStatus(c)}
                      >
                        {c.status === "ACTIVE" ? "Pause" : "Activate"}
                      </Button>
                    </div>

                    <div className="grid grid-cols-4 gap-3 pt-3 border-t border-[var(--border)] text-xs font-mono">
                      <div>
                        <div className="text-[var(--ink-muted)]">Daily</div>
                        <div className="font-semibold text-[var(--ink)]">
                          {formatMoney(c.dailyBudgetPaise, currencySymbol)}
                        </div>
                      </div>
                      <div>
                        <div className="text-[var(--ink-muted)]">Impr.</div>
                        <div className="font-semibold text-[var(--ink)]">
                          {c.impressions.toLocaleString()}
                        </div>
                      </div>
                      <div>
                        <div className="text-[var(--ink-muted)]">Clicks</div>
                        <div className="font-semibold text-[var(--ink)]">
                          {c.clicks.toLocaleString()}
                        </div>
                      </div>
                      <div>
                        <div className="text-[var(--ink-muted)]">Spend</div>
                        <div className="font-semibold text-[var(--ink)]">
                          {formatMoney(c.spendPaise, currencySymbol)}
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* 6. Commerce Catalog Feed & Pixel / CAPI */}
      {tab === "catalog" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-6 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-6 space-y-4">
            <h2 className="font-display font-semibold text-lg text-[var(--ink)]">
              Meta Commerce Manager Product Feed
            </h2>
            <p className="text-xs text-[var(--ink-muted)] leading-relaxed">
              Use this live CSV data feed URL in <strong>Meta Commerce Manager → Catalog → Data Sources</strong> for scheduled hourly imports (works immediately, even without Graph API tokens), or push updates instantaneously via the Catalog Batch API.
            </p>

            <div className="p-3 rounded-[var(--radius-md)] border border-[var(--border)] bg-[var(--bg)] font-mono text-xs break-all text-[var(--ink)]">
              {initialFeedUrl}
            </div>

            <div className="flex flex-wrap gap-3">
              <Button type="button" variant="secondary" onClick={() => void copyFeedUrl()}>
                <IconCopy size={15} />
                <span>Copy Feed URL</span>
              </Button>
              <a
                href="/api/feeds/meta-catalog.csv"
                target="_blank"
                rel="noopener noreferrer"
              >
                <Button type="button" variant="ghost">
                  <span>Preview CSV Feed</span>
                  <IconExternalLink size={14} />
                </Button>
              </a>
              <Button
                type="button"
                variant="accent"
                loading={syncingCatalog}
                onClick={() => void pushCatalog()}
              >
                Push {products.length} Items via Catalog API
              </Button>
            </div>
          </div>

          <div className="lg:col-span-6 rounded-[var(--radius-lg)] border border-[var(--border)] bg-[var(--surface)] p-6 space-y-4">
            <h2 className="font-display font-semibold text-lg text-[var(--ink)]">
              Meta Pixel + Server-Side Conversions API (CAPI)
            </h2>
            <p className="text-xs text-[var(--ink-muted)] leading-relaxed">
              When a Pixel ID is saved under <strong>API Credentials</strong>, the storefront tracks{" "}
              <code>PageView</code>, <code>ViewContent</code>, and <code>AddToCart</code>, while{" "}
              <code>POST /api/orders</code> automatically dispatches hashed server-side <code>Purchase</code> events directly to Meta CAPI for iOS / ad-blocker-resilient attribution.
            </p>

            <div className="text-xs font-mono space-y-1 p-3 rounded-[var(--radius-md)] bg-[var(--bg)] border border-[var(--border)]">
              <div>Pixel ID: {status.pixelId || "Not configured"}</div>
              <div>Test Event Code: {status.capiTestEventCode || "None (Production mode)"}</div>
            </div>

            <Button
              type="button"
              variant="primary"
              loading={testingCapi}
              onClick={() => void fireTestCapi()}
            >
              Send Test CAPI PageView Event
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
