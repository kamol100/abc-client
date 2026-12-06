import { act, render, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useFullscreen } from "@/hooks/use-fullscreen";

function setFullscreenElement(element: Element | null) {
  Object.defineProperty(document, "fullscreenElement", { configurable: true, value: element });
}

function Probe({ onState }: { onState: (state: ReturnType<typeof useFullscreen<HTMLDivElement>>) => void }) {
  const state = useFullscreen<HTMLDivElement>();
  onState(state);
  return <div ref={state.ref} data-testid="target" />;
}

afterEach(() => {
  setFullscreenElement(null);
  Object.defineProperty(document, "fullscreenEnabled", { configurable: true, value: false });
  vi.restoreAllMocks();
});

describe("useFullscreen", () => {
  // ব্রাউজারের ফুল স্ক্রিন সুবিধা থাকলে ম্যাপ সেটাতেই খোলে, আর ব্রাউজার ফুল স্ক্রিন ছাড়লে (Escape) অবস্থাও বন্ধ হয়।
  it("Enter full screen with browser support: uses the browser's full screen and turns off when the browser leaves it", async () => {
    Object.defineProperty(document, "fullscreenEnabled", { configurable: true, value: true });
    const request = vi.fn(() => Promise.resolve());
    Object.defineProperty(HTMLElement.prototype, "requestFullscreen", { configurable: true, value: request });
    let state!: ReturnType<typeof useFullscreen<HTMLDivElement>>;
    const { getByTestId } = render(<Probe onState={(next) => (state = next)} />);

    await act(async () => state.enter());
    expect(request).toHaveBeenCalledTimes(1);
    expect(state.overlay).toBe(false);

    act(() => {
      setFullscreenElement(getByTestId("target"));
      document.dispatchEvent(new Event("fullscreenchange"));
    });
    expect(state.active).toBe(true);

    act(() => {
      setFullscreenElement(null);
      document.dispatchEvent(new Event("fullscreenchange"));
    });
    expect(state.active).toBe(false);
  });

  // ব্রাউজারে ফুল স্ক্রিন সুবিধা না থাকলে ম্যাপ পুরো জানালা ঢেকে দেয়, আর Escape চাপলে বা ক্রস বাটনে বন্ধ হয়।
  it("Enter full screen without browser support: covers the window and leaves on Escape or the close button", () => {
    let state!: ReturnType<typeof useFullscreen<HTMLDivElement>>;
    render(<Probe onState={(next) => (state = next)} />);

    act(() => state.enter());
    expect(state.active).toBe(true);
    expect(state.overlay).toBe(true);

    act(() => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    });
    expect(state.active).toBe(false);

    act(() => state.toggle());
    expect(state.overlay).toBe(true);
    act(() => state.exit());
    expect(state.active).toBe(false);
  });

  // কোনো এলিমেন্টে ref না লাগালে ফুল স্ক্রিনে ঢোকার চেষ্টা কিছুই করে না।
  it("Enter full screen with no element: stays as it is", () => {
    const { result } = renderHook(() => useFullscreen<HTMLDivElement>());

    act(() => result.current.enter());

    expect(result.current.active).toBe(false);
  });
});
