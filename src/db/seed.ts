import crypto from "crypto";
import { getDb } from "@/db";
import {
  categories,
  filamentColors,
  productColors,
  productCustomOptions,
  productImages,
  products,
  productVariants,
  serviceablePincodes,
  shippingMethods,
} from "@/db/schema";
import { invalidateCatalogCaches } from "@/lib/catalog";

export async function seedStarterCatalog(): Promise<{
  categoriesAdded: number;
  colorsAdded: number;
  productsAdded: number;
  shippingMethodsAdded: number;
  pincodeRulesAdded: number;
}> {
  const db = getDb();
  const now = new Date();

  const existingProducts = db.select({ id: products.id }).from(products).all();
  if (existingProducts.length > 0) {
    return {
      categoriesAdded: 0,
      colorsAdded: 0,
      productsAdded: 0,
      shippingMethodsAdded: 0,
      pincodeRulesAdded: 0,
    };
  }

  const colorDefs = [
    {
      id: "col-terracotta",
      name: "Molten Terracotta",
      hex: "#D94E1F",
      materialType: "PLA+",
      finish: "matte" as const,
      surchargePaise: 0,
      sortOrder: 1,
    },
    {
      id: "col-carbon",
      name: "Carbon Black",
      hex: "#1B1A18",
      materialType: "PLA+",
      finish: "matte" as const,
      surchargePaise: 0,
      sortOrder: 2,
    },
    {
      id: "col-alabaster",
      name: "Warm Alabaster",
      hex: "#ECE7DD",
      materialType: "PLA+",
      finish: "matte" as const,
      surchargePaise: 0,
      sortOrder: 3,
    },
    {
      id: "col-champagne",
      name: "Silk Champagne Gold",
      hex: "#C59B48",
      materialType: "Silk PLA",
      finish: "silk" as const,
      surchargePaise: 5000,
      sortOrder: 4,
    },
    {
      id: "col-sage",
      name: "Studio Sage Olive",
      hex: "#586F5B",
      materialType: "PLA+",
      finish: "matte" as const,
      surchargePaise: 0,
      sortOrder: 5,
    },
    {
      id: "col-cobalt",
      name: "Cobalt Precision",
      hex: "#1E4B8F",
      materialType: "PETG",
      finish: "glossy" as const,
      surchargePaise: 4000,
      sortOrder: 6,
    },
    {
      id: "col-walnut",
      name: "Walnut Wood-Fill",
      hex: "#6B4C35",
      materialType: "Wood PLA",
      finish: "matte" as const,
      surchargePaise: 8000,
      sortOrder: 7,
    },
    {
      id: "col-frost",
      name: "Translucent Frost",
      hex: "#D8E1E6",
      materialType: "PETG",
      finish: "glossy" as const,
      surchargePaise: 6000,
      sortOrder: 8,
    },
  ];

  for (const c of colorDefs) {
    db.insert(filamentColors)
      .values({ ...c, inStock: true, createdAt: now })
      .onConflictDoNothing()
      .run();
  }

  const categoryDefs = [
    {
      id: "cat-nameplates",
      name: "Custom Nameplates",
      slug: "custom-nameplates",
      description:
        "Dual-color extruded desk nameplates, studio signs, and door plaques built around your lettering.",
      sortOrder: 1,
    },
    {
      id: "cat-desk-gear",
      name: "Desk & Studio Gear",
      slug: "desk-studio-gear",
      description:
        "Modular organizers, headphone mounts, and controller stands tailored to your workspace.",
      sortOrder: 2,
    },
    {
      id: "cat-gifts",
      name: "Personalized Gifts",
      slug: "personalized-gifts",
      description:
        "Raised-letter keychains, luggage tags, and custom keepsakes printed to order.",
      sortOrder: 3,
    },
    {
      id: "cat-lamps",
      name: "Lithophanes & Decor",
      slug: "lithophanes-decor",
      description:
        "Backlit 3D photo cubes and architectural planters printed in fine 0.12mm layers.",
      sortOrder: 4,
    },
    {
      id: "cat-cultural",
      name: "Cultural",
      slug: "cultural",
      description:
        "Sacred mandir murtis, festive lotus diya lanterns, heritage nameplates, and architectural temple miniatures.",
      sortOrder: 5,
    },
  ];

  for (const cat of categoryDefs) {
    db.insert(categories)
      .values({ ...cat, imageUrl: "", active: true, createdAt: now })
      .onConflictDoNothing()
      .run();
  }

  const productDefs = [
    {
      id: "prod-desk-nameplate",
      categoryId: "cat-nameplates",
      name: "Dual-Layer Custom 3D Desk Nameplate",
      slug: "dual-layer-custom-desk-nameplate",
      shortDescription:
        "Extruded dual-tone nameplate with raised typography and weighted studio base.",
      description:
        "Printed on multi-material calibrated extruders so your name and title fuse cleanly into a rigid desk block—never painted or stickered. Customize the lettering, typeface, secondary accent bar, and width.",
      basePricePaise: 69900,
      compareAtPricePaise: 89900,
      sku: "AMS-NP-01",
      leadTimeDays: 2,
      weightGrams: 220,
      isCustomizable: true,
      show3dPreview: true,
      isCultural: false,
      previewPreset: "nameplate" as const,
      featured: true,
      imageUrl: "/showcase/desk-nameplate.jpg",
      variants: [
        {
          name: "Compact Desk (160 × 45 mm)",
          sku: "AMS-NP-01-S",
          priceDeltaPaise: 0,
          dimensionsMm: "160 × 45 × 28 mm",
          weightGrams: 180,
        },
        {
          name: "Executive Wide (220 × 55 mm)",
          sku: "AMS-NP-01-M",
          priceDeltaPaise: 25000,
          dimensionsMm: "220 × 55 × 32 mm",
          weightGrams: 260,
        },
        {
          name: "Studio Sign (280 × 70 mm)",
          sku: "AMS-NP-01-L",
          priceDeltaPaise: 49000,
          dimensionsMm: "280 × 70 × 38 mm",
          weightGrams: 380,
        },
      ],
      colors: [
        "col-carbon",
        "col-terracotta",
        "col-alabaster",
        "col-sage",
        "col-walnut",
        "col-champagne",
      ],
      options: [
        {
          fieldKey: "custom_name",
          label: "Primary Name / Text",
          fieldType: "text" as const,
          required: true,
          placeholder: "e.g. Aarav Mehta",
          helpText: "Extruded in raised 3D lettering across the front face.",
          maxLength: 24,
          priceDeltaPaise: 0,
          choices: [],
        },
        {
          fieldKey: "subtitle_line",
          label: "Optional Role or Tagline",
          fieldType: "text" as const,
          required: false,
          placeholder: "e.g. Lead Architect",
          helpText: "Printed cleanly on the lower bevel.",
          maxLength: 32,
          priceDeltaPaise: 9900,
          choices: [],
        },
        {
          fieldKey: "font_style",
          label: "Lettering Typeface",
          fieldType: "font_picker" as const,
          required: true,
          placeholder: "",
          helpText: "Engineered stroke widths for crisp nozzle extrusion.",
          maxLength: null,
          priceDeltaPaise: 0,
          choices: [
            { label: "Geometric Grotesk", value: "grotesk", priceDeltaPaise: 0 },
            { label: "Technical Mono", value: "mono", priceDeltaPaise: 0 },
            { label: "Bold Block Slab", value: "slab", priceDeltaPaise: 5000 },
          ],
        },
        {
          fieldKey: "letter_accent",
          label: "Raised Lettering Accent Color",
          fieldType: "color_picker" as const,
          required: true,
          placeholder: "",
          helpText: "Contrasting filament for the extruded text.",
          maxLength: null,
          priceDeltaPaise: 0,
          choices: [
            { label: "Molten Terracotta", value: "#D94E1F", hex: "#D94E1F", priceDeltaPaise: 0 },
            { label: "Warm Alabaster", value: "#ECE7DD", hex: "#ECE7DD", priceDeltaPaise: 0 },
            { label: "Champagne Gold", value: "#C59B48", hex: "#C59B48", priceDeltaPaise: 5000 },
            { label: "Carbon Black", value: "#1B1A18", hex: "#1B1A18", priceDeltaPaise: 0 },
          ],
        },
        {
          fieldKey: "magnetic_backing",
          label: "Add Embedded Neodymium Magnets",
          fieldType: "checkbox" as const,
          required: false,
          placeholder: "",
          helpText: "Flush magnets recessed into the rear for metal doors or whiteboards.",
          maxLength: null,
          priceDeltaPaise: 14900,
          choices: [],
        },
      ],
    },
    {
      id: "prod-keychain-tag",
      categoryId: "cat-gifts",
      name: "Personalized 3D Raised Keychain Tag",
      slug: "personalized-3d-raised-keychain-tag",
      shortDescription:
        "Durable PETG multi-color keychain tag with your custom name, handle, or vehicle plate.",
      description:
        "Engineered in impact-resistant PETG with a chamfered perimeter ring and solid stainless split ring included. Ideal for daily keys, studio bags, and batch event favors.",
      basePricePaise: 24900,
      compareAtPricePaise: 34900,
      sku: "AMS-KC-02",
      leadTimeDays: 2,
      weightGrams: 35,
      isCustomizable: true,
      show3dPreview: true,
      isCultural: false,
      previewPreset: "keychain" as const,
      featured: true,
      imageUrl: "/showcase/keychain-tag.jpg",
      variants: [
        {
          name: "Single Tag (65 × 24 mm)",
          sku: "AMS-KC-02-1",
          priceDeltaPaise: 0,
          dimensionsMm: "65 × 24 × 5 mm",
          weightGrams: 35,
        },
        {
          name: "Couple / Team Twin Pack (2×)",
          sku: "AMS-KC-02-2",
          priceDeltaPaise: 19900,
          dimensionsMm: "65 × 24 × 5 mm (×2)",
          weightGrams: 70,
        },
      ],
      colors: [
        "col-terracotta",
        "col-carbon",
        "col-cobalt",
        "col-sage",
        "col-champagne",
        "col-alabaster",
      ],
      options: [
        {
          fieldKey: "tag_text",
          label: "Name or Custom Word",
          fieldType: "text" as const,
          required: true,
          placeholder: "e.g. RAPIDSHIFT",
          helpText: "Up to 14 characters for maximum legibility.",
          maxLength: 14,
          priceDeltaPaise: 0,
          choices: [],
        },
        {
          fieldKey: "font_style",
          label: "Font Style",
          fieldType: "font_picker" as const,
          required: true,
          placeholder: "",
          helpText: "",
          maxLength: null,
          priceDeltaPaise: 0,
          choices: [
            { label: "Geometric Grotesk", value: "grotesk", priceDeltaPaise: 0 },
            { label: "Technical Mono", value: "mono", priceDeltaPaise: 0 },
          ],
        },
        {
          fieldKey: "ring_hardware",
          label: "Hardware Clasp",
          fieldType: "radio" as const,
          required: true,
          placeholder: "",
          helpText: "",
          maxLength: null,
          priceDeltaPaise: 0,
          choices: [
            { label: "Brushed Steel Split Ring", value: "split-ring", priceDeltaPaise: 0 },
            { label: "Matte Black Carabiner Hook", value: "carabiner", priceDeltaPaise: 6000 },
          ],
        },
      ],
    },
    {
      id: "prod-headphone-stand",
      categoryId: "cat-desk-gear",
      name: "Custom Name Headphone & Controller Stand",
      slug: "custom-name-headphone-stand",
      shortDescription:
        "Weighted architectural desk stand with an engraved custom nameplate badge on the base.",
      description:
        "Contoured top cradle protects headband padding while the weighted hexagonal base stores dongles or earbuds and carries your custom 3D printed name badge.",
      basePricePaise: 129900,
      compareAtPricePaise: 159900,
      sku: "AMS-ST-03",
      leadTimeDays: 3,
      weightGrams: 410,
      isCustomizable: true,
      show3dPreview: false,
      isCultural: false,
      previewPreset: "stand" as const,
      featured: true,
      imageUrl: "/showcase/headphone-stand.jpg",
      variants: [
        {
          name: "Single Headphone Stand",
          sku: "AMS-ST-03-S",
          priceDeltaPaise: 0,
          dimensionsMm: "120 × 120 × 245 mm",
          weightGrams: 410,
        },
        {
          name: "Dual Headphone + Controller Dock",
          sku: "AMS-ST-03-D",
          priceDeltaPaise: 45000,
          dimensionsMm: "165 × 135 × 260 mm",
          weightGrams: 590,
        },
      ],
      colors: ["col-carbon", "col-walnut", "col-sage", "col-terracotta", "col-alabaster"],
      options: [
        {
          fieldKey: "badge_name",
          label: "Custom Base Badge Name",
          fieldType: "text" as const,
          required: true,
          placeholder: "e.g. Studio Desk 01",
          helpText: "Inlaid flush into the front chamfer of the base.",
          maxLength: 20,
          priceDeltaPaise: 0,
          choices: [],
        },
        {
          fieldKey: "cable_channel",
          label: "Rear Braided Cable Routing Clip",
          fieldType: "checkbox" as const,
          required: false,
          placeholder: "",
          helpText: "Integrated snap clip for USB-C or audio cables.",
          maxLength: null,
          priceDeltaPaise: 9900,
          choices: [],
        },
      ],
    },
    {
      id: "prod-lithophane-lamp",
      categoryId: "cat-lamps",
      name: "Custom Lithophane Photo Cube Lamp",
      slug: "custom-lithophane-photo-cube-lamp",
      shortDescription:
        "Four-sided 3D relief photo lamp printed in warm alabaster with USB-C warm LED core.",
      description:
        "Upload up to four photographs or memories and we convert tonal depth into precision 0.12mm backlit relief panels. Looks sculptural unlit and glows warmly when switched on.",
      basePricePaise: 169900,
      compareAtPricePaise: 199900,
      sku: "AMS-LP-04",
      leadTimeDays: 4,
      weightGrams: 340,
      isCustomizable: true,
      show3dPreview: false,
      isCultural: false,
      previewPreset: "lamp" as const,
      featured: true,
      imageUrl: "/showcase/lithophane-lamp.jpg",
      variants: [
        {
          name: "100mm Desk Cube (Warm 2700K LED)",
          sku: "AMS-LP-04-100",
          priceDeltaPaise: 0,
          dimensionsMm: "105 × 105 × 125 mm",
          weightGrams: 340,
        },
        {
          name: "130mm Gallery Cube (Dimmable USB-C)",
          sku: "AMS-LP-04-130",
          priceDeltaPaise: 50000,
          dimensionsMm: "135 × 135 × 155 mm",
          weightGrams: 490,
        },
      ],
      colors: ["col-alabaster", "col-frost", "col-carbon", "col-walnut"],
      options: [
        {
          fieldKey: "dedication_text",
          label: "Engraved Base Dedication",
          fieldType: "text" as const,
          required: false,
          placeholder: "e.g. Happy Anniversary • 2026",
          helpText: "Carved around the lower frame trim.",
          maxLength: 36,
          priceDeltaPaise: 0,
          choices: [],
        },
        {
          fieldKey: "photo_upload",
          label: "Upload Primary Photo / Artwork",
          fieldType: "file_upload" as const,
          required: false,
          placeholder: "",
          helpText: "PNG, JPG, or ZIP of up to 4 images (max 15MB).",
          maxLength: null,
          priceDeltaPaise: 0,
          choices: [],
        },
        {
          fieldKey: "gift_note",
          label: "Printed Gift Card Note",
          fieldType: "textarea" as const,
          required: false,
          placeholder: "Optional message packed inside the gift box",
          helpText: "",
          maxLength: 200,
          priceDeltaPaise: 0,
          choices: [],
        },
      ],
    },
    {
      id: "prod-modular-caddy",
      categoryId: "cat-desk-gear",
      name: "Precision Modular Desk Valet Tray",
      slug: "precision-modular-desk-valet-tray",
      shortDescription:
        "Ribbed catch-all organizer for pens, SD cards, AirPods, and calipers with custom monogram.",
      description:
        "Designed with chamfered internal pockets and cork-padded feet so small studio tools stay quiet and organized.",
      basePricePaise: 84900,
      compareAtPricePaise: null,
      sku: "AMS-DK-05",
      leadTimeDays: 3,
      weightGrams: 290,
      isCustomizable: true,
      show3dPreview: false,
      isCultural: false,
      previewPreset: "general" as const,
      featured: false,
      imageUrl: "/showcase/modular-caddy.jpg",
      variants: [
        {
          name: "Standard Grid (210 × 110 mm)",
          sku: "AMS-DK-05-STD",
          priceDeltaPaise: 0,
          dimensionsMm: "210 × 110 × 26 mm",
          weightGrams: 290,
        },
        {
          name: "Maker Pro Grid (260 × 140 mm)",
          sku: "AMS-DK-05-PRO",
          priceDeltaPaise: 32000,
          dimensionsMm: "260 × 140 × 30 mm",
          weightGrams: 420,
        },
      ],
      colors: ["col-sage", "col-carbon", "col-terracotta", "col-alabaster", "col-walnut"],
      options: [
        {
          fieldKey: "monogram",
          label: "Front Corner Monogram",
          fieldType: "text" as const,
          required: false,
          placeholder: "e.g. A.M.",
          helpText: "Optional subtle recessed monogram.",
          maxLength: 10,
          priceDeltaPaise: 7500,
          choices: [],
        },
      ],
    },
    {
      id: "prod-faceted-planter",
      categoryId: "cat-lamps",
      name: "Architectural Fluted Planter & Drip Tray",
      slug: "architectural-fluted-planter",
      shortDescription:
        "Watertight PETG fluted planter with matching drainage saucer and optional custom label.",
      description:
        "Thick 4-wall PETG construction holds moisture reliably while highlighting crisp vertical flutes and a removable slotted saucer.",
      basePricePaise: 79900,
      compareAtPricePaise: 99900,
      sku: "AMS-PL-06",
      leadTimeDays: 3,
      weightGrams: 310,
      isCustomizable: true,
      show3dPreview: false,
      isCultural: false,
      previewPreset: "planter" as const,
      featured: true,
      imageUrl: "/showcase/fluted-planter.jpg",
      variants: [
        {
          name: "Succulent Cup (95 mm Ø)",
          sku: "AMS-PL-06-S",
          priceDeltaPaise: 0,
          dimensionsMm: "95 × 95 × 90 mm",
          weightGrams: 220,
        },
        {
          name: "Desk Studio Pot (135 mm Ø)",
          sku: "AMS-PL-06-M",
          priceDeltaPaise: 35000,
          dimensionsMm: "135 × 135 × 125 mm",
          weightGrams: 390,
        },
      ],
      colors: ["col-terracotta", "col-alabaster", "col-sage", "col-walnut", "col-carbon"],
      options: [
        {
          fieldKey: "rim_label",
          label: "Optional Base Rim Engraving",
          fieldType: "text" as const,
          required: false,
          placeholder: "e.g. Monstera Corner",
          helpText: "Printed cleanly onto the saucer front tab.",
          maxLength: 20,
          priceDeltaPaise: 5000,
          choices: [],
        },
      ],
    },
    {
      id: "prod-cultural-ganesha",
      categoryId: "cat-cultural",
      name: "Sculpted Ganesha Mandir Murti",
      slug: "sculpted-ganesha-mandir-murti",
      shortDescription:
        "Minimalist 0.12mm sacred Ganesha sculpture in sandstone alabaster and silk gold filament.",
      description:
        "Printed in high-resolution 0.12mm layers with warm sandstone infill and an optional custom family name pedestal for pooja rooms, housewarming gifts, and festive altars.",
      basePricePaise: 129900,
      compareAtPricePaise: 159900,
      sku: "AMS-CL-01",
      leadTimeDays: 4,
      weightGrams: 340,
      isCustomizable: true,
      show3dPreview: false,
      isCultural: true,
      previewPreset: "general" as const,
      featured: true,
      imageUrl: "/showcase/cultural-ganesha.jpg",
      variants: [
        {
          name: "Mandir Edition (140 mm tall)",
          sku: "AMS-CL-01-S",
          priceDeltaPaise: 0,
          dimensionsMm: "105 × 90 × 140 mm",
          weightGrams: 280,
        },
        {
          name: "Altar Centerpiece (200 mm tall)",
          sku: "AMS-CL-01-L",
          priceDeltaPaise: 55000,
          dimensionsMm: "150 × 125 × 200 mm",
          weightGrams: 520,
        },
      ],
      colors: ["col-alabaster", "col-champagne", "col-walnut", "col-terracotta"],
      options: [
        {
          fieldKey: "pedestal_inscription",
          label: "Base Pedestal Inscription (Optional)",
          fieldType: "text" as const,
          required: false,
          placeholder: "e.g. Shubh Labh / Mehta Family",
          helpText: "Raised cleanly along the front pedestal bevel.",
          maxLength: 28,
          priceDeltaPaise: 12000,
          choices: [],
        },
      ],
    },
    {
      id: "prod-cultural-diya-lamp",
      categoryId: "cat-cultural",
      name: "Lotus Mandala Festive Diya Lantern",
      slug: "lotus-mandala-festive-diya-lantern",
      shortDescription:
        "Geometric carved lotus shadow lantern engineered for warm LED diyas and Diwali decor.",
      description:
        "Delicate lattice geometry projects crisp mandala shadow patterns across walls and tables. Includes a recessed LED tealight cup so the filament never experiences open flame heat.",
      basePricePaise: 84900,
      compareAtPricePaise: 109900,
      sku: "AMS-CL-02",
      leadTimeDays: 3,
      weightGrams: 190,
      isCustomizable: true,
      show3dPreview: false,
      isCultural: true,
      previewPreset: "lamp" as const,
      featured: true,
      imageUrl: "/showcase/cultural-diya-lamp.jpg",
      variants: [
        {
          name: "Single Shadow Lantern",
          sku: "AMS-CL-02-1",
          priceDeltaPaise: 0,
          dimensionsMm: "120 × 120 × 135 mm",
          weightGrams: 190,
        },
        {
          name: "Festive Pair (Set of 2)",
          sku: "AMS-CL-02-2",
          priceDeltaPaise: 69900,
          dimensionsMm: "120 × 120 × 135 mm (×2)",
          weightGrams: 380,
        },
      ],
      colors: ["col-alabaster", "col-champagne", "col-terracotta", "col-walnut"],
      options: [
        {
          fieldKey: "custom_greeting",
          label: "Gift Tag Engraving",
          fieldType: "text" as const,
          required: false,
          placeholder: "e.g. Happy Diwali 2026",
          helpText: "Printed as a matching lotus pendant tag.",
          maxLength: 24,
          priceDeltaPaise: 7500,
          choices: [],
        },
      ],
    },
    {
      id: "prod-cultural-plaque",
      categoryId: "cat-cultural",
      name: "Heritage Lotus Border Entrance Nameplate",
      slug: "heritage-lotus-border-entrance-nameplate",
      shortDescription:
        "Walnut wood-fill and silk gold entrance nameplate framed by a sculpted lotus arch.",
      description:
        "Designed for apartment doors and home foyers. Combines a scalloped traditional arch silhouette with weather-resistant backing and custom raised family lettering.",
      basePricePaise: 149900,
      compareAtPricePaise: 189900,
      sku: "AMS-CL-03",
      leadTimeDays: 4,
      weightGrams: 360,
      isCustomizable: true,
      show3dPreview: false,
      isCultural: true,
      previewPreset: "nameplate" as const,
      featured: false,
      imageUrl: "/showcase/cultural-plaque.jpg",
      variants: [
        {
          name: "Door Plaque (240 × 120 mm)",
          sku: "AMS-CL-03-M",
          priceDeltaPaise: 0,
          dimensionsMm: "240 × 120 × 16 mm",
          weightGrams: 340,
        },
        {
          name: "Villa Grand (310 × 150 mm)",
          sku: "AMS-CL-03-L",
          priceDeltaPaise: 49900,
          dimensionsMm: "310 × 150 × 20 mm",
          weightGrams: 510,
        },
      ],
      colors: ["col-walnut", "col-champagne", "col-carbon", "col-terracotta"],
      options: [
        {
          fieldKey: "family_name",
          label: "Family / Home Name",
          fieldType: "text" as const,
          required: true,
          placeholder: "e.g. The Kulkarni Residence",
          helpText: "Extruded in contrasting silk gold or alabaster.",
          maxLength: 30,
          priceDeltaPaise: 0,
          choices: [],
        },
        {
          fieldKey: "house_number",
          label: "Flat / House Number",
          fieldType: "text" as const,
          required: false,
          placeholder: "e.g. B-402",
          helpText: "Centered cleanly beneath the arch crest.",
          maxLength: 14,
          priceDeltaPaise: 5000,
          choices: [],
        },
      ],
    },
    {
      id: "prod-cultural-temple",
      categoryId: "cat-cultural",
      name: "Classical Temple Shikhara Architectural Model",
      slug: "classical-temple-shikhara-model",
      shortDescription:
        "Fine 0.12mm multi-tiered sandstone temple miniature mounted on a dark slate plinth.",
      description:
        "Celebrates classical Indian temple geometry in crisp matte sandstone filament. Ideal as a cultural collector piece, study centerpiece, or ceremonial presentation trophy.",
      basePricePaise: 179900,
      compareAtPricePaise: 219900,
      sku: "AMS-CL-04",
      leadTimeDays: 5,
      weightGrams: 460,
      isCustomizable: true,
      show3dPreview: false,
      isCultural: true,
      previewPreset: "general" as const,
      featured: false,
      imageUrl: "/showcase/cultural-temple.jpg",
      variants: [
        {
          name: "Collector Scale (180 mm tall)",
          sku: "AMS-CL-04-S",
          priceDeltaPaise: 0,
          dimensionsMm: "130 × 130 × 180 mm",
          weightGrams: 460,
        },
        {
          name: "Exhibition Scale (250 mm tall)",
          sku: "AMS-CL-04-L",
          priceDeltaPaise: 85000,
          dimensionsMm: "180 × 180 × 250 mm",
          weightGrams: 820,
        },
      ],
      colors: ["col-alabaster", "col-walnut", "col-champagne"],
      options: [
        {
          fieldKey: "plaque_dedication",
          label: "Brass-Tone Dedication Plate Text",
          fieldType: "text" as const,
          required: false,
          placeholder: "e.g. Presented to Shri Kulkarni",
          helpText: "Mounted onto the front chamfer of the plinth.",
          maxLength: 36,
          priceDeltaPaise: 15000,
          choices: [],
        },
      ],
    },
  ];

  for (const p of productDefs) {
    db.insert(products)
      .values({
        id: p.id,
        categoryId: p.categoryId,
        name: p.name,
        slug: p.slug,
        shortDescription: p.shortDescription,
        description: p.description,
        basePricePaise: p.basePricePaise,
        compareAtPricePaise: p.compareAtPricePaise,
        sku: p.sku,
        leadTimeDays: p.leadTimeDays,
        weightGrams: p.weightGrams,
        isCustomizable: p.isCustomizable,
        show3dPreview: Boolean((p as { show3dPreview?: boolean }).show3dPreview),
        isCultural: Boolean((p as { isCultural?: boolean }).isCultural),
        previewPreset: p.previewPreset,
        featured: p.featured,
        active: true,
        seoTitle: `${p.name} | AMS 3D Printing`,
        seoDescription: p.shortDescription,
        createdAt: now,
        updatedAt: now,
      })
      .onConflictDoNothing()
      .run();

    const imgUrl = (p as { imageUrl?: string }).imageUrl;
    if (imgUrl) {
      db.insert(productImages)
        .values({
          id: `${p.id}-img-1`,
          productId: p.id,
          url: imgUrl,
          alt: p.name,
          colorId: null,
          sortOrder: 0,
        })
        .onConflictDoNothing()
        .run();
    }

    p.variants.forEach((v, idx) => {
      db.insert(productVariants)
        .values({
          id: `${p.id}-var-${idx + 1}`,
          productId: p.id,
          name: v.name,
          sku: v.sku,
          priceDeltaPaise: v.priceDeltaPaise,
          dimensionsMm: v.dimensionsMm,
          weightGrams: v.weightGrams,
          inStock: true,
          sortOrder: idx + 1,
        })
        .onConflictDoNothing()
        .run();
    });

    p.colors.forEach((colorId) => {
      db.insert(productColors)
        .values({
          id: crypto.randomUUID(),
          productId: p.id,
          colorId,
        })
        .onConflictDoNothing()
        .run();
    });

    p.options.forEach((opt, idx) => {
      db.insert(productCustomOptions)
        .values({
          id: `${p.id}-opt-${idx + 1}`,
          productId: p.id,
          fieldKey: opt.fieldKey,
          label: opt.label,
          fieldType: opt.fieldType,
          required: opt.required,
          placeholder: opt.placeholder,
          helpText: opt.helpText,
          maxLength: opt.maxLength,
          priceDeltaPaise: opt.priceDeltaPaise,
          choicesJson: JSON.stringify(opt.choices),
          sortOrder: idx + 1,
        })
        .onConflictDoNothing()
        .run();
    });
  }

  const shippingDefs = [
    {
      id: "ship-standard",
      name: "Standard Tracked Courier",
      code: "standard",
      description: "Insured surface & air courier in custom foam-lined box.",
      ratePaise: 7900,
      freeAbovePaise: 199900,
      minDays: 3,
      maxDays: 6,
      isPickup: false,
      active: true,
      sortOrder: 1,
    },
    {
      id: "ship-express",
      name: "Express Priority Print & Air Ship",
      code: "express",
      description: "Jumps print queue and dispatches via express air courier.",
      ratePaise: 19900,
      freeAbovePaise: null,
      minDays: 2,
      maxDays: 3,
      isPickup: false,
      active: true,
      sortOrder: 2,
    },
    {
      id: "ship-hyperlocal",
      name: "Metro Hyperlocal Courier",
      code: "hyperlocal",
      description: "Same-day rider dispatch once your print finishes curing.",
      ratePaise: 12000,
      freeAbovePaise: 249900,
      minDays: 1,
      maxDays: 2,
      isPickup: false,
      active: true,
      sortOrder: 3,
    },
    {
      id: "ship-pickup",
      name: "Local Studio Pickup",
      code: "pickup",
      description: "Collect directly from our AMS 3D Printing studio counter.",
      ratePaise: 0,
      freeAbovePaise: 0,
      minDays: 1,
      maxDays: 2,
      isPickup: true,
      active: true,
      sortOrder: 4,
    },
  ];

  for (const s of shippingDefs) {
    db.insert(shippingMethods).values(s).onConflictDoNothing().run();
  }

  const pincodeDefs = [
    {
      id: "pin-blr",
      pattern: "560*",
      city: "Bengaluru",
      state: "Karnataka",
      zone: "Studio Metro",
      extraFeePaise: 0,
      etaDaysOverride: 1,
      codAvailable: true,
      active: true,
    },
    {
      id: "pin-del",
      pattern: "110*",
      city: "New Delhi",
      state: "Delhi",
      zone: "Metro Air",
      extraFeePaise: 0,
      etaDaysOverride: 3,
      codAvailable: true,
      active: true,
    },
    {
      id: "pin-mum",
      pattern: "400*",
      city: "Mumbai",
      state: "Maharashtra",
      zone: "Metro Air",
      extraFeePaise: 0,
      etaDaysOverride: 3,
      codAvailable: true,
      active: true,
    },
    {
      id: "pin-hyd",
      pattern: "500*",
      city: "Hyderabad",
      state: "Telangana",
      zone: "South Express",
      extraFeePaise: 0,
      etaDaysOverride: 2,
      codAvailable: true,
      active: true,
    },
    {
      id: "pin-chn",
      pattern: "600*",
      city: "Chennai",
      state: "Tamil Nadu",
      zone: "South Express",
      extraFeePaise: 0,
      etaDaysOverride: 2,
      codAvailable: true,
      active: true,
    },
    {
      id: "pin-pun",
      pattern: "411*",
      city: "Pune",
      state: "Maharashtra",
      zone: "West Corridor",
      extraFeePaise: 0,
      etaDaysOverride: 3,
      codAvailable: true,
      active: true,
    },
    {
      id: "pin-kol",
      pattern: "700*",
      city: "Kolkata",
      state: "West Bengal",
      zone: "East Air",
      extraFeePaise: 0,
      etaDaysOverride: 4,
      codAvailable: true,
      active: true,
    },
    {
      id: "pin-ahm",
      pattern: "380*",
      city: "Ahmedabad",
      state: "Gujarat",
      zone: "West Corridor",
      extraFeePaise: 0,
      etaDaysOverride: 3,
      codAvailable: true,
      active: true,
    },
    {
      id: "pin-national",
      pattern: "*",
      city: "",
      state: "",
      zone: "Pan-India Courier",
      extraFeePaise: 3000,
      etaDaysOverride: 5,
      codAvailable: true,
      active: true,
    },
  ];

  for (const r of pincodeDefs) {
    db.insert(serviceablePincodes).values(r).onConflictDoNothing().run();
  }

  await invalidateCatalogCaches();

  return {
    categoriesAdded: categoryDefs.length,
    colorsAdded: colorDefs.length,
    productsAdded: productDefs.length,
    shippingMethodsAdded: shippingDefs.length,
    pincodeRulesAdded: pincodeDefs.length,
  };
}
