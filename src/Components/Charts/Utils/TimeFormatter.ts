import { formatDateTime } from "@msqd/lydia/Models/Formatting";

/**
 * Utility class for formatting time labels based on time range
 */
export class TimeFormatter {
  /**
   * Format tick labels based on time range. With `utcDays`, the labels of day and month buckets (`7d`, `1m`, `1y`)
   * are in UTC rather than in the viewer's time zone.
   */
  static formatTick(tick: string, timeRange?: string, locale?: string, utcDays?: boolean): string {
    const date = new Date(tick);
    const format = (options: Intl.DateTimeFormatOptions) => formatDateTime(date, locale, options);
    const formatDay = (options: Intl.DateTimeFormatOptions) =>
      format(utcDays === true ? { ...options, timeZone: "UTC" } : options);

    switch (timeRange) {
      case "1h":
        // If time range is 1 hour, return time in minutes
        return format({ hour: "2-digit", minute: "2-digit" });
      case "24h":
        // If time range is 24 hours, return time in hours
        return format({ hour: "2-digit", minute: "2-digit" });
      case "7d":
        // If time range is 7 days, return short weekday, month, and day
        return formatDay({ weekday: "short", month: "short", day: "numeric" });
      case "1m":
        // If time range is 1 month, return short month and day
        return formatDay({ month: "short", day: "numeric" });
      case "1y":
        // If time range is 1 year, return month and full year
        return formatDay({ month: "short", year: "numeric" });
      default:
        // By default return full date
        return format({});
    }
  }
}
