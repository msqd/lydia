import { stubNavigator } from "@msqd/lydia/stubNavigator.test-utils";
import { act, fireEvent, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { customRender, screen } from "@/Components/Utilities/Testing";
import { ToastProvider } from "./ToastContext";
import { useCopyToClipboard } from "./useCopyToClipboard";

function Copier() {
  const copy = useCopyToClipboard({
    copied: (text) => ({ title: "Copied", message: `${text} copied` }),
    notCopied: (text) => ({ title: "Not copied", message: `Copy it by hand: ${text}` }),
  });
  return (
    <button type="button" onClick={() => copy("abc")}>
      copy
    </button>
  );
}

const withClipboard = (writeText: () => Promise<void>) => stubNavigator("clipboard", { writeText });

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

  it("closes the copied message by itself", async () => {
    vi.useFakeTimers();
    try {
      withClipboard(vi.fn().mockResolvedValue(undefined));
      customRender(
        <ToastProvider>
          <Copier />
        </ToastProvider>,
      );

      fireEvent.click(screen.getByText("copy"));
      await act(async () => {
        await vi.advanceTimersByTimeAsync(0);
      });
      expect(screen.getByText("abc copied")).toBeInTheDocument();
      await act(async () => {
        await vi.advanceTimersByTimeAsync(10_000);
      });
      // Let the closing toast finish its leave transition.
      await act(async () => {
        await vi.advanceTimersByTimeAsync(1_000);
      });

      expect(screen.queryByText("abc copied")).not.toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });

  describe("callback identity", () => {
    const wrapper = ({ children }: { children: ReactNode }) => <ToastProvider>{children}</ToastProvider>;
    const messages = () => ({
      copied: () => ({ title: "Copied", message: "done" }),
      notCopied: () => ({ title: "Not copied", message: "by hand" }),
    });

    it("returns the same callback across renders with the same messages", () => {
      const fixed = messages();
      const { result, rerender } = renderHook(() => useCopyToClipboard(fixed), { wrapper });
      const first = result.current;

      rerender();

      expect(result.current).toBe(first);
    });

    it("returns the same callback when the messages object is rebuilt around the same functions", () => {
      const { copied, notCopied } = messages();
      const { result, rerender } = renderHook(() => useCopyToClipboard({ copied, notCopied }), { wrapper });
      const first = result.current;

      rerender();

      expect(result.current).toBe(first);
    });

    it("returns a new callback when a message changes", () => {
      const { result, rerender } = renderHook((props: ReturnType<typeof messages>) => useCopyToClipboard(props), {
        wrapper,
        initialProps: messages(),
      });
      const first = result.current;

      rerender(messages());

      expect(result.current).not.toBe(first);
    });
  });
});
