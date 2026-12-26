import {
  ChevronDownIcon,
  ChevronRightIcon,
  DocumentIcon,
  FolderIcon,
  FolderOpenIcon,
} from "@heroicons/react/24/outline";
import {
  apiNameOf,
  type EndpointCount,
  type EndpointNodeType,
  type Selection,
} from "@msqd/lydia/Models/Transactions/endpoints";
import { MAX_TREE_DEPTH } from "@msqd/lydia/Models/Transactions/treeDepth";
import {
  type ComponentProps,
  memo,
  type ReactNode,
  useCallback,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { twMerge } from "tailwind-merge";

export interface TreeNode {
  id: string;
  name: string;
  path: string;
  type: EndpointNodeType;
  apiName: string;
  /** Path segments below the API, empty for the API node. */
  segments: string[];
  children?: TreeNode[];
  transactionCount?: number;
}

export interface TransactionsExplorerSidebarProps extends Omit<ComponentProps<"div">, "onSelect"> {
  /**
   * The tree's data: how many transactions each API holds at each path. The tree sums them up the
   * levels, so a path that is a folder counts the transactions below it. A consumer backed by a
   * server returns these counts; `endpointsOf` derives them from transactions already in memory.
   *
   * Keep the same array between renders: a new one renders every row again. With `endpointsOf`, that is
   * `useMemo(() => endpointsOf(transactions), [transactions])`, on a `transactions` array that is kept too.
   */
  endpoints: EndpointCount[];
  /** Currently selected node */
  selected?: Selection | null;
  /** Expanded node ids. When omitted the sidebar keeps its own, and `onToggleExpand` only reports. */
  expandedNodes?: Set<string>;
  /** Handler when a node is selected */
  onSelect?: (selection: Selection) => void;
  /** Handler when a node is expanded/collapsed */
  onToggleExpand?: (nodeId: string) => void;
  /** Custom title for the sidebar */
  title?: string;
}

function selectionOf(node: TreeNode): Selection {
  return { type: node.type, apiName: node.apiName, segments: node.segments };
}

const sameNode = (a: Selection, b: Selection) =>
  a.apiName === b.apiName && a.segments.length === b.segments.length && a.segments.every((s, i) => s === b.segments[i]);

interface Trie {
  count: number;
  /** Set on a folded leaf: the full path segments it stands for. */
  folded?: string[];
  children: Map<string, Trie>;
}

const isEndpointObject = (endpoint: unknown): endpoint is Record<string, unknown> =>
  typeof endpoint === "object" && endpoint !== null && !Array.isArray(endpoint);

/**
 * The counts come straight from a server's JSON, so each entry is checked (one that is not an object
 * is dropped by `normalizeEndpoints`) and each field: the API name goes through `apiNameOf`, a count that is not a
 * finite non-negative number is 0, and the segments are split on `/` with the empty ones dropped, the way
 * `segmentsOf` reads a URL.
 */
function normalizeEndpoint(endpoint: Record<string, unknown>): EndpointCount {
  const { apiName, segments, count } = endpoint;
  return {
    apiName: apiNameOf(apiName),
    segments: Array.isArray(segments)
      ? segments.flatMap((segment) => (typeof segment === "string" ? segment.split("/").filter(Boolean) : []))
      : [],
    count: typeof count === "number" && Number.isFinite(count) && count >= 0 ? count : 0,
  };
}

/** Anything but an array reads as no endpoints. */
function normalizeEndpoints(endpoints: unknown): EndpointCount[] {
  return Array.isArray(endpoints) ? (endpoints as unknown[]).filter(isEndpointObject).map(normalizeEndpoint) : [];
}

/** One pass over the endpoints: a trie per API, each node counting the transactions at or below it. */
function buildApiTree(endpoints: EndpointCount[]): TreeNode[] {
  const tries = new Map<string, Trie>();
  for (const { apiName, segments: all, count } of normalizeEndpoints(endpoints)) {
    let root = tries.get(apiName);
    if (!root) {
      root = { count: 0, children: new Map() };
      tries.set(apiName, root);
    }
    root.count += count;
    let node: Trie = root;
    // Past the depth cap the rest of the path folds into one leaf, so depth, and recursion, stay bounded.
    const path =
      all.length > MAX_TREE_DEPTH ? [...all.slice(0, MAX_TREE_DEPTH), all.slice(MAX_TREE_DEPTH).join("/")] : all;
    path.forEach((segment, index) => {
      let child: Trie | undefined = node.children.get(segment);
      if (!child) {
        child = { count: 0, children: new Map(), folded: index === MAX_TREE_DEPTH ? all : undefined };
        node.children.set(segment, child);
      }
      child.count += count;
      node = child;
    });
  }

  const childrenOf = (apiName: string, parent: string[], trie: Trie): TreeNode[] =>
    [...trie.children].map(([name, child]) => {
      const segments = child.folded ?? [...parent, name];
      const children = childrenOf(apiName, segments, child);
      return {
        id: [apiName, ...segments].join("/"),
        name,
        path: [apiName, ...segments].join("/"),
        type: children.length > 0 ? "folder" : "endpoint",
        apiName,
        segments,
        children: children.length > 0 ? children : undefined,
        transactionCount: child.count,
      };
    });

  return [...tries]
    .map(
      ([apiName, trie]): TreeNode => ({
        id: apiName,
        name: apiName,
        path: apiName,
        type: "api",
        apiName,
        segments: [],
        children: childrenOf(apiName, [], trie),
        transactionCount: trie.count,
      }),
    )
    .sort((a, b) => a.name.localeCompare(b.name));
}

interface VisibleRow {
  node: TreeNode;
  level: number;
  isExpanded: boolean;
}

/** The rows on screen, top to bottom: a node shows when every node above it is expanded. */
function visibleRows(nodes: TreeNode[], expandedNodes: Set<string>, level = 0, rows: VisibleRow[] = []): VisibleRow[] {
  for (const node of nodes) {
    const isExpanded = expandedNodes.has(node.id);
    rows.push({ node, level, isExpanded });
    if (isExpanded && node.children) visibleRows(node.children, expandedNodes, level + 1, rows);
  }
  return rows;
}

/**
 * The DOM nests the rows below a node next to its own, so the flat list is folded back by level. The wrappers,
 * keyed by node, keep a row's element, and its focus, while rows open and close around it.
 */
function nestRows(rows: VisibleRow[], renderRow: (row: VisibleRow) => ReactNode): ReactNode[] {
  let next = 0;
  const rowsAt = (level: number) => {
    const elements: ReactNode[] = [];
    for (let row = rows[next]; row?.level === level; row = rows[next]) {
      next += 1;
      const below = rowsAt(level + 1);
      elements.push(
        <div key={row.node.id}>
          {renderRow(row)}
          {below.length > 0 && <div>{below}</div>}
        </div>,
      );
    }
    return elements;
  };
  return rowsAt(0);
}

// Memoised: it takes its own state rather than the set and the selection, and handlers that never change.
const TreeRow = memo(function TreeRow({
  node,
  level,
  isExpanded,
  isSelected,
  onSelect,
  onToggleExpand,
}: VisibleRow & {
  isSelected: boolean;
  onSelect: (selection: Selection) => void;
  onToggleExpand: (id: string) => void;
}) {
  // An API with no path has an empty list of children, every other leaf none.
  const hasChildren = (node.children?.length ?? 0) > 0;

  const handleClick = () => {
    onSelect(selectionOf(node));
    if (hasChildren) {
      onToggleExpand(node.id);
    }
  };

  const handleToggle = (e: React.MouseEvent) => {
    e.stopPropagation();
    onToggleExpand(node.id);
  };

  const getIcon = () => {
    switch (node.type) {
      case "api":
        return isExpanded ? (
          <FolderOpenIcon className="h-4 w-4 text-info-500" />
        ) : (
          <FolderIcon className="h-4 w-4 text-info-500" />
        );
      case "folder":
        return isExpanded ? (
          <FolderOpenIcon className="h-4 w-4 text-yellow-500" />
        ) : (
          <FolderIcon className="h-4 w-4 text-yellow-500" />
        );
      case "endpoint":
        return <DocumentIcon className="h-4 w-4 text-gray-400" />;
    }
  };

  return (
    <div
      className={twMerge(
        "relative flex items-center px-2 py-1 cursor-pointer hover:bg-gray-100 rounded text-sm",
        isSelected && "bg-info-50 hover:bg-info-100",
      )}
      style={{ paddingLeft: `${level * 1.5 + 0.5}rem` }}
    >
      {hasChildren && (
        // Named by its node, with the state in `aria-expanded` rather than in
        // the name: an icon alone left a screen reader saying "button".
        <button
          type="button"
          onClick={handleToggle}
          aria-label={node.name}
          aria-expanded={isExpanded}
          className="relative z-10 p-0.5 hover:bg-gray-200 rounded mr-1"
        >
          {isExpanded ? (
            <ChevronDownIcon className="h-3 w-3" aria-hidden="true" />
          ) : (
            <ChevronRightIcon className="h-3 w-3" aria-hidden="true" />
          )}
        </button>
      )}
      {!hasChildren && <div className="w-5 mr-1" />}

      {/* The button's `after` covers the whole row, so a click anywhere on it selects the node. */}
      <button
        type="button"
        onClick={handleClick}
        className="flex min-w-0 flex-1 items-center space-x-2 text-left after:absolute after:inset-0"
      >
        {getIcon()}
        <span className={twMerge("truncate", isSelected && "font-medium")}>{node.name}</span>
        {node.transactionCount !== undefined && (
          <span className="text-[11px] text-gray-600 font-light ml-auto">{node.transactionCount}</span>
        )}
      </button>
    </div>
  );
});

/**
 * TransactionsExplorerSidebar provides a hierarchical tree view of API endpoints.
 * Features the same clean design as other sidebar components in the Elements namespace.
 */
export function TransactionsExplorerSidebar({
  endpoints,
  selected = null,
  expandedNodes: controlledExpandedNodes,
  onSelect,
  onToggleExpand,
  title = "API Endpoints",
  className,
  ...props
}: TransactionsExplorerSidebarProps) {
  const [ownExpandedNodes, setOwnExpandedNodes] = useState<Set<string>>(new Set());
  const expandedNodes = controlledExpandedNodes ?? ownExpandedNodes;

  // The rows' handlers never change, so they read the props of the last commit from here.
  const latest = useRef({ controlledExpandedNodes, onSelect, onToggleExpand });
  useLayoutEffect(() => {
    latest.current = { controlledExpandedNodes, onSelect, onToggleExpand };
  });

  const handleSelect = useCallback((selection: Selection) => latest.current.onSelect?.(selection), []);

  const handleToggleExpand = useCallback((nodeId: string) => {
    if (!latest.current.controlledExpandedNodes) {
      setOwnExpandedNodes((prev) => {
        const next = new Set(prev);
        if (!next.delete(nodeId)) next.add(nodeId);
        return next;
      });
    }
    latest.current.onToggleExpand?.(nodeId);
  }, []);

  const apiTree = useMemo(() => buildApiTree(endpoints), [endpoints]);

  return (
    <div className={twMerge("bg-white rounded-lg shadow overflow-hidden flex flex-col", className)} {...props}>
      {/* Header - matching FiltersSidebar style */}
      <div className="px-4 py-3 border-b border-gray-200 bg-gray-50">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-medium text-gray-900">{title}</h3>
        </div>
      </div>

      {/* Tree Content */}
      <div className="flex-1 overflow-y-auto p-2">
        {apiTree.length === 0 ? (
          <p className="text-sm text-gray-500 p-4 text-center">No APIs found</p>
        ) : (
          nestRows(visibleRows(apiTree, expandedNodes), ({ node, level, isExpanded }) => (
            <TreeRow
              node={node}
              level={level}
              isExpanded={isExpanded}
              isSelected={selected !== null && sameNode(selected, selectionOf(node))}
              onSelect={handleSelect}
              onToggleExpand={handleToggleExpand}
            />
          ))
        )}
      </div>
    </div>
  );
}

export type { EndpointCount, Selection };
// Export utility functions for external use
export { buildApiTree };
