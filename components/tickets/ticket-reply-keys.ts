import type { KeyboardEvent } from "react";

/**
 * Enter sends the reply; Shift + Enter makes a new line. Nothing is sent while a word is
 * still being typed with an input method (Bengali and other keyboards), or while the
 * previous reply is still sending.
 */
export function sendOnEnter(busy: boolean) {
    return (event: KeyboardEvent<HTMLTextAreaElement>) => {
        if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;
        event.preventDefault();
        if (busy) return;
        event.currentTarget.form?.requestSubmit();
    };
}
