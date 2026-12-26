import { Card } from "@msqd/lydia/Components/Cards";
import type { CircuitBreakerState, NetworkConnection, NetworkTopology } from "@msqd/lydia/Models/System";
import { useMemo } from "react";
import { EndpointNode } from "./EndpointNode";
import { EntrypointNode } from "./EntrypointNode";
import { EdgesGraphic } from "./NetworkEdges";
import { layoutTop, pickerHeight, placePickers, stackBoxes } from "./networkLayout";
import { ProxyNode } from "./ProxyNode";

export interface NetworkMapProps {
  /** The topology to render. The map shows the circuit breaker states it holds, and keeps none of its own. */
  topology: NetworkTopology;
  /**
   * Called when a state other than the one shown is picked for a circuit breaker, with the connection of `topology`.
   * The map does not change: pass the new topology once the change is made. A thrown error or a rejected promise is
   * yours to handle. Without this callback, the states are read-only.
   */
  onCircuitBreakerChange?: (connection: NetworkConnection, status: CircuitBreakerState) => void;
  className?: string;
}

// The columns start at the content edge of the card: the card's own padding is the only margin.
const columnsPadding = 0;

// Calculate node positions for DAG layout
function calculateNodePositions(containerWidth: number, topology: NetworkTopology) {
  const padding = columnsPadding;
  const availableWidth = containerWidth - padding * 2;
  const columnWidth = availableWidth / 3; // Divide available width into 3 equal columns
  const nodeWidth = Math.min(220, columnWidth - 20); // Max 220px, but adapt to container
  const nodeHeight = 70;
  const nodeSpacing = 25;
  const startY = layoutTop;

  // Position entrypoints in a vertical stack
  const entrypointPositions = topology.entrypoints.map((node, index) => ({
    id: node.id,
    x: padding,
    y: startY + index * (nodeHeight + nodeSpacing),
    width: nodeWidth,
    height: nodeHeight,
  }));

  // Position proxies (center them based on connected entrypoints)
  const proxyPositions = topology.proxies.map((proxy, index) => {
    const connectedEntrypoints = topology.connections
      .filter((conn) => conn.to === proxy.id && conn.type === "entrypoint-proxy")
      .flatMap((conn) => entrypointPositions.find((ep) => ep.id === conn.from) ?? []);

    const avgY =
      connectedEntrypoints.length > 0
        ? connectedEntrypoints.reduce((sum, ep) => sum + ep.y + ep.height / 2, 0) / connectedEntrypoints.length -
          nodeHeight / 2
        : startY + index * (nodeHeight + nodeSpacing * 3);

    return {
      id: proxy.id,
      x: padding + columnWidth,
      y: Math.max(startY, avgY), // Ensure it doesn't go above header
      width: nodeWidth,
      height: nodeHeight,
    };
  });

  // Nodes of one column that would overlap are stacked around where they were.
  stackBoxes(proxyPositions, nodeHeight, nodeHeight + nodeSpacing);

  // Position endpoints (center them based on connected proxies)
  const endpointPositions = topology.endpoints.map((endpoint, index) => {
    const connectedProxies = topology.connections
      .filter((conn) => conn.to === endpoint.id && conn.type === "proxy-endpoint")
      .flatMap((conn) => proxyPositions.find((p) => p.id === conn.from) ?? []);

    const avgY =
      connectedProxies.length > 0
        ? connectedProxies.reduce((sum, p) => sum + p.y + p.height / 2, 0) / connectedProxies.length - nodeHeight / 2
        : startY + index * (nodeHeight + nodeSpacing);

    return {
      id: endpoint.id,
      x: padding + columnWidth * 2,
      y: Math.max(startY, avgY), // Ensure it doesn't go above header
      width: nodeWidth,
      height: nodeHeight,
    };
  });

  stackBoxes(endpointPositions, nodeHeight, nodeHeight + nodeSpacing);

  return {
    entrypoints: entrypointPositions,
    proxies: proxyPositions,
    endpoints: endpointPositions,
  };
}

