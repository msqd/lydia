import { formatCount } from "@msqd/lydia/Models/Formatting";
import { type ComponentProps, useEffect, useMemo, useRef, useState } from "react";
import { twMerge } from "tailwind-merge";
import { Button } from "../Buttons";

export interface JsonTreeViewProps extends Omit<ComponentProps<"div">, "onChange"> {
  /**
   * The JSON data to display. A node whose value is a new reference resets the rows shown by "Show more" to one batch:
   * pass a stable value, or the JSON string (compared by value), to keep them across re-renders.
   */
  data: unknown;

  /**
   * Whether nodes should be initially expanded
   */
  initiallyExpanded?: boolean;

  /**
   * Maximum nesting depth to show expanded (after this depth, nodes will be collapsed)
   */
  expandedDepth?: number;

  /**
   * Callback when a value is clicked
   */
  onValueClick?: (path: string, value: unknown) => void;

  /**
   * CSS class for the container
   */
  className?: string;
}

// Nodes at this depth or deeper never render their children, so React's recursive commit stays bounded
const MAX_DEPTH = 64;

// Children drawn per node, then per "Show more" click, so a huge array or object never mounts all at once
const BATCH_SIZE = 500;

// Node types for rendering
type NodeType = "object" | "array" | "string" | "number" | "boolean" | "null";

/**
 * Tree View component for JSON data
 */
export function JsonTreeView({
  data,
  initiallyExpanded = false,
  expandedDepth = 1,
  onValueClick,
  className,
  ...props
}: JsonTreeViewProps) {
  // Parse the JSON if it's a string, once per input so a re-render keeps the same tree identity
  const jsonData = useMemo(() => {
    try {
      return typeof data === "string" ? JSON.parse(data) : data;
    } catch (error) {
      console.error("Failed to parse JSON string:", error);
      return { error: "Invalid JSON data" };
    }
  }, [data]);

  return (
    <div
      className={twMerge("font-mono text-sm text-gray-800 p-4 bg-white rounded-md border border-gray-200", className)}
      {...props}
    >
      <JsonNode
        data={jsonData}
        name="root"
        path="$"
        initiallyExpanded={initiallyExpanded}
        expandedDepth={expandedDepth}
        depth={0}
        onValueClick={onValueClick}
      />
    </div>
  );
}

interface JsonNodeProps {
  data: unknown;
  name: string;
  path: string;
  initiallyExpanded: boolean;
  expandedDepth: number;
  depth: number;
  onValueClick?: (path: string, value: unknown) => void;
}

