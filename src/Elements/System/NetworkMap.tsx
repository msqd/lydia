import { Card } from "@msqd/lydia/Components/Cards";
import type { CircuitBreakerState, NetworkConnection, NetworkTopology } from "@msqd/lydia/Models/System";
import { useMemo, useState } from "react";
import { EndpointNode } from "./EndpointNode";
import { EntrypointNode } from "./EntrypointNode";
import { NetworkEdges } from "./NetworkEdges";
import { layoutTop, pickerHeight, placePickers, stackApart } from "./networkLayout";
import { ProxyNode } from "./ProxyNode";

export interface NetworkMapProps {
  /**
   * The topology to render. A new `connections` array, even with equal content, resets the local circuit breaker
   * edits; pass a stable (memoized) array to keep them.
   */
  topology: NetworkTopology;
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

  // Nodes of one column that would overlap are stacked around where they were.
  const unstack = <Node extends { y: number }>(nodes: Node[]) => {
    const tops = stackApart(
      nodes.map((node) => node.y),
      nodeHeight,
      nodeHeight + nodeSpacing,
    );
    return nodes.map((node, index) => ({ ...node, y: tops[index] }));
  };

  // Position proxies (center them based on connected entrypoints)
  const wantedProxyPositions = topology.proxies.map((proxy, index) => {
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

  const proxyPositions = unstack(wantedProxyPositions);

  // Position endpoints (center them based on connected proxies)
  const wantedEndpointPositions = topology.endpoints.map((endpoint, index) => {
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

  return {
    entrypoints: entrypointPositions,
    proxies: proxyPositions,
    endpoints: unstack(wantedEndpointPositions),
  };
}

export function NetworkMap({ topology, className = "" }: NetworkMapProps) {
  const [connections, setConnections] = useState<NetworkConnection[]>(topology.connections);
  const [syncedConnections, setSyncedConnections] = useState(topology.connections);
  // Local circuit breaker edits live in state; new connections from the props replace them.
  if (syncedConnections !== topology.connections) {
    setSyncedConnections(topology.connections);
    setConnections(topology.connections);
  }

  const containerWidth = 1200;
  const positions = useMemo(() => calculateNodePositions(containerWidth, topology), [topology]);

  const totalHeight = useMemo(
    () =>
      Math.max(
        0,
        ...[...positions.entrypoints, ...positions.proxies, ...positions.endpoints].map((p) => p.y + p.height),
        ...placePickers(connections, positions).flatMap((picker) => (picker ? picker.y + pickerHeight : [])),
      ) + 50,
    [connections, positions],
  );

  const padding = columnsPadding;
  const columnWidth = (containerWidth - padding * 2) / 3;
  // The map is as wide as its last column ends: narrower boxes scroll, wider ones show everything.
  const contentWidth = Math.max(
    0,
    ...[...positions.entrypoints, ...positions.proxies, ...positions.endpoints].map((p) => p.x + p.width),
  );

  const handleCircuitBreakerChange = (from: string, to: string, newStatus: CircuitBreakerState) => {
    setConnections((prevConnections) =>
      prevConnections.map((conn) => {
        if (conn.from === from && conn.to === to && conn.type === "proxy-endpoint") {
          return { ...conn, circuitBreaker: { ...conn.circuitBreaker, status: newStatus } };
        }
        return conn;
      }),
    );
  };

  return (
    <Card hasDefaultPadding={false} className={`p-3 ${className} overflow-visible`}>
      <div
        className="network-map-scroll relative w-full overflow-x-auto overflow-y-visible"
        style={{ minHeight: totalHeight }}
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
          <NetworkEdges
            connections={connections}
            positions={positions}
            onCircuitBreakerChange={handleCircuitBreakerChange}
          />
        </div>
      </div>
    </Card>
  );
}
