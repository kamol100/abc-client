import { describe, expect, it, vi } from "vitest";
import {
    createThermalPdf,
    paginateReceiptRows,
    receiptCopies,
    thermalPageHeightDots,
    thermalPrintWidthMm,
    writeThermalPdf,
    type ThermalPage,
} from "@/components/invoices/invoice-print-dialog";
import { receiptFeedPx } from "@/components/invoices/invoice-print-config";

vi.mock("@/app/actions", () => ({ useFetch: vi.fn() }));

const PAGE_WIDTH_DOTS = 384;
const MIN_PAGE_DOTS = 480;

describe("thermalPageHeightDots", () => {
    // ইনভয়েস ও পেমেন্ট যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «pads a %s-dot receipt to a portrait page»।
    it.each([1, 200, 377, 383, 384, 479.2])("Invoice print dialog: pads a %s-dot receipt to a portrait page", (contentHeight) => {
        const pageHeight = thermalPageHeightDots(contentHeight);

        expect(pageHeight).toBe(MIN_PAGE_DOTS);
        expect(pageHeight).toBeGreaterThan(PAGE_WIDTH_DOTS);
    });

    // ইনভয়েস ও পেমেন্ট যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «keeps tall receipts at their own height»।
    it("Invoice print dialog: keeps tall receipts at their own height", () => {
        expect(thermalPageHeightDots(505)).toBe(505);
        expect(thermalPageHeightDots(2240)).toBe(2240);
    });
});

describe("paginateReceiptRows", () => {
    // ইনভয়েস ও পেমেন্ট যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «keeps a short receipt on one page»।
    it("Invoice print dialog: keeps a short receipt on one page", () => {
        expect(paginateReceiptRows([8, 8], 30, 20)).toEqual([[0, 1]]);
    });

    // ইনভয়েস ও পেমেন্ট যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «moves a row that does not fit onto the next page»।
    it("Invoice print dialog: moves a row that does not fit onto the next page", () => {
        expect(paginateReceiptRows([10, 10, 10, 10], 30, 20)).toEqual([[0, 1, 2], [3]]);
    });

    // ইনভয়েস ও পেমেন্ট যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «gives the summary its own page when the last rows leave no room»।
    it("Invoice print dialog: gives the summary its own page when the last rows leave no room", () => {
        expect(paginateReceiptRows([25], 30, 10)).toEqual([[0], []]);
    });

    // ইনভয়েস ও পেমেন্ট যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «still prints the header and summary when there are no rows»।
    it("Invoice print dialog: still prints the header and summary when there are no rows", () => {
        expect(paginateReceiptRows([], 30, 10)).toEqual([[]]);
    });

    // ইনভয়েস ও পেমেন্ট যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «rejects a summary taller than the printable page»।
    it("Invoice print dialog: rejects a summary taller than the printable page", () => {
        expect(() => paginateReceiptRows([10], 30, 0)).toThrow(/summary is taller/);
    });
});

describe("createThermalPdf", () => {
    // ইনভয়েস ও পেমেন্ট যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «asks the viewer to print at actual size so the driver paper does not rescale the 48mm strip»।
    it("Invoice print dialog: asks the viewer to print at actual size so the driver paper does not rescale the 48mm strip", () => {
        const pdf = createThermalPdf([48, 70], "INV-12");

        expect(pdf.output()).toMatch(/\/PrintScaling\s*\/None/);
        expect(pdf.internal.pageSize.getWidth()).toBeCloseTo(48, 3);
        expect(pdf.internal.pageSize.getHeight()).toBeCloseTo(70, 3);
    });
});

/** A 1×1 white PNG: the page image does not matter, only the pages around it. */
const PIXEL = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/5+hHgAHggJ/PchI7wAAAABJRU5ErkJggg==";

describe("receipt feed and copies", () => {
    // ইনভয়েস ও পেমেন্ট যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «adds the blank feed after the receipt before the portrait minimum»।
    it("Invoice print dialog: adds the blank feed after the receipt before the portrait minimum", () => {
        expect(receiptFeedPx(6)).toBe(180);
        expect(thermalPageHeightDots(600, receiptFeedPx(6))).toBe(780);
        expect(thermalPageHeightDots(600, receiptFeedPx(10))).toBe(900);
        expect(thermalPageHeightDots(200, receiptFeedPx(3))).toBe(MIN_PAGE_DOTS);
        expect(thermalPageHeightDots(600)).toBe(600);
    });

    // ইনভয়েস ও পেমেন্ট যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «prints 58mm paper 48mm wide and 80mm paper 72mm wide»।
    it("Invoice print dialog: prints 58mm paper 48mm wide and 80mm paper 72mm wide", () => {
        expect(thermalPrintWidthMm(384)).toBeCloseTo(48, 5);
        expect(thermalPrintWidthMm(576)).toBeCloseTo(72, 5);
    });

    // ইনভয়েস ও পেমেন্ট যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «repeats the receipt's pages once per copy in the printed PDF»।
    it("Invoice print dialog: repeats the receipt's pages once per copy in the printed PDF", () => {
        const pages: ThermalPage[] = [
            { image: PIXEL, widthDots: 384, heightDots: 2240 },
            { image: PIXEL, widthDots: 384, heightDots: 780 },
        ];

        const once = writeThermalPdf(pages, "INV-12", 1);
        expect(once?.getNumberOfPages()).toBe(2);

        const thrice = writeThermalPdf(pages, "INV-12", 3);
        expect(thrice?.getNumberOfPages()).toBe(6);
        const heights = Array.from({ length: 6 }, (_, index) => {
            thrice?.setPage(index + 1);
            return Math.round(thrice?.internal.pageSize.getHeight() ?? 0);
        });
        // 2240 and 780 dots at 8 dots a millimetre, three times over.
        expect(heights).toEqual([280, 98, 280, 98, 280, 98]);
        expect(thrice?.output()).toMatch(/\/PrintScaling\s*\/None/);
    });

    // ইনভয়েস ও পেমেন্ট যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «sizes an 80mm receipt's pages 72mm wide»।
    it("Invoice print dialog: sizes an 80mm receipt's pages 72mm wide", () => {
        const pdf = writeThermalPdf([{ image: PIXEL, widthDots: 576, heightDots: 1152 }], "INV-12", 2);

        expect(pdf?.getNumberOfPages()).toBe(2);
        expect(pdf?.internal.pageSize.getWidth()).toBeCloseTo(72, 3);
        expect(pdf?.internal.pageSize.getHeight()).toBeCloseTo(144, 3);
    });

    // ইনভয়েস ও পেমেন্ট যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «keeps copies between one and three»।
    it("Invoice print dialog: keeps copies between one and three", () => {
        expect(receiptCopies(undefined)).toBe(1);
        expect(receiptCopies(0)).toBe(1);
        expect(receiptCopies(2)).toBe(2);
        expect(receiptCopies(9)).toBe(3);
        expect(writeThermalPdf([], "INV-12", 2)).toBeNull();
    });
});