function JsonNode({ data, name, path, initiallyExpanded, expandedDepth, depth, onValueClick }: JsonNodeProps) {
  // Determine if this node should be initially expanded based on depth
  const shouldExpand = initiallyExpanded || depth < expandedDepth;
  const [isExpanded, setIsExpanded] = useState(shouldExpand);
  const [shown, setShown] = useState(BATCH_SIZE);
  // Index of the first row the last "Show more" added, which takes the focus the button leaves
  const [focusIndex, setFocusIndex] = useState<number | null>(null);
  const [shownFor, setShownFor] = useState(() => data);
  const childrenRef = useRef<HTMLDivElement>(null);

  // New data starts again from one batch; the value is stored through a function so a function value is not called
  if (!Object.is(shownFor, data)) {
    setShownFor(() => data);
    setShown(BATCH_SIZE);
    setFocusIndex(null);
  }

  useEffect(() => {
    if (focusIndex !== null) (childrenRef.current?.children[focusIndex] as HTMLElement | undefined)?.focus();
  }, [focusIndex]);

  // Get the type of this node
  const nodeType = getNodeType(data);

  // For objects and arrays, determine the size (number of properties/elements); the keys are read once
  const keys = nodeType === "object" ? Object.keys(data as object) : null;
  const size = keys ? keys.length : nodeType === "array" ? (data as unknown[]).length : null;

  // Past the depth cap, children are never rendered, however the node was opened
  const isCapped = depth >= MAX_DEPTH && !!size;

  // Toggle expansion
  const toggleExpand = () => {
    setIsExpanded(!isExpanded);
  };

  // Handle click on a primitive value
  const handleValueClick = () => {
    if (nodeType !== "object" && nodeType !== "array" && onValueClick) {
      onValueClick(path, data);
    }
  };

  // Apply appropriate styling based on node type
  const getValueClass = () => {
    switch (nodeType) {
      case "string":
        return "text-green-700";
      case "number":
        return "text-blue-600";
      case "boolean":
        return "text-purple-600";
      case "null":
        return "text-gray-500 italic";
      default:
        return "";
    }
  };

  // Format the value for display
  const formatValue = () => {
    switch (nodeType) {
      case "string":
        return `"${data}"`;
      case "null":
        return "null";
      default:
        return String(data);
    }
  };

  // Children as [name, value, path] for the first `shown` keys or indices only, objects and arrays alike
  const entries = (): [string, unknown, string][] => {
    if (keys) {
      const obj = data as Record<string, unknown>;
      return keys.slice(0, shown).map((key) => [key, obj[key], `${path}.${key}`]);
    }
    if (nodeType === "array") {
      const items = data as unknown[];
      return Array.from({ length: Math.min(shown, items.length) }, (_, index) => [
        `${index}`,
        items[index],
        `${path}[${index}]`,
      ]);
    }
    return [];
  };

  const renderChildren = () =>
    entries().map(([childName, value, childPath], index) => (
      <div key={childName} className="ml-4 my-1" tabIndex={index === focusIndex ? -1 : undefined}>
        <JsonNode
          data={value}
          name={childName}
          path={childPath}
          initiallyExpanded={initiallyExpanded}
          expandedDepth={expandedDepth}
          depth={depth + 1}
          onValueClick={onValueClick}
        />
      </div>
    ));

  const isBatched = size !== null && size > BATCH_SIZE;
  const remaining = (size ?? 0) - shown;
  const nextBatch = formatCount(Math.min(BATCH_SIZE, remaining));

  // Don't show root node name
  const displayName = path === "$" ? "" : name;

  // Render toggle button for expandable nodes
  const renderToggle = () => {
    if (isCapped) {
      return <span className="mr-1 inline-block w-4" />;
    }
    if (nodeType === "object" || nodeType === "array") {
      return (
        <button type="button" onClick={toggleExpand} className="mr-1 inline-block w-4 text-gray-500 focus:outline-none">
          {isExpanded ? "▼" : "►"}
        </button>
      );
    }
    return <span className="mr-1 inline-block w-4" />;
  };

  // Render the node
  return (
    <div className="node">
      <div className="flex items-start">
        {renderToggle()}

        {displayName && <span className="mr-1 font-semibold">{displayName}:</span>}

        {nodeType === "object" || nodeType === "array" ? (
          <span>
            {nodeType === "object" ? "{" : "["}
            {isCapped ? (
              <span className="text-gray-500" title={`Maximum depth of ${MAX_DEPTH} levels reached`}>
                {" "}
                …
              </span>
            ) : (
              !isExpanded && <span className="text-gray-500"> {summary(nodeType, size)}</span>
            )}
          </span>
        ) : onValueClick ? (
          <button
            type="button"
            className={twMerge(getValueClass(), "cursor-pointer text-left hover:underline")}
            onClick={handleValueClick}
          >
            {formatValue()}
          </button>
        ) : (
          <span className={getValueClass()}>{formatValue()}</span>
        )}
      </div>

      {isExpanded && !isCapped && (nodeType === "object" || nodeType === "array") && (
        <>
          <div ref={childrenRef}>{renderChildren()}</div>
          {isBatched && (
            <div className="ml-4 my-1 flex items-center gap-2 font-sans">
              {remaining > 0 && (
                <Button
                  variant="secondary"
                  size="xs"
                  aria-label={`Show ${nextBatch} more (${formatCount(remaining)} remaining)`}
                  onClick={() => {
                    setFocusIndex(shown);
                    setShown(shown + BATCH_SIZE);
                  }}
                >
                  Show {nextBatch} more
                </Button>
              )}
              <span className="text-xs text-gray-500" aria-live="polite">
                {formatCount(Math.min(shown, size))} of {formatCount(size)} shown
              </span>
            </div>
          )}
          <div className="ml-4">{nodeType === "object" ? "}" : "]"}</div>
        </>
      )}
    </div>
  );
}

// The count and closing bracket a collapsed node shows after its opening bracket
function summary(nodeType: NodeType, size: number | null): string {
  const one = size === 1;
  return nodeType === "object" ? `${size} ${one ? "property" : "properties"} }` : `${size} ${one ? "item" : "items"} ]`;
}

// Helper function to determine the type of a JSON value
function getNodeType(value: unknown): NodeType {
  if (value === null) return "null";
  if (Array.isArray(value)) return "array";

  const type = typeof value;
  switch (type) {
    case "string":
      return "string";
    case "number":
      return "number";
    case "boolean":
      return "boolean";
    case "object":
      return "object";
    default:
      return "null";
  }
}
