import { useErrorToast, useSuccessToast } from "./ToastContext";

interface CopyMessage {
  title: string;
  description: string;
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

  return async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      const message = copied(text);
      success(message.title, message.description);
    } catch {
      const message = notCopied(text);
      error(message.title, message.description, { duration: 0 });
    }
  };
}
