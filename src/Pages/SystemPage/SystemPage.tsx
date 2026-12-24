import { getTabPanelProps, Tabs } from "@msqd/lydia/Components/Tabs";
import { H2, HeadingLevel, P, Section } from "@msqd/lydia/Components/Typography";
import {
  NetworkMap,
  type NetworkMapProps,
  type NetworkTopology,
  SystemDependencies,
  type SystemDependency,
  SystemSettings,
  SystemStorage,
  type SystemStorageProps,
} from "@msqd/lydia/Elements/System";
import { type ComponentProps, type KeyboardEvent, type MouseEvent, type ReactNode, useId, useState } from "react";

export type SystemTab = "topology" | "settings" | "storage" | "dependencies";

export interface SystemPageProps extends ComponentProps<"div"> {
  /** Network topology to render in the architecture map. */
  topology: NetworkTopology;
  /** Called when a circuit breaker state is picked on the map, read-only without it: see `NetworkMap`. */
  onCircuitBreakerChange?: NetworkMapProps["onCircuitBreakerChange"];
  /** Settings tree. The settings tab is not rendered without it. */
  settings?: Record<string, unknown>;
  /** Storage backend, its counts and when they were taken. The storage tab is not rendered without it. */
  storage?: Pick<SystemStorageProps, "backend" | "url" | "counts" | "sampledAt">;
  /** Installed packages. The dependencies tab is not rendered without it. */
  dependencies?: SystemDependency[];
  /** Selected tab; the page selects by itself when omitted. A tab that is not rendered selects the first one. */
  selectedTab?: SystemTab;
  onSelectTab?: (tab: SystemTab) => void;
  className?: string;
}

interface TabView {
  value: SystemTab;
  name: string;
  content: ReactNode;
}

/**
 * The system page: the topology map, and the settings, storage and dependencies views as tabs.
 *
 * Values appear in the page as given or formatted, so mask secrets (passwords, tokens) before you pass them: see
 * https://github.com/msqd/lydia/blob/main/docs/integration.md#redaction
 *
 * A connection whose node is missing is skipped, with `Missing node for connection: <from> -> <to>` in the console.
 */
export function SystemPage({
  topology,
  settings,
  storage,
  dependencies,
  selectedTab,
  onSelectTab,
  onCircuitBreakerChange,
  className = "",
  ...props
}: SystemPageProps) {
  const idPrefix = useId();
  const [internalTab, setInternalTab] = useState<SystemTab>("topology");

  const views: [TabView, ...TabView[]] = [
    {
      value: "topology",
      name: "Topology",
      content: (
        <>
          <P className="text-gray-600 mb-6">
            Network topology showing traffic flow from ingresses through proxies to endpoints.
          </P>
          <HeadingLevel level={2}>
            <NetworkMap topology={topology} onCircuitBreakerChange={onCircuitBreakerChange} />
          </HeadingLevel>
        </>
      ),
    },
  ];
  if (settings) views.push({ value: "settings", name: "Settings", content: <SystemSettings data={settings} /> });
  if (storage) views.push({ value: "storage", name: "Storage", content: <SystemStorage {...storage} /> });
  if (dependencies) {
    views.push({
      value: "dependencies",
      name: "Dependencies",
      content: <SystemDependencies dependencies={dependencies} />,
    });
  }

  const requested = selectedTab ?? internalTab;
  const selectedView = views.find((view) => view.value === requested) ?? views[0];
  const selectedIndex = views.indexOf(selectedView);

  const select = (index: number) => {
    const view = views[index];
    if (!view) return;
    setInternalTab(view.value);
    onSelectTab?.(view.value);
  };

  // Headless UI reports no change when the tab shown as fallback is activated: report it here,
  // so that the requested tab, hidden for now, does not come back against the user's choice.
  const isFallback = requested !== selectedView.value;
  const reportFallback = (event: MouseEvent | KeyboardEvent) => {
    if (isFallback && (event.target as Element).closest('[role="tab"][aria-selected="true"]')) select(selectedIndex);
  };
  const tabbed = views.length > 1;

  return (
    <div className={`space-y-6 ${className}`} {...props}>
      <Section>
        {tabbed ? (
          <div className="mb-6 flex flex-col gap-4 border-b border-gray-200 sm:flex-row sm:items-end sm:justify-between">
            <H2 className="sm:pb-4">System Architecture</H2>
            <Tabs
              tabs={views.map(({ value, name }) => ({ id: value, name }))}
              idPrefix={idPrefix}
              aria-label="System views"
              selectLabel="System views"
              selectedIndex={selectedIndex}
              onChange={select}
              onClick={reportFallback}
              onKeyDownCapture={(event: KeyboardEvent) =>
                (event.key === "Enter" || event.key === " ") && reportFallback(event)
              }
              className="mx-0 w-full max-w-none sm:w-auto"
              tabListClassName="w-auto justify-end border-b-0 space-x-2"
            />
          </div>
        ) : (
          <H2>System Architecture</H2>
        )}
        {tabbed
          ? views.map((view) => (
              <div key={view.value} {...getTabPanelProps(idPrefix, view.value)} hidden={view !== selectedView}>
                {view.content}
              </div>
            ))
          : selectedView.content}
      </Section>
    </div>
  );
}
