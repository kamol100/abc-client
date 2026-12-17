import { afterEach, describe, expect, it, vi } from "vitest";
import { copyWithCommand } from "@/lib/helper/helper";

type ExecCommand = (command: string) => boolean;

function stubExecCommand(impl: ExecCommand) {
    const spy = vi.fn(impl);
    Object.defineProperty(document, "execCommand", { value: spy, configurable: true, writable: true });
    return spy;
}

describe("copyWithCommand", () => {
    afterEach(() => {
        document.body.innerHTML = "";
    });

    // খোলা ডায়ালগের ভেতরের বোতাম থেকে কপি করলে লুকানো ঘরটি ডায়ালগের ভেতরেই বসে ও সেখান থেকে পুরো লিংক কপি হয় কি না যাচাই করি।
    it("Copy inside an open dialog: the hidden field sits in the dialog and the whole text is copied", () => {
        const dialog = document.createElement("div");
        dialog.setAttribute("role", "dialog");
        const button = document.createElement("button");
        dialog.appendChild(button);
        document.body.appendChild(dialog);
        button.focus();

        let copied: { inDialog: boolean; text: string } | null = null;
        stubExecCommand(() => {
            const field = document.activeElement as HTMLTextAreaElement;
            copied = {
                inDialog: dialog.contains(field),
                text: field.value.slice(field.selectionStart, field.selectionEnd),
            };
            return true;
        });

        expect(copyWithCommand("https://cp.isp.test/pay/rAOHYH")).toBe(true);
        expect(copied).toEqual({ inDialog: true, text: "https://cp.isp.test/pay/rAOHYH" });
        expect(document.activeElement).toBe(button);
        expect(dialog.querySelector("textarea")).toBeNull();
    });

    // ফোকাস লুকানো ঘরে না থাকলে (কেউ টেনে নিলে) কপি হয়েছে বলে মিথ্যা দাবি করে না কি না যাচাই করি।
    it("Copy when focus is pulled away: reports that nothing was copied", () => {
        const exec = stubExecCommand(() => true);
        const thief = document.createElement("button");
        document.body.appendChild(thief);
        document.addEventListener("focusin", function steal(event) {
            if (event.target instanceof HTMLTextAreaElement) thief.focus();
            document.removeEventListener("focusin", steal);
        });

        expect(copyWithCommand("text")).toBe(false);
        expect(exec).not.toHaveBeenCalled();
    });
});
