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
   * Whether nodes should be initially expanded, up to 2,000 rows across the tree
   */
  initiallyExpanded?: boolean;

  /**
   * Maximum nesting depth to show expanded (after this depth, nodes will be collapsed), up to 2,000 rows across the tree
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

// Rows the automatic expansion mounts across the whole tree, the root included
const ROW_BUDGET = 2000;

// A node the automatic expansion opens, holding those of its children it opens too, by key: a key may hold a dot, and
// one object may appear under several keys
type Plan = Map<string, Plan>;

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

  const { plan, isCut } = useMemo(
    () => planExpansion(jsonData, initiallyExpanded, expandedDepth),
    [jsonData, initiallyExpanded, expandedDepth],
  );

  return (
    <div
      className={twMerge("font-mono text-sm text-gray-800 p-4 bg-white rounded-md border border-gray-200", className)}
      {...props}
    >
      {isCut && (
        <p className="mb-2 font-sans text-xs text-gray-500 whitespace-normal">
          Large document: some items start collapsed.
        </p>
      )}
      <JsonNode data={jsonData} name="root" path="$" plan={plan} depth={0} onValueClick={onValueClick} />
    </div>
  );
}

interface JsonNodeProps {
  data: unknown;
  name: string;
  path: string;
  // Absent for a node the automatic expansion leaves closed
  plan?: Plan;
  depth: number;
  onValueClick?: (path: string, value: unknown) => void;
}

function JsonNode({ data, name, path, plan, depth, onValueClick }: JsonNodeProps) {
  // The node follows the plan until the user toggles it
  const [toggled, setToggled] = useState<boolean | null>(null);
  const isExpanded = toggled ?? plan !== undefined;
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
    setToggled(!isExpanded);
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
          plan={plan?.get(childName)}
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

// Opens nodes level by level, in document order, while their first batch of children fits the row budget. Only the
// children of an opened node are visited, so the walk is bounded by the budget, however large the document.
function planExpansion(data: unknown, initiallyExpanded: boolean, expandedDepth: number) {
  const opens = (depth: number) => initiallyExpanded || depth < expandedDepth;
  // The root's first batch always fits: with no deeper level to open, nothing is read
  if (!opens(1)) return { plan: opens(0) ? (new Map() as Plan) : undefined, isCut: false };

  const top: Plan = new Map();
  const queue = [{ value: data, name: "root", siblings: top, depth: 0 }];
  let rows = 1;
  let isCut = false;
  // The queue grows while it is read, which makes the walk breadth-first
  for (const { value, name, siblings, depth } of queue) {
    const nodeType = getNodeType(value);
    if (!opens(depth) || (nodeType !== "object" && nodeType !== "array")) continue;

    const keys = nodeType === "object" ? Object.keys(value as object) : null;
    const size = keys ? keys.length : (value as unknown[]).length;
    const cost = depth < MAX_DEPTH ? Math.min(size, BATCH_SIZE) : 0;
    if (rows + cost > ROW_BUDGET) {
      isCut = true;
      continue;
    }
    rows += cost;
    const plan: Plan = new Map();
    siblings.set(name, plan);
    if (!opens(depth + 1)) continue;

    const childNames = keys ? keys.slice(0, cost) : Array.from({ length: cost }, (_, index) => `${index}`);
    for (const childName of childNames) {
      try {
        const child = (value as Record<string, unknown>)[childName];
        queue.push({ value: child, name: childName, siblings: plan, depth: depth + 1 });
      } catch {
        // A getter that throws: rendering reads it only if the node is open, and fails there if so
      }
    }
  }
  return { plan: top.get("root"), isCut };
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
