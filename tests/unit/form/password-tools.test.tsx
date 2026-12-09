import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import { FormProvider, useForm } from "react-hook-form";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { PasswordField } from "@/components/form/password-field";
import { passwordError, passwordStrength } from "@/lib/auth/password-policy";

const { copyMock, toastMock } = vi.hoisted(() => ({ copyMock: vi.fn(), toastMock: vi.fn() }));

vi.mock("react-i18next", () => ({
    useTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock("@/lib/helper/helper", () => ({ copyTextToClipboard: (value: string) => copyMock(value) }));
vi.mock("@/hooks/use-toast", () => ({ toast: (value: unknown) => toastMock(value) }));

function Harness({ children }: { children: ReactNode }) {
    const form = useForm({ defaultValues: { password: "" } });
    return <FormProvider {...form}>{children}</FormProvider>;
}

describe("PasswordField tools", () => {
    beforeEach(() => {
        copyMock.mockReset().mockResolvedValue(true);
        toastMock.mockReset();
    });

    // "শক্তিশালী পাসওয়ার্ড" চাপলে নিয়ম মানা খুব শক্তিশালী পাসওয়ার্ড ঘরে বসে ও দেখা যায়; "কপি" চাপলে ঠিক সেই পাসওয়ার্ড কপি হয় ও বার্তা দেখায়।
    it("Password tools: Strong password fills a very strong password and shows it, and Copy copies that exact value", async () => {
        const user = userEvent.setup();
        render(
            <Harness>
                <PasswordField name="password" placeholder="field.placeholder" purpose="new" tools />
            </Harness>
        );

        const input = screen.getByPlaceholderText("field.placeholder");
        const copyButton = screen.getByRole("button", { name: "password_policy.tools.copy" });
        expect(copyButton).toBeDisabled();

        await user.click(screen.getByRole("button", { name: "password_policy.tools.generate_strong" }));

        const generated = (input as HTMLInputElement).value;
        expect(generated).toHaveLength(16);
        expect(passwordError(generated)).toBeNull();
        expect(passwordStrength(generated)).toBe(4);
        expect(input).toHaveAttribute("type", "text");

        await user.click(copyButton);
        await waitFor(() => expect(copyMock).toHaveBeenCalledWith(generated));
        expect(toastMock).toHaveBeenCalledWith(expect.objectContaining({ title: "password_policy.tools.copied" }));
    });

    // "সহজ পাসওয়ার্ড" চাপলে বড় হাতের, ছোট হাতের অক্ষর ও সংখ্যার সহজ পাসওয়ার্ড বসে, যা নিয়ম মানে; কপি করলে সেটাই কপি হয়।
    it("Password tools: Simple password fills an easy password with a capital, small letters and numbers that meets the rule", async () => {
        const user = userEvent.setup();
        render(
            <Harness>
                <PasswordField name="password" placeholder="field.placeholder" purpose="new" tools />
            </Harness>
        );

        await user.click(screen.getByRole("button", { name: "password_policy.tools.generate_simple" }));

        const input = screen.getByPlaceholderText("field.placeholder") as HTMLInputElement;
        expect(input.value).toMatch(/^[A-Z][a-z]{5}\d{4}$/);
        expect(passwordError(input.value)).toBeNull();
        expect(input).toHaveAttribute("type", "text");

        await user.click(screen.getByRole("button", { name: "password_policy.tools.copy" }));
        await waitFor(() => expect(copyMock).toHaveBeenCalledWith(input.value));
    });

    // টুল না চাইলে (যেমন লগইন বা নিজের পাসওয়ার্ড পরিবর্তন) তৈরি ও কপি বোতাম দেখা যায় না।
    it("Password tools: no generator or Copy button without the tools option", () => {
        render(
            <Harness>
                <PasswordField name="password" placeholder="field.placeholder" purpose="new" />
            </Harness>
        );

        expect(screen.queryByRole("button", { name: "password_policy.tools.generate_strong" })).not.toBeInTheDocument();
        expect(screen.queryByRole("button", { name: "password_policy.tools.generate_simple" })).not.toBeInTheDocument();
        expect(screen.queryByRole("button", { name: "password_policy.tools.copy" })).not.toBeInTheDocument();
    });
});
