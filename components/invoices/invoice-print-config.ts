import { z } from "zod";

export const INVOICE_PRINT_MODES = ["basic", "advanced"] as const;

export type InvoicePrintMode = (typeof INVOICE_PRINT_MODES)[number];

export const INVOICE_PRINT_FONT_WEIGHTS = [400, 500, 600, 700, 800, 900] as const;

export type InvoicePrintFontWeight = (typeof INVOICE_PRINT_FONT_WEIGHTS)[number];

export const INVOICE_PRINT_FONT_SIZE = { min: 12, max: 64, default: 28 } as const;

/** Horizontal padding only. Standard is the receipt's existing 16px inset. */
export const INVOICE_PRINT_CONTENT_SPACING = ["comfortable", "standard", "compact", "narrow", "full"] as const;

export type InvoicePrintContentSpacing = (typeof INVOICE_PRINT_CONTENT_SPACING)[number];

export const INVOICE_PRINT_CONTENT_PADDING_X: Record<InvoicePrintContentSpacing, number> = {
    comfortable: 24,
    standard: 16,
    compact: 8,
    narrow: 4,
    full: 0,
};

export const receiptContentPaddingX = (spacing: InvoicePrintContentSpacing): number =>
    INVOICE_PRINT_CONTENT_PADDING_X[spacing];

export const INVOICE_PRINT_FLAG_KEYS = [
    "show_company_name",
    "show_company_address",
    "show_company_phone",
    "show_client_id",
    "show_client_name",
    "show_client_pppoe_id",
    "show_client_phone",
    "show_date_time",
    "show_item_amount_header",
    "show_total_amount_in_words",
    "show_thank_you",
    "show_company_support_number",
    "include_invoice_due",
] as const;

export type InvoicePrintFlagKey = (typeof INVOICE_PRINT_FLAG_KEYS)[number];

export const INVOICE_PRINT_BASIC_FLAG_KEYS = [
    "show_thank_you",
    "show_total_amount_in_words",
    "show_company_support_number",
    "include_invoice_due",
] as const satisfies readonly InvoicePrintFlagKey[];

/*
 * Receipt design (the admin app's Receipt design screen). Every key is optional on the
 * server with a default that prints the receipt exactly as before, so an older payload
 * without them parses to these defaults.
 */
export const INVOICE_PRINT_LANGUAGES = ["auto", "bn", "en"] as const;
export type InvoicePrintLanguage = (typeof INVOICE_PRINT_LANGUAGES)[number];

export const INVOICE_PRINT_PAPER_WIDTHS = [58, 80] as const;
export type InvoicePrintPaperWidth = (typeof INVOICE_PRINT_PAPER_WIDTHS)[number];

export const INVOICE_PRINT_FONT_FAMILIES = [
    "hind_siliguri",
    "noto_sans_bengali",
    "noto_serif_bengali",
    "baloo_da_2",
] as const;
export type InvoicePrintFontFamily = (typeof INVOICE_PRINT_FONT_FAMILIES)[number];

export const INVOICE_PRINT_LINE_SPACINGS = ["tight", "normal", "loose"] as const;
export type InvoicePrintLineSpacing = (typeof INVOICE_PRINT_LINE_SPACINGS)[number];

export const INVOICE_PRINT_DIVIDERS = ["solid", "dashed", "none"] as const;
export type InvoicePrintDivider = (typeof INVOICE_PRINT_DIVIDERS)[number];

export const INVOICE_PRINT_HEADER_ALIGNS = ["center", "left"] as const;
export type InvoicePrintHeaderAlign = (typeof INVOICE_PRINT_HEADER_ALIGNS)[number];

export const INVOICE_PRINT_LOGO_SIZES = ["small", "medium", "large"] as const;
export type InvoicePrintLogoSize = (typeof INVOICE_PRINT_LOGO_SIZES)[number];

/** Company name, amounts and footer lines, as a percent of their usual size. */
export const INVOICE_PRINT_SIZE_PERCENT = { min: 50, max: 200, step: 5, default: 100 } as const;
export const INVOICE_PRINT_COPIES = { min: 1, max: 3, default: 1 } as const;
export const INVOICE_PRINT_FEED_LINES = { min: 3, max: 10, default: 6 } as const;
export const INVOICE_PRINT_NOTE_MAX = 120;
export const INVOICE_PRINT_DEFAULT_COLOR = "#000000";
const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;