// A backend can send a `null` entry in any list: it is skipped.
function withoutGaps({ entrypoints, proxies, endpoints, connections }: NetworkTopology): NetworkTopology {
  return {
    entrypoints: entrypoints.filter(Boolean),
    proxies: proxies.filter(Boolean),
    endpoints: endpoints.filter(Boolean),
    connections: connections.filter(Boolean),
  };
}

export function NetworkMap({ topology: received, className = "", onCircuitBreakerChange }: NetworkMapProps) {
  const containerWidth = 1200;
  const topology = useMemo(() => withoutGaps(received), [received]);
  const positions = useMemo(() => calculateNodePositions(containerWidth, topology), [topology]);

  const pickers = useMemo(() => placePickers(topology.connections, positions), [topology, positions]);

  const totalHeight =
    Math.max(
      0,
      ...[...positions.entrypoints, ...positions.proxies, ...positions.endpoints].map((p) => p.y + p.height),
      ...pickers.flatMap((picker) => (picker ? picker.y + pickerHeight : [])),
    ) + 50;

  const padding = columnsPadding;
  const columnWidth = (containerWidth - padding * 2) / 3;
  // The map is as wide as its last column ends: narrower boxes scroll, wider ones show everything.
  const contentWidth = Math.max(
    0,
    ...[...positions.entrypoints, ...positions.proxies, ...positions.endpoints].map((p) => p.x + p.width),
  );

  // With no picker to focus, the box takes focus itself, so that a keyboard can scroll it (WCAG 2.1.1).
  const hasPickers = Boolean(onCircuitBreakerChange) && pickers.some(Boolean);
  const scrollBoxProps = hasPickers ? {} : { role: "group", tabIndex: 0, "aria-label": "Network map" };

  return (
    <Card hasDefaultPadding={false} className={`p-3 ${className} overflow-visible`}>
      <div
        className="network-map-scroll relative w-full overflow-x-auto overflow-y-visible"
        style={{ minHeight: totalHeight }}
        {...scrollBoxProps}
      >
        <div className="relative" style={{ minWidth: contentWidth, width: "100%", minHeight: totalHeight }}>
          {/* Column headers */}
          <div className="absolute top-2 text-sm font-semibold text-gray-700" style={{ left: padding }}>
            Entrypoints
          </div>
          <div className="absolute top-2 text-sm font-semibold text-gray-700" style={{ left: padding + columnWidth }}>
            Proxies
          </div>
          <div
            className="absolute top-2 text-sm font-semibold text-gray-700"
            style={{ left: padding + columnWidth * 2 }}
          >
            Endpoints
          </div>

          {/* Entrypoint nodes */}
          {topology.entrypoints.map((entrypoint, index) => {
            const pos = positions.entrypoints[index];
            if (!pos) return null;
            return (
              <div
                key={entrypoint.id}
                className="absolute"
                style={{ left: pos.x, top: pos.y, width: pos.width, height: pos.height }}
              >
                <EntrypointNode entrypoint={entrypoint} />
              </div>
            );
          })}

          {/* Proxy nodes */}
          {topology.proxies.map((proxy, index) => {
            const pos = positions.proxies[index];
            if (!pos) return null;
            return (
              <div
                key={proxy.id}
                className="absolute"
                style={{ left: pos.x, top: pos.y, width: pos.width, height: pos.height }}
              >
                <ProxyNode proxy={proxy} />
              </div>
            );
          })}

          {/* Endpoint nodes */}
          {topology.endpoints.map((endpoint, index) => {
            const pos = positions.endpoints[index];
            if (!pos) return null;
            return (
              <div
                key={endpoint.id}
                className="absolute"
                style={{ left: pos.x, top: pos.y, width: pos.width, height: pos.height }}
              >
                <EndpointNode endpoint={endpoint} />
              </div>
            );
          })}

          {/* Network edges */}
          <EdgesGraphic
            connections={topology.connections}
            positions={positions}
            onStatusChange={onCircuitBreakerChange}
          />
        </div>
      </div>
    </Card>
  );
}
