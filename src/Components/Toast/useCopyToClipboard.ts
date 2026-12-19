import { useCallback } from "react";
import { useErrorToast, useSuccessToast } from "./ToastContext";

interface CopyMessage {
  title: string;
  message: string;
}

interface CopyMessages {
  /** Shown for a few seconds once the text is on the clipboard. */
  copied: (text: string) => CopyMessage;
  /** Stays on screen until dismissed: the reader has to copy the text by hand. */
  notCopied: (text: string) => CopyMessage;
}

/**
 * Copies a text to the clipboard and tells the reader how it went. A rejected write keeps its
 * toast on screen, since it is the only place the text is left to copy by hand.
 */
export function useCopyToClipboard({ copied, notCopied }: CopyMessages) {
  const success = useSuccessToast();
  const error = useErrorToast();

  return useCallback(
    async (text: string) => {
      try {
        await navigator.clipboard.writeText(text);
        const { title, message } = copied(text);
        success(title, message);
      } catch {
        const { title, message } = notCopied(text);
        error(title, message, { duration: 0 });
      }
    },
    [copied, notCopied, success, error],
  );
}
