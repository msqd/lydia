import { type ComponentProps, useState } from "react";
import { twMerge } from "tailwind-merge";
import { Button } from "../Buttons";

export interface JsonTreeViewProps extends Omit<ComponentProps<"div">, "onChange"> {
  /**
   * The JSON data to display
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
  // Parse the JSON if it's a string
  let jsonData;
  try {
    jsonData = typeof data === "string" ? JSON.parse(data) : data;
  } catch (error) {
    console.error("Failed to parse JSON string:", error);
    jsonData = { error: "Invalid JSON data" };
  }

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

  // Get the type of this node
  const nodeType = getNodeType(data);

  // For objects and arrays, determine the size (number of properties/elements)
  const size =
    nodeType === "object"
      ? Object.keys(data as object).length
      : nodeType === "array"
        ? (data as unknown[]).length
        : null;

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

  // Children as [name, value, path], for objects and arrays alike
  const entries = (): [string, unknown, string][] => {
    if (nodeType === "object") {
      const obj = data as Record<string, unknown>;
      return Object.keys(obj).map((key) => [key, obj[key], `${path}.${key}`]);
    }
    if (nodeType === "array") {
      return (data as unknown[]).map((item, index) => [`${index}`, item, `${path}[${index}]`]);
    }
    return [];
  };

  const renderChildren = () =>
    entries()
      .slice(0, shown)
      .map(([childName, value, childPath]) => (
        <div key={childName} className="ml-4 my-1">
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
              !isExpanded && (
                <span className="text-gray-500">
                  {" "}
                  {size} {nodeType === "object" ? "properties" : "items"} {"}"}
                </span>
              )
            )}
          </span>
        ) : (
          <span
            className={twMerge(getValueClass(), onValueClick && "cursor-pointer hover:underline")}
            onClick={handleValueClick}
          >
            {formatValue()}
          </span>
        )}
      </div>

      {isExpanded && !isCapped && (nodeType === "object" || nodeType === "array") && (
        <>
          <div>{renderChildren()}</div>
          {isBatched && (
            <div className="ml-4 my-1 flex items-center gap-2 font-sans">
              {remaining > 0 && (
                <Button
                  variant="secondary"
                  size="xs"
                  aria-label={`Show ${nextBatch} more (${formatCount(remaining)} remaining)`}
                  onClick={() => setShown(shown + BATCH_SIZE)}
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

const formatCount = (count: number) => count.toLocaleString("en-US");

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
