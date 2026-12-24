import type { CircuitBreakerState } from "@msqd/lydia/Models/System";
import { CircuitBreakerStatus, circuitBreakerConfig } from "./CircuitBreakerStatus";
import { pickerHeight, pickerWidth, placePickers } from "./networkLayout";

export interface NetworkEdgesProps {
  connections: Array<{
    from: string;
    to: string;
    type: "entrypoint-proxy" | "proxy-endpoint";
    circuitBreaker?: {
      status: CircuitBreakerState;
      failureRate: number;
    };
  }>;
  positions: {
    entrypoints: Array<{ id: string; x: number; y: number; width: number; height: number }>;
    proxies: Array<{ id: string; x: number; y: number; width: number; height: number }>;
    endpoints: Array<{ id: string; x: number; y: number; width: number; height: number }>;
  };
  /**
   * Called when a state other than the one shown is picked. The pickers show the state of `connections` only: pass
   * the new one once the change is made. Without this callback, the states are read-only.
   */
  onCircuitBreakerChange?: (from: string, to: string, status: CircuitBreakerState) => void;
}

export function NetworkEdges({ connections, positions, onCircuitBreakerChange }: NetworkEdgesProps) {
  return (
    <EdgesGraphic
      connections={connections}
      positions={positions}
      onStatusChange={
        onCircuitBreakerChange &&
        ((connection, status) => onCircuitBreakerChange(connection.from, connection.to, status))
      }
    />
  );
}

/** `NetworkEdges`, reporting the connection itself: two connections may have the same ends. */
export function EdgesGraphic<Connection extends NetworkEdgesProps["connections"][number]>({
  connections,
  positions,
  onStatusChange,
}: Pick<NetworkEdgesProps, "positions"> & {
  connections: Connection[];
  onStatusChange?: (connection: Connection, status: CircuitBreakerState) => void;
}) {
  const allNodes = [...positions.entrypoints, ...positions.proxies, ...positions.endpoints];

  const getNodePosition = (id: string) => {
    return allNodes.find((node) => node.id === id);
  };

  const pickers = placePickers(connections, positions);

  // One key per connection, two between the same nodes included.
  const seen = new Map<string, number>();
  const edges = connections.flatMap((connection, index) => {
    const fromNode = getNodePosition(connection.from);
    const toNode = getNodePosition(connection.to);

    if (!fromNode || !toNode) {
      console.warn(`Missing node for connection: ${connection.from} -> ${connection.to}`);
      return [];
    }

    // Calculate connection points at the edges of nodes
    const fromX = fromNode.x + fromNode.width; // Right edge of from node
    const fromY = fromNode.y + fromNode.height / 2; // Vertical center of from node
    const toX = toNode.x; // Left edge of to node
    const toY = toNode.y + toNode.height / 2; // Vertical center of to node

    // Calculate control points for the bezier curve
    const controlPointOffset = Math.abs(toX - fromX) * 0.5;
    const controlX1 = fromX + controlPointOffset;
    const controlX2 = toX - controlPointOffset;

    const pathData = `M ${fromX} ${fromY} C ${controlX1} ${fromY}, ${controlX2} ${toY}, ${toX} ${toY}`;

    const pair = `${connection.from}-${connection.to}`;
    const occurrence = seen.get(pair) ?? 0;
    seen.set(pair, occurrence + 1);

    return [{ key: `${pair}-${occurrence}`, connection, pathData, picker: pickers[index] }];
  });

  return (
    // Named, not hidden: the circuit breaker pickers inside stay reachable
    <svg className="absolute inset-0 pointer-events-none" style={{ zIndex: 1, overflow: "visible" }}>
      <title>Connections</title>
      <defs>
        <marker
          id="arrowhead"
          markerWidth="12"
          markerHeight="8"
          refX="11"
          refY="4"
          orient="auto"
          markerUnits="strokeWidth"
        >
          <polygon points="0 0, 12 4, 0 8" fill="#6366f1" />
        </marker>
      </defs>

      {/* Every line first: none is painted over a picker */}
      {edges.map(({ key, pathData }) => (
        <path
          key={key}
          d={pathData}
          stroke="#6366f1"
          strokeWidth="2"
          fill="none"
          markerEnd="url(#arrowhead)"
          opacity="0.8"
        />
      ))}

      {/* Circuit breaker indicators, in the order of the connections */}
      {edges.map(
        ({ key, connection, picker }) =>
          connection.circuitBreaker &&
          picker && (
            <foreignObject
              key={key}
              x={picker.x}
              y={picker.y}
              width={pickerWidth}
              height={pickerHeight}
              className="pointer-events-auto"
              style={{ overflow: "visible" }}
            >
              {onStatusChange ? (
                <CircuitBreakerStatus
                  circuitBreaker={connection.circuitBreaker}
                  compact
                  editable
                  onChange={(status) => {
                    if (status !== connection.circuitBreaker?.status) onStatusChange(connection, status);
                  }}
                />
              ) : (
                // Opaque, so that the line under it does not cross the text.
                <div className="w-fit rounded-sm bg-white px-1.5 py-0.5">
                  <span className="sr-only">
                    Circuit breaker state: {circuitBreakerConfig(connection.circuitBreaker.status).label}
                  </span>
                  <CircuitBreakerStatus circuitBreaker={connection.circuitBreaker} compact />
                </div>
              )}
            </foreignObject>
          ),
      )}
    </svg>
  );
}
