import { act, fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { customRender, screen } from "@/Components/Utilities/Testing";
import { ToastProvider } from "./ToastContext";
import { useCopyToClipboard } from "./useCopyToClipboard";

function Copier() {
  const copy = useCopyToClipboard({
    copied: (text) => ({ title: "Copied", description: `${text} copied` }),
    notCopied: (text) => ({ title: "Not copied", description: `Copy it by hand: ${text}` }),
  });
  return (
    <button type="button" onClick={() => copy("abc")}>
      copy
    </button>
  );
}

const withClipboard = (writeText: () => Promise<void>) =>
  Object.defineProperty(global.navigator, "clipboard", { value: { writeText }, writable: true });

describe("useCopyToClipboard", () => {
  it("writes the text and shows the copied message", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    withClipboard(writeText);
    customRender(
      <ToastProvider>
        <Copier />
      </ToastProvider>,
    );

    fireEvent.click(screen.getByText("copy"));

    expect(await screen.findByText("abc copied")).toBeInTheDocument();
    expect(writeText).toHaveBeenCalledWith("abc");
  });

  it("keeps the not-copied message on screen when the write is rejected", async () => {
    vi.useFakeTimers();
    try {
      withClipboard(vi.fn().mockRejectedValue(new Error("denied")));
      customRender(
        <ToastProvider>
          <Copier />
        </ToastProvider>,
      );

      fireEvent.click(screen.getByText("copy"));
      await act(async () => {
        await vi.advanceTimersByTimeAsync(0);
      });
      expect(screen.getByText("Copy it by hand: abc")).toBeInTheDocument();
      await act(async () => {
        await vi.advanceTimersByTimeAsync(10_000);
      });

      // Let a closing toast finish its leave transition.
      await act(async () => {
        await vi.advanceTimersByTimeAsync(1_000);
      });
      expect(screen.getByText("Copy it by hand: abc")).toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });
});
