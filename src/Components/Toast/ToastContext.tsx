import type { ReactNode } from "react";
import { createContext, useCallback, useContext, useMemo, useRef, useState } from "react";
import { resolveDuration } from "./duration";
import type { ToastPosition, ToastType } from "./Toast";
import { Toast } from "./Toast";
import { ToastContainer } from "./ToastContainer";

export interface ToastItem {
  id: string;
  type: ToastType;
  title: string;
  message?: string;
  duration?: number;
  show: boolean;
  /**
   * Called once when the toast closes: by its timer, its close button, Escape, `removeToast` or
   * `updateToast(id, { show: false })`. Not called for a toast dropped by `maxToasts`, cleared by
   * `clearAllToasts()` or unmounted with its provider, even while the toast is leaving.
   */
  onClose?: () => void;
}

interface ToastContextValue {
  toasts: ToastItem[];
  addToast: (toast: Omit<ToastItem, "id" | "show">) => string;
  updateToast: (id: string, toast: Partial<Omit<ToastItem, "id">>) => void;
  removeToast: (id: string) => void;
  clearAllToasts: () => void;
}

const ToastContext = createContext<ToastContextValue | undefined>(undefined);

export interface ToastProviderProps {
  children: ReactNode;
  defaultDuration?: number;
  maxToasts?: number;
  position?: ToastPosition;
}

/**
 * Provider component that manages toast notifications.
 * Use with the useToast hook to add, remove, and manage toasts.
 *
 * @example
 * ```tsx
 * // In your app root component:
 * <ToastProvider>
 *   <App />
 * </ToastProvider>
 *
 * // In any component:
 * const { addToast } = useToast();
 *
 * // Show a success notification
 * addToast({
 *   type: "success",
 *   title: "Success!",
 *   message: "Operation completed successfully",
 * });
 * ```
 *
 * Providers nest: an inner one adds nothing, its toasts show in the outermost provider's container and its
 * `defaultDuration`, `maxToasts` and `position` are ignored.
 */
export function ToastProvider(props: ToastProviderProps) {
  // One "Notifications" landmark per page: a provider nested in another reuses the outer one's container and
  // context, and its own options are ignored
  if (useContext(ToastContext) !== undefined) return props.children;

  return <RootToastProvider {...props} />;
}

function RootToastProvider({ children, defaultDuration, maxToasts = 5, position = "top-right" }: ToastProviderProps) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  // The list as of the latest change, which `toasts` only shows at the next render. Every change goes through
  // `commit`, so no side effect has to live in a state updater, which React may run late or twice
  const latestToasts = useRef(toasts);
  const commit = useCallback((change: (current: ToastItem[]) => ToastItem[]) => {
    latestToasts.current = change(latestToasts.current);
    setToasts(latestToasts.current);
  }, []);

  const fallbackDuration = resolveDuration(defaultDuration);

  // Add a new toast
  const addToast = useCallback(
    (toast: Omit<ToastItem, "id" | "show">) => {
      // Generate a unique ID based on timestamp
      const id = `toast-${Date.now()}-${Math.floor(Math.random() * 10000)}`;

      commit((prevToasts) => {
        const newToast = { ...toast, id, show: true, duration: resolveDuration(toast.duration, fallbackDuration) };
        const next = [...prevToasts, newToast];

        // Over the limit, drop the oldest toast that would have expired anyway: a persistent one stays
        const droppable = prevToasts.findIndex((t) => t.duration !== 0);
        return next.length > maxToasts && droppable !== -1 ? next.filter((_, index) => index !== droppable) : next;
      });

      return id;
    },
    [commit, fallbackDuration, maxToasts],
  );

  // Update an existing toast
  const updateToast = useCallback(
    (id: string, toast: Partial<Omit<ToastItem, "id">>) => {
      // Only a change that names the duration touches it. Consumer data can hold no object at all
      const change =
        typeof toast === "object" && toast !== null && "duration" in toast
          ? { ...toast, duration: resolveDuration(toast.duration, fallbackDuration) }
          : toast;
      commit((prevToasts) => prevToasts.map((t) => (t.id === id ? { ...t, ...change } : t)));
    },
    [commit, fallbackDuration],
  );

  // Remove a toast
  const removeToast = useCallback(
    (id: string) => {
      const removed = latestToasts.current.find((t) => t.id === id);
      if (!removed) return;

      // Removed first: an `onClose` that removes the same toast again finds nothing
      commit((prevToasts) => prevToasts.filter((t) => t.id !== id));
      removed.onClose?.();
    },
    [commit],
  );

  // Clear all toasts
  const clearAllToasts = useCallback(() => {
    commit(() => []);
  }, [commit]);

  // Determine if we need to reverse the stack based on position
  const isBottomPosition = position.startsWith("bottom");

  // Create a copy of the toasts array to avoid modifying the original
  const orderedToasts = [...toasts];

  // If bottom position, reverse the order so new toasts appear at the bottom
  if (isBottomPosition) {
    orderedToasts.reverse();
  }

  const value = useMemo(
    () => ({ toasts, addToast, updateToast, removeToast, clearAllToasts }),
    [toasts, addToast, updateToast, removeToast, clearAllToasts],
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      <ToastContainer position={position}>
        {orderedToasts.map((toast) => (
          <Toast
            key={toast.id}
            id={toast.id}
            type={toast.type}
            title={toast.title}
            message={toast.message}
            duration={toast.duration}
            show={toast.show}
            onClose={removeToast}
            className="pointer-events-auto"
          />
        ))}
      </ToastContainer>
    </ToastContext.Provider>
  );
}

/**
 * Hook to access the toast context.
 * Returns methods for adding, removing, and managing toasts.
 *
 * @returns ToastContextValue
 */
export function useToast() {
  const context = useContext(ToastContext);

  if (context === undefined) {
    throw new Error("useToast must be used within a ToastProvider");
  }

  return context;
}

type ToastOptions = Omit<ToastItem, "id" | "show" | "type" | "title" | "message">;

function useTypedToast(type: ToastType) {
  const { addToast } = useToast();

  return useCallback(
    (title: string, message?: string, options?: ToastOptions) => addToast({ type, title, message, ...options }),
    [addToast, type],
  );
}

// Convenience hooks for different toast types

/**
 * Hook to show success toasts.
 *
 * @example
 * ```tsx
 * const success = useSuccessToast();
 *
 * // Show a success toast
 * success("Operation successful", "Your changes have been saved");
 * ```
 */
export function useSuccessToast() {
  return useTypedToast("success");
}

/**
 * Hook to show error toasts.
 *
 * @example
 * ```tsx
 * const error = useErrorToast();
 *
 * // Show an error toast
 * error("Error", "Something went wrong");
 * ```
 */
export function useErrorToast() {
  return useTypedToast("error");
}

/**
 * Hook to show warning toasts.
 *
 * @example
 * ```tsx
 * const warning = useWarningToast();
 *
 * // Show a warning toast
 * warning("Warning", "This action cannot be undone");
 * ```
 */
export function useWarningToast() {
  return useTypedToast("warning");
}

/**
 * Hook to show info toasts.
 *
 * @example
 * ```tsx
 * const info = useInfoToast();
 *
 * // Show an info toast
 * info("Information", "Your session will expire in 5 minutes");
 * ```
 */
export function useInfoToast() {
  return useTypedToast("info");
}
