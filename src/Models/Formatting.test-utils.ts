import type * as Formatting from "./Formatting";

type FormattingModule = typeof Formatting;

/**
 * For a test that snapshots formatted text: the module's functions with the locale fixed, so the snapshot does not
 * depend on the machine's locale. Use it as the factory of `vi.mock("@msqd/lydia/Models/Formatting")`.
 */
export function pinFormattingLocale(actual: FormattingModule, locale: string): FormattingModule {
  return {
    ...actual,
    formatDateTime: (value, _locale, options) => actual.formatDateTime(value, locale, options),
    formatCount: (count) => actual.formatCount(count, locale),
    formatPercent: (ratio) => actual.formatPercent(ratio, locale),
    formatDuration: (milliseconds) => actual.formatDuration(milliseconds, locale),
    formatFileSize: (bytes) => actual.formatFileSize(bytes, locale),
  };
}