/** Google Fonts name and the CSS variable app/layout.tsx loads it under. */
export const INVOICE_PRINT_FONTS: Record<InvoicePrintFontFamily, { name: string; variable: string }> = {
    hind_siliguri: { name: "Hind Siliguri", variable: "--font-hind" },
    noto_sans_bengali: { name: "Noto Sans Bengali", variable: "--font-noto-sans-bengali" },
    noto_serif_bengali: { name: "Noto Serif Bengali", variable: "--font-noto-serif-bengali" },
    baloo_da_2: { name: "Baloo Da 2", variable: "--font-baloo-da-2" },
};

export type InvoicePrintDesign = {
    language: InvoicePrintLanguage;
    paper_width: InvoicePrintPaperWidth;
    font_family: InvoicePrintFontFamily;
    size_company: number;
    size_totals: number;
    size_footer: number;
    line_spacing: InvoicePrintLineSpacing;
    divider: InvoicePrintDivider;
    header_align: InvoicePrintHeaderAlign;
    show_logo: boolean;
    logo_size: InvoicePrintLogoSize;
    accent_color: string;
    text_color: string;
    header_note: string;
    thank_you_text: string;
    footer_note: string;
    copies: number;
    feed_lines: number;
};

export type InvoicePrintSettings = Record<InvoicePrintFlagKey, boolean> & {
    mode: InvoicePrintMode;
    font_size: number;
    font_weight: InvoicePrintFontWeight;
    content_spacing: InvoicePrintContentSpacing;
} & InvoicePrintDesign;

export const DEFAULT_INVOICE_PRINT_DESIGN: InvoicePrintDesign = {
    language: "auto",
    paper_width: 58,
    font_family: "hind_siliguri",
    size_company: INVOICE_PRINT_SIZE_PERCENT.default,
    size_totals: INVOICE_PRINT_SIZE_PERCENT.default,
    size_footer: INVOICE_PRINT_SIZE_PERCENT.default,
    line_spacing: "normal",
    divider: "solid",
    header_align: "center",
    show_logo: false,
    logo_size: "medium",
    accent_color: INVOICE_PRINT_DEFAULT_COLOR,
    text_color: INVOICE_PRINT_DEFAULT_COLOR,
    header_note: "",
    thank_you_text: "",
    footer_note: "",
    copies: INVOICE_PRINT_COPIES.default,
    feed_lines: INVOICE_PRINT_FEED_LINES.default,
};

const flagSchema = z.boolean();

const percentSchema = z
    .number()
    .int()
    .min(INVOICE_PRINT_SIZE_PERCENT.min)
    .max(INVOICE_PRINT_SIZE_PERCENT.max)
    .default(INVOICE_PRINT_SIZE_PERCENT.default);

const colorSchema = z.string().regex(HEX_COLOR).default(INVOICE_PRINT_DEFAULT_COLOR);

const noteSchema = z
    .string()
    .max(INVOICE_PRINT_NOTE_MAX)
    .nullish()
    .transform((value) => value ?? "");

export const InvoicePrintSettingsSchema: z.ZodType<InvoicePrintSettings, z.ZodTypeDef, unknown> = z.object({
    mode: z.enum(INVOICE_PRINT_MODES),
    show_company_name: flagSchema,
    show_company_address: flagSchema,
    show_company_phone: flagSchema,
    show_client_id: flagSchema,
    show_client_name: flagSchema,
    show_client_pppoe_id: flagSchema,
    show_client_phone: flagSchema,
    show_date_time: flagSchema,
    show_item_amount_header: flagSchema,
    show_total_amount_in_words: flagSchema,
    show_thank_you: flagSchema,
    show_company_support_number: flagSchema,
    // Off unless the company turned it on; an older payload has no such key.
    include_invoice_due: flagSchema.default(false),
    font_size: z.number().int().min(INVOICE_PRINT_FONT_SIZE.min).max(INVOICE_PRINT_FONT_SIZE.max),
    font_weight: z.union([
        z.literal(400),
        z.literal(500),
        z.literal(600),
        z.literal(700),
        z.literal(800),
        z.literal(900),
    ]),
    content_spacing: z.enum(INVOICE_PRINT_CONTENT_SPACING),
    language: z.enum(INVOICE_PRINT_LANGUAGES).default(DEFAULT_INVOICE_PRINT_DESIGN.language),
    paper_width: z.union([z.literal(58), z.literal(80)]).default(DEFAULT_INVOICE_PRINT_DESIGN.paper_width),
    font_family: z.enum(INVOICE_PRINT_FONT_FAMILIES).default(DEFAULT_INVOICE_PRINT_DESIGN.font_family),
    size_company: percentSchema,
    size_totals: percentSchema,
    size_footer: percentSchema,
    line_spacing: z.enum(INVOICE_PRINT_LINE_SPACINGS).default(DEFAULT_INVOICE_PRINT_DESIGN.line_spacing),
    divider: z.enum(INVOICE_PRINT_DIVIDERS).default(DEFAULT_INVOICE_PRINT_DESIGN.divider),
    header_align: z.enum(INVOICE_PRINT_HEADER_ALIGNS).default(DEFAULT_INVOICE_PRINT_DESIGN.header_align),
    show_logo: flagSchema.default(DEFAULT_INVOICE_PRINT_DESIGN.show_logo),
    logo_size: z.enum(INVOICE_PRINT_LOGO_SIZES).default(DEFAULT_INVOICE_PRINT_DESIGN.logo_size),
    accent_color: colorSchema,
    text_color: colorSchema,
    header_note: noteSchema,
    thank_you_text: noteSchema,
    footer_note: noteSchema,
    copies: z
        .number()
        .int()
        .min(INVOICE_PRINT_COPIES.min)
        .max(INVOICE_PRINT_COPIES.max)
        .default(INVOICE_PRINT_COPIES.default),
    feed_lines: z
        .number()
        .int()
        .min(INVOICE_PRINT_FEED_LINES.min)
        .max(INVOICE_PRINT_FEED_LINES.max)
        .default(INVOICE_PRINT_FEED_LINES.default),
});

