import { IncompleteLegend, incompleteLabels } from "@msqd/lydia/Elements/Charts/IncompleteData";
import { TransactionsChart, type TransactionsChartProps } from "@msqd/lydia/Elements/Charts/TransactionsChart";
import { useEffect, useRef, useState } from "react";

/**
 * One screen around the visible part, a percentage being one of the height. `scrollMargin` gives it to the window and
 * to each container that scrolls by itself; `rootMargin`, to the window only. Never both: the window would add them.
 */
const nearMargin = (Observer: typeof IntersectionObserver): IntersectionObserverInit =>
  "scrollMargin" in Observer.prototype ? { scrollMargin: "100% 0px" } : { rootMargin: "100% 0px" };

/**
 * A `TransactionsChart` that mounts when it comes near the visible part, or at once when `eager`, and stays. Until
 * then, its place has the chart's height, and the legend of its incomplete data.
 */
export const DeferredTransactionsChart = ({ eager, ...chart }: TransactionsChartProps & { eager: boolean }) => {
  const placeRef = useRef<HTMLDivElement>(null);
  // Not decided while rendering: the server, which has no `IntersectionObserver`, must render what hydration does.
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    if (mounted) return;
    const place = placeRef.current;
    // The observer of the window the place is in, which a portal can make another than this one's (`window.open`):
    // there, Firefox reports nothing to this window's observer, and WebKit stops reporting after the first delivery.
    const Observer = place?.ownerDocument.defaultView?.IntersectionObserver;
    if (eager || !place || !Observer) {
      setMounted(true);
      return;
    }
    const observer = new Observer((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) setMounted(true);
    }, nearMargin(Observer));
    observer.observe(place);
    return () => observer.disconnect();
  }, [eager, mounted]);

  if (eager || mounted) return <TransactionsChart {...chart} />;

  return (
    <div ref={placeRef} style={{ width: "100%" }}>
      {/* The height of the chart, which echarts-for-react sets to 300px. */}
      <div className="h-[300px]" />
      <IncompleteLegend labels={incompleteLabels(chart.data, chart.timeRange, chart.utcDays)} />
    </div>
  );
};
