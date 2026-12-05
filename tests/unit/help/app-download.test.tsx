import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AppDownload, apkSize } from "@/components/help/app-download";

const appUpdate = vi.hoisted(() => ({
    data: undefined as { data: unknown } | undefined,
    isLoading: true,
    options: undefined as { url?: string; params?: Record<string, unknown> } | undefined,
}));

vi.mock("react-i18next", () => ({
    useTranslation: () => ({
        t: (key: string, values?: Record<string, unknown>) => (values ? `${key} ${JSON.stringify(values)}` : key),
        i18n: { language: "en" },
    }),
}));

vi.mock("@/hooks/use-api-query", () => ({
    default: (options: { url?: string; params?: Record<string, unknown> }) => {
        appUpdate.options = options;
        return appUpdate;
    },
}));

describe("Help page app download", () => {
    beforeEach(() => {
        appUpdate.data = undefined;
        appUpdate.isLoading = true;
        appUpdate.options = undefined;
    });

    // সহায়তা পাতায় অ্যাপ ডাউনলোডের লিংক যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «links to the newest published staff app build»।
    it("Help page app download: links to the newest published staff app build", () => {
        appUpdate.isLoading = false;
        appUpdate.data = { data: { latest: { build: 7, version: "1.0.0", url: "https://api.example.com/storage/app-releases/admin/isptik-admin-1.0.0-build7.apk", size: 26214400 } } };
        render(<AppDownload />);

        expect(appUpdate.options?.url).toBe("app-update");
        expect(appUpdate.options?.params).toEqual({ app: "admin", build: 0 });
        const link = screen.getByRole("link", { name: /help.app_download.action/ });
        expect(link).toHaveAttribute("href", "https://api.example.com/storage/app-releases/admin/isptik-admin-1.0.0-build7.apk");
        expect(link).toHaveAttribute("download");
        expect(screen.getByText(/help.app_download.version/)).toHaveTextContent('{"version":"1.0.0","build":7} · 25.0 MB');
    });

    // সহায়তা পাতায় অ্যাপ ডাউনলোডের লিংক যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «says the app is not published yet and offers no link»।
    it("Help page app download: says the app is not published yet and offers no link", () => {
        appUpdate.isLoading = false;
        appUpdate.data = { data: { latest: null } };
        render(<AppDownload />);

        expect(screen.getByText("help.app_download.not_published")).toBeInTheDocument();
        expect(screen.queryByRole("link")).not.toBeInTheDocument();
    });

    // সহায়তা পাতায় অ্যাপ ডাউনলোডের লিংক যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «keeps the row in place while the build loads»।
    it("Help page app download: keeps the row in place while the build loads", () => {
        render(<AppDownload />);

        const row = screen.getByTestId("help-app-download");
        expect(row).toHaveClass("min-h-16");
        expect(row.querySelectorAll(".animate-pulse")).toHaveLength(1);
        expect(screen.queryByRole("link")).not.toBeInTheDocument();
    });

    // সহায়তা পাতায় অ্যাপ ডাউনলোডের লিংক যাচাই করি। এই কেসের নির্দিষ্ট শর্ত ও প্রত্যাশা: «shows the file size in megabytes only when it is known»।
    it("Help page app download: shows the file size in megabytes only when it is known", () => {
        expect(apkSize(1572864)).toBe("1.5 MB");
        expect(apkSize(0)).toBeNull();
        expect(apkSize(null)).toBeNull();
    });
});
