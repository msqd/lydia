import { sampleTopology } from "@msqd/lydia/Elements/System/NetworkMap.samples";
import { sampleDependencies, sampleSettings, sampleStorage } from "@msqd/lydia/Elements/System/System.samples";
import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ComponentProps } from "react";
import { describe, expect, it, vi } from "vitest";
import { SystemPage } from "./SystemPage";

// The snapshot holds formatted text: pin its locale, whatever the machine's.
vi.mock("@msqd/lydia/Models/Formatting", async (importOriginal) => {
  const { pinFormattingLocale } = await import("@msqd/lydia/Models/Formatting.test-utils");
  return pinFormattingLocale(await importOriginal<typeof import("@msqd/lydia/Models/Formatting")>(), "en-US");
});

describe("SystemPage", () => {
  it("renders the system page title and content", () => {
    render(<SystemPage topology={sampleTopology} />);

    expect(screen.getByText("System Architecture")).toBeInTheDocument();
    expect(screen.getByText(/Network topology showing traffic flow/)).toBeInTheDocument();
  });

  it("renders the network map", () => {
    render(<SystemPage topology={sampleTopology} />);

    // Check for column headers
    expect(screen.getByText("Entrypoints")).toBeInTheDocument();
    expect(screen.getByText("Proxies")).toBeInTheDocument();
    expect(screen.getByText("Endpoints")).toBeInTheDocument();
  });

  it("displays entrypoint nodes", () => {
    render(<SystemPage topology={sampleTopology} />);

    expect(screen.getByText("payments")).toBeInTheDocument();
    expect(screen.getByText("users")).toBeInTheDocument();
    expect(screen.getByText("orders")).toBeInTheDocument();
    expect(screen.getByText("admin")).toBeInTheDocument();
    expect(screen.getAllByText("8080")).toHaveLength(3); // Three entrypoints use port 8080
    expect(screen.getByText("9000")).toBeInTheDocument();
    expect(screen.getByText("/api/payments")).toBeInTheDocument();
    expect(screen.getByText("/admin")).toBeInTheDocument();
  });

  it("displays proxy nodes", () => {
    render(<SystemPage topology={sampleTopology} />);

    expect(screen.getByText("API Gateway")).toBeInTheDocument();
    expect(screen.getByText("Admin Proxy")).toBeInTheDocument();
    expect(screen.getByText("HARP")).toBeInTheDocument();
    expect(screen.getByText("ENVOY")).toBeInTheDocument();
  });

  it("displays endpoint nodes", () => {
    render(<SystemPage topology={sampleTopology} />);

    expect(screen.getByText("Payment Service")).toBeInTheDocument();
    expect(screen.getByText("User Service")).toBeInTheDocument();
    expect(screen.getByText("Order Service")).toBeInTheDocument();
    expect(screen.getByText("Admin Service")).toBeInTheDocument();
    expect(screen.getByText("payments-svc:8080")).toBeInTheDocument();
  });

  it("applies custom className", () => {
    render(<SystemPage topology={sampleTopology} className="custom-class" data-testid="system-page" />);

    const systemPage = screen.getByTestId("system-page");
    expect(systemPage).toHaveClass("custom-class");
    expect(systemPage).toHaveClass("space-y-6");
  });

  it("shows circuit breaker statuses on edges", () => {
    render(<SystemPage topology={sampleTopology} />);

    // Circuit breakers are now shown on the edges between proxies and endpoints
    expect(screen.getByText(/1.2%/)).toBeInTheDocument(); // Failure rate for payments
    expect(screen.getByText(/0.8%/)).toBeInTheDocument(); // Failure rate for users
    expect(screen.getByText(/15.3%/)).toBeInTheDocument(); // Failure rate for orders (open)
  });

  it("shows endpoint health statuses", () => {
    render(<SystemPage topology={sampleTopology} />);

    expect(screen.getAllByText("healthy")).toHaveLength(3);
    expect(screen.getByText("degraded")).toBeInTheDocument();
  });

  it("renders the topology page unchanged when no other view is given", () => {
    const { container } = render(<SystemPage topology={sampleTopology} />);

    expect(container).toMatchSnapshot();
  });

  it("passes the times of the counts to the storage view", () => {
    const sampledAt = { transactions: "2026-01-01T10:00:00Z" };
    render(<SystemPage topology={sampleTopology} storage={{ ...sampleStorage, sampledAt }} selectedTab="storage" />);

    expect(screen.getByRole("tabpanel", { name: "Storage" }).querySelector("time")).toHaveAttribute(
      "datetime",
      "2026-01-01T10:00:00.000Z",
    );
  });

  describe("tabs", () => {
    const allViews = { settings: sampleSettings, storage: sampleStorage, dependencies: sampleDependencies };
    const tabNames = () => screen.getAllByRole("tab").map((tab) => tab.textContent);

    it("renders no tabs without the other views", () => {
      render(<SystemPage topology={sampleTopology} />);

      expect(screen.queryByRole("tab")).not.toBeInTheDocument();
    });

    it("renders a tab per view given, in a fixed order", () => {
      render(<SystemPage topology={sampleTopology} {...allViews} />);

      expect(tabNames()).toEqual(["Topology", "Settings", "Storage", "Dependencies"]);
    });

    it("does not render the tab of an absent view", () => {
      render(<SystemPage topology={sampleTopology} storage={sampleStorage} />);

      expect(tabNames()).toEqual(["Topology", "Storage"]);
    });

    it("shows each empty state in its own tab", () => {
      render(
        <SystemPage
          topology={sampleTopology}
          storage={{ backend: "SQLite", url: "sqlite:///harp.db", counts: {} }}
          dependencies={[]}
          selectedTab="storage"
        />,
      );

      expect(within(screen.getByRole("tabpanel", { name: "Storage" })).getByText("No stored items")).toBeVisible();
      expect(screen.getByText("No dependencies")).not.toBeVisible();
    });

    it("renders an empty dependency list as a tab", () => {
      render(<SystemPage topology={sampleTopology} dependencies={[]} />);

      expect(tabNames()).toEqual(["Topology", "Dependencies"]);
    });

    it('names the tab list and the small-screen select "System views"', () => {
      render(<SystemPage topology={sampleTopology} {...allViews} />);

      expect(screen.getByRole("tablist", { name: "System views" })).toBeInTheDocument();
      expect(screen.getByRole("combobox", { name: "System views" })).toBeInTheDocument();
    });

    it("points the selected tab at the panel", () => {
      render(<SystemPage topology={sampleTopology} {...allViews} />);

      const panel = screen.getByRole("tabpanel", { name: "Topology" });
      expect(screen.getByRole("tab", { name: "Topology" })).toHaveAttribute("aria-controls", panel.id);
    });

    it("shows the topology first", () => {
      render(<SystemPage topology={sampleTopology} {...allViews} />);

      expect(screen.getByRole("tabpanel", { name: "Topology" })).toHaveTextContent("Entrypoints");
      expect(screen.getByText("PostgreSQL")).not.toBeVisible();
    });

    it.each([
      ["settings", "Settings", "server"],
      ["storage", "Storage", "PostgreSQL"],
      ["dependencies", "Dependencies", "harp-proxy"],
    ] as const)("shows the %s view when selected", (tab, name, text) => {
      render(<SystemPage topology={sampleTopology} {...allViews} selectedTab={tab} />);

      expect(screen.getByRole("tabpanel", { name })).toHaveTextContent(text);
      expect(screen.getByText("Entrypoints")).not.toBeVisible();
    });

    it("keeps every view mounted, the unselected ones hidden", () => {
      render(<SystemPage topology={sampleTopology} {...allViews} selectedTab="storage" />);

      const panels = screen.getAllByRole("tabpanel", { hidden: true });
      expect(panels).toHaveLength(4);
      expect(panels.filter((panel) => panel.hidden)).toHaveLength(3);
      expect(screen.getByRole("tabpanel", { name: "Storage" })).toBeVisible();
    });

    it("selects by itself when uncontrolled", async () => {
      const user = userEvent.setup();
      render(<SystemPage topology={sampleTopology} {...allViews} />);

      await user.click(screen.getByRole("tab", { name: "Dependencies" }));

      expect(screen.getByRole("tabpanel", { name: "Dependencies" })).toBeInTheDocument();
      expect(screen.getByRole("tab", { name: "Dependencies" })).toHaveAttribute("aria-selected", "true");
    });

    it("reports the selected value and stays on the given tab when controlled", async () => {
      const user = userEvent.setup();
      const onSelectTab = vi.fn();
      render(<SystemPage topology={sampleTopology} {...allViews} selectedTab="settings" onSelectTab={onSelectTab} />);

      await user.click(screen.getByRole("tab", { name: "Storage" }));

      expect(onSelectTab).toHaveBeenCalledExactlyOnceWith("storage");
      expect(screen.getByRole("tabpanel", { name: "Settings" })).toBeInTheDocument();
    });

    it("reports the value chosen in the small-screen select", async () => {
      const user = userEvent.setup();
      const onSelectTab = vi.fn();
      render(<SystemPage topology={sampleTopology} {...allViews} onSelectTab={onSelectTab} />);

      await user.selectOptions(screen.getByRole("combobox", { name: "System views" }), "Storage");

      expect(onSelectTab).toHaveBeenCalledExactlyOnceWith("storage");
      expect(screen.getByRole("tabpanel", { name: "Storage" })).toBeInTheDocument();
    });

    it("reports the selected value when uncontrolled", async () => {
      const user = userEvent.setup();
      const onSelectTab = vi.fn();
      render(<SystemPage topology={sampleTopology} {...allViews} onSelectTab={onSelectTab} />);

      await user.click(screen.getByRole("tab", { name: "Settings" }));

      expect(onSelectTab).toHaveBeenCalledExactlyOnceWith("settings");
    });

    it("falls back to the first tab when the selected one is not rendered", () => {
      render(<SystemPage topology={sampleTopology} selectedTab="storage" settings={sampleSettings} />);

      expect(screen.getByRole("tabpanel", { name: "Topology" })).toBeInTheDocument();
    });

    describe("fallback tab", () => {
      const renderFallback = (onSelectTab = vi.fn()) => {
        render(
          <SystemPage
            topology={sampleTopology}
            settings={sampleSettings}
            selectedTab="storage"
            onSelectTab={onSelectTab}
          />,
        );
        return onSelectTab;
      };

      it("reports a click on the tab shown as fallback", async () => {
        const user = userEvent.setup();
        const onSelectTab = renderFallback();

        await user.click(screen.getByRole("tab", { name: "Topology" }));

        expect(onSelectTab).toHaveBeenCalledExactlyOnceWith("topology");
      });

      it("reports the keyboard activation of the tab shown as fallback", async () => {
        const user = userEvent.setup();
        const onSelectTab = renderFallback();

        act(() => screen.getByRole("tab", { name: "Topology" }).focus());
        await user.keyboard("{Enter}");

        expect(onSelectTab).toHaveBeenCalledExactlyOnceWith("topology");
      });

      it("reports once a click on another tab", async () => {
        const user = userEvent.setup();
        const onSelectTab = renderFallback();

        await user.click(screen.getByRole("tab", { name: "Settings" }));

        expect(onSelectTab).toHaveBeenCalledExactlyOnceWith("settings");
      });

      it("does not report a click on the selected tab when it is not a fallback", async () => {
        const user = userEvent.setup();
        const onSelectTab = vi.fn();
        render(<SystemPage topology={sampleTopology} {...allViews} selectedTab="settings" onSelectTab={onSelectTab} />);

        await user.click(screen.getByRole("tab", { name: "Settings" }));

        expect(onSelectTab).not.toHaveBeenCalled();
      });

      it("does not return to a hidden tab once the user picked another, when uncontrolled", async () => {
        const user = userEvent.setup();
        const { rerender } = render(<SystemPage topology={sampleTopology} {...allViews} />);
        await user.click(screen.getByRole("tab", { name: "Storage" }));

        rerender(<SystemPage topology={sampleTopology} settings={sampleSettings} dependencies={sampleDependencies} />);
        expect(screen.getByRole("tabpanel", { name: "Topology" })).toBeInTheDocument();
        await user.click(screen.getByRole("tab", { name: "Topology" }));
        rerender(<SystemPage topology={sampleTopology} {...allViews} />);

        expect(screen.getByRole("tabpanel", { name: "Topology" })).toBeInTheDocument();
      });
    });

    it("keeps the selected tab underline on the header's bottom border", () => {
      render(<SystemPage topology={sampleTopology} {...allViews} />);

      expect(screen.getByRole("tablist")).toHaveClass("-mb-px");
    });
  });

  describe("documented behaviour", () => {
    it("reports a circuit breaker change and keeps showing the topology's state", async () => {
      const user = userEvent.setup();
      const onChange = vi.fn();
      render(<SystemPage topology={sampleTopology} onCircuitBreakerChange={onChange} />);

      await user.click(screen.getByText("1.2%"));
      await user.click(screen.getByRole("option", { name: "Open" }));

      expect(onChange).toHaveBeenCalledExactlyOnceWith(
        sampleTopology.connections.find((conn) => conn.type === "proxy-endpoint"),
        "open",
      );
      expect(screen.getAllByText(/○/)).toHaveLength(1);
    });

    it("shows the circuit breakers read-only without onCircuitBreakerChange", () => {
      render(<SystemPage topology={sampleTopology} />);

      expect(screen.queryByRole("button", { name: /Circuit breaker state/ })).not.toBeInTheDocument();
      expect(screen.getAllByText(/^Circuit breaker state:/)).toHaveLength(4);
      expect(screen.getByRole("group", { name: "Network map" })).toHaveAttribute("tabindex", "0");
    });

    // One row batch past the first is enough to prove the state is kept: a 1200-key fixture took up to 4.9 s under load.
    it("keeps the rows shown by Show more when switching tabs and back", async () => {
      const user = userEvent.setup();
      const settings = Object.fromEntries(Array.from({ length: 520 }, (_, i) => [`key${i}`, i]));
      render(<SystemPage topology={sampleTopology} settings={settings} />);
      await user.click(screen.getByRole("tab", { name: "Settings" }));
      await user.click(screen.getByRole("button", { name: /Show 20 more/ }));
      expect(screen.getByText("520 of 520 shown")).toBeInTheDocument();

      await user.click(screen.getByRole("tab", { name: "Topology" }));
      await user.click(screen.getByRole("tab", { name: "Settings" }));

      expect(screen.getByText("520 of 520 shown")).toBeInTheDocument();
    });

    it("renders the credentials of the storage url and of the settings verbatim", () => {
      const url = "postgresql://harp:s3cret@db.example.com/harp";
      const { rerender } = render(
        <SystemPage
          topology={sampleTopology}
          settings={{ token: "tok-123" }}
          storage={{ ...sampleStorage, url }}
          selectedTab="storage"
        />,
      );
      expect(screen.getByText(url)).toBeInTheDocument();

      rerender(
        <SystemPage
          topology={sampleTopology}
          settings={{ token: "tok-123" }}
          storage={{ ...sampleStorage, url }}
          selectedTab="settings"
        />,
      );
      expect(screen.getByText('"tok-123"')).toBeInTheDocument();
    });

    it("renders the endpoint url, the entrypoint path, the dependency version and the storage counts keys verbatim", async () => {
      const user = userEvent.setup();
      const topology = {
        ...sampleTopology,
        entrypoints: [{ id: "ep", name: "ep-name-tok", port: 80, path: "/hook/tok-path" }],
        endpoints: [
          { id: "svc", name: "svc-name-tok", url: "https://harp:tok-url@api.example.com", health: "healthy" as const },
        ],
        connections: [],
      };
      const version = "git+https://tok-version@github.com/acme/lib.git";
      render(
        <SystemPage
          topology={topology}
          storage={{ ...sampleStorage, counts: { "tok-key": 1 } }}
          dependencies={[{ name: "lib", version }]}
        />,
      );
      expect(screen.getByText("https://harp:tok-url@api.example.com")).toBeInTheDocument();
      expect(screen.getByText("/hook/tok-path")).toBeInTheDocument();
      expect(screen.getByText("ep-name-tok")).toBeInTheDocument();
      expect(screen.getByText("svc-name-tok")).toBeInTheDocument();

      await user.click(screen.getByRole("tab", { name: "Storage" }));
      expect(screen.getByText("tok-key")).toBeInTheDocument();

      await user.click(screen.getByRole("tab", { name: "Dependencies" }));
      expect(screen.getByText(version)).toBeInTheDocument();
    });

    it("keeps the settings tree expanded when switching tabs and back", async () => {
      const user = userEvent.setup();
      render(<SystemPage topology={sampleTopology} settings={{ server: { host: "h-1" } }} />);
      await user.click(screen.getByRole("tab", { name: "Settings" }));
      expect(screen.queryByText('"h-1"')).not.toBeInTheDocument();
      await user.click(screen.getByText("►"));
      expect(screen.getByText('"h-1"')).toBeInTheDocument();

      await user.click(screen.getByRole("tab", { name: "Topology" }));
      await user.click(screen.getByRole("tab", { name: "Settings" }));

      expect(screen.getByText('"h-1"')).toBeVisible();
    });

    it("does not apply toJSON or toString of a settings value: a wrapper shows its own keys once expanded", async () => {
      const user = userEvent.setup();
      class Secret {
        readonly value: string;
        constructor(value: string) {
          this.value = value;
        }
        toJSON() {
          return "****";
        }
        toString() {
          return "****";
        }
      }
      render(<SystemPage topology={sampleTopology} settings={{ password: new Secret("tok-wrapped") }} />);
      await user.click(screen.getByRole("tab", { name: "Settings" }));
      expect(screen.queryByText('"tok-wrapped"')).not.toBeInTheDocument();
      await user.click(screen.getByText("►"));

      expect(screen.getByText('"tok-wrapped"')).toBeInTheDocument();
      expect(screen.queryByText('"****"')).not.toBeInTheDocument();
    });

    it("shows a value replaced by its masked string as given", async () => {
      const user = userEvent.setup();
      render(<SystemPage topology={sampleTopology} settings={{ password: "****" }} />);
      await user.click(screen.getByRole("tab", { name: "Settings" }));

      expect(screen.getByText('"****"')).toBeInTheDocument();
    });

    it("keeps the whole of a long value in the DOM, and shows the formatted values", () => {
      const url = `https://api.example.com/${"x".repeat(300)}?token=tok-long`;
      const topology = {
        ...sampleTopology,
        endpoints: [
          {
            id: "svc",
            name: "svc",
            url,
            health: "healthy" as const,
          },
        ],
        connections: [
          {
            from: "proxy-api",
            to: "svc",
            type: "proxy-endpoint" as const,
            circuitBreaker: { status: "closed" as const, failureRate: 1.26 },
          },
        ],
      };
      render(<SystemPage topology={topology} />);

      expect(screen.getByText(url)).toHaveClass("truncate");
      expect(screen.getByText("HARP")).toBeInTheDocument();
      expect(screen.getByText("1.3%")).toBeInTheDocument();
    });

    it("warns with the from and to ids of a connection whose node is missing", () => {
      const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
      const topology = {
        ...sampleTopology,
        connections: [{ from: "ghost-from", to: "ghost-to", type: "entrypoint-proxy" as const }],
      };
      render(<SystemPage topology={topology} />);

      expect(warn).toHaveBeenCalledWith("Missing node for connection: ghost-from -> ghost-to");
    });
  });

  it("keeps the page up when the backend adds a state or sends a null entry", () => {
    const [endpoint] = sampleTopology.endpoints;
    const topology = {
      entrypoints: [null, ...sampleTopology.entrypoints],
      proxies: [null, ...sampleTopology.proxies],
      endpoints: [null, { ...endpoint, health: "draining" }],
      connections: [
        null,
        {
          from: "proxy-api",
          to: "svc-payments",
          type: "proxy-endpoint",
          circuitBreaker: { status: "forced-open", failureRate: 3 },
        },
      ],
    } as unknown as ComponentProps<typeof SystemPage>["topology"];

    render(<SystemPage topology={topology} />);

    expect(screen.getByText("System Architecture")).toBeInTheDocument();
    expect(screen.getByText("draining")).toBeInTheDocument();
    expect(screen.getByText("forced-open")).toBeInTheDocument();
  });
});
