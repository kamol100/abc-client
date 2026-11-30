import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import usePageSettled from "@/hooks/use-page-settled";

const query = vi.hoisted(() => ({ fetching: 0 }));

vi.mock("@tanstack/react-query", () => ({ useIsFetching: () => query.fetching }));

describe("usePageSettled", () => {
    beforeEach(() => {
        vi.useFakeTimers();
        query.fetching = 0;
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    // পেজের রিকোয়েস্ট চলাকালীন false থাকে, সব শেষ হওয়ার একটু পরে true হয়—এটা দেখি।
    it("Page settled: stay false while requests run and turn true shortly after they finish", () => {
        query.fetching = 2;
        const { result, rerender } = renderHook(() => usePageSettled());

        act(() => void vi.advanceTimersByTime(3000));
        expect(result.current).toBe(false);

        query.fetching = 0;
        rerender();
        act(() => void vi.advanceTimersByTime(399));
        expect(result.current).toBe(false);
        act(() => void vi.advanceTimersByTime(1));
        expect(result.current).toBe(true);
    });

    // অপেক্ষার মধ্যে নতুন রিকোয়েস্ট শুরু হলে আবার অপেক্ষা করে কি না দেখি।
    it("Page settled: wait again when another request starts during the quiet time", () => {
        const { result, rerender } = renderHook(() => usePageSettled());

        act(() => void vi.advanceTimersByTime(300));
        query.fetching = 1;
        rerender();
        act(() => void vi.advanceTimersByTime(1000));
        expect(result.current).toBe(false);

        query.fetching = 0;
        rerender();
        act(() => void vi.advanceTimersByTime(400));
        expect(result.current).toBe(true);
    });

    // একবার true হলে পরে রিকোয়েস্ট চললেও true-ই থাকে—এটা দেখি।
    it("Page settled: stay true once settled, even when later requests run", () => {
        const { result, rerender } = renderHook(() => usePageSettled());
        act(() => void vi.advanceTimersByTime(400));
        expect(result.current).toBe(true);

        query.fetching = 3;
        rerender();
        expect(result.current).toBe(true);
    });

    // রিকোয়েস্ট কখনো না থামলেও ১০ সেকেন্ড পরে true হয়—এটা দেখি।
    it("Page settled: turn true after 10 seconds even when requests never stop", () => {
        query.fetching = 1;
        const { result } = renderHook(() => usePageSettled());

        act(() => void vi.advanceTimersByTime(9999));
        expect(result.current).toBe(false);
        act(() => void vi.advanceTimersByTime(1));
        expect(result.current).toBe(true);
    });
});