export const DEFAULT_INVOICE_PRINT_SETTINGS: InvoicePrintSettings = {
    mode: "basic",
    show_company_name: true,
    show_company_address: true,
    show_company_phone: true,
    show_client_id: true,
    show_client_name: true,
    show_client_pppoe_id: true,
    show_client_phone: true,
    show_date_time: true,
    show_item_amount_header: true,
    show_total_amount_in_words: true,
    show_thank_you: true,
    show_company_support_number: true,
    include_invoice_due: false,
    font_size: INVOICE_PRINT_FONT_SIZE.default,
    font_weight: 700,
    content_spacing: "standard",
    ...DEFAULT_INVOICE_PRINT_DESIGN,
};

export const INVOICE_PRINT_LINE_SCALE: Record<InvoicePrintLineSpacing, number> = {
    tight: 0.9,
    normal: 1,
    loose: 1.2,
};

/** Line spacing as a share of the normal one. */
export const receiptLineScale = (lineSpacing: InvoicePrintLineSpacing = "normal"): number =>
    INVOICE_PRINT_LINE_SCALE[lineSpacing] ?? 1;

export const receiptLineHeight = (fontSize: number, lineSpacing: InvoicePrintLineSpacing = "normal"): number =>
    Math.round(fontSize * (36 / 28) * receiptLineScale(lineSpacing));

/** Dots across the print head: 384 on 58mm paper, 576 on 80mm. One CSS pixel per dot. */
export const receiptPaperWidthPx = (paperWidth: InvoicePrintPaperWidth = 58): number =>
    paperWidth === 80 ? 576 : 384;

export const INVOICE_PRINT_LOGO_PX: Record<InvoicePrintLogoSize, number> = {
    small: 48,
    medium: 72,
    large: 104,
};

/** Logo height in dots. */
export const receiptLogoPx = (logoSize: InvoicePrintLogoSize = "medium"): number =>
    INVOICE_PRINT_LOGO_PX[logoSize] ?? INVOICE_PRINT_LOGO_PX.medium;

/** Blank paper fed after the receipt, so its last line clears the tear bar. */
export const RECEIPT_FEED_LINE_PX = 30;
export const receiptFeedPx = (feedLines: number): number => Math.max(0, Math.round(feedLines)) * RECEIPT_FEED_LINE_PX;

/** The CSS font stack of a receipt typeface. */
export const receiptFontStack = (fontFamily: InvoicePrintFontFamily = "hind_siliguri"): string => {
    const font = INVOICE_PRINT_FONTS[fontFamily] ?? INVOICE_PRINT_FONTS.hind_siliguri;
    return `var(${font.variable}), ui-sans-serif, sans-serif`;
};

/** The colour as the receipt draws it, or null when it is the default black. */
export const receiptColor = (value: string): string | null =>
    HEX_COLOR.test(value) && value.toLowerCase() !== INVOICE_PRINT_DEFAULT_COLOR ? value : null;
