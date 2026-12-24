# Toast Component

A lightweight, customizable toast notification system for React applications.

## Features

- 🎨 Four notification types: success, error, warning, info
- ⏱️ Auto-dismiss with customizable duration
- 📱 Responsive design with proper text wrapping
- 🧠 Context-based state management
- 📍 Customizable position (top/bottom, left/right/center)
- 🎬 Smooth enter/exit animations
- ♿ Accessible design: a "Notifications" landmark, Alt+T to reach the toasts, Escape to dismiss
- 🔢 Stack management (limit number of visible toasts; persistent toasts are never dropped)

## Installation

No additional dependencies required beyond the core Lydia components.

## Basic Usage

Wrap your application with the `ToastProvider` component:

```tsx
// In your app root component
import { ToastProvider } from "@msqd/lydia/Components/Toast";

function App() {
  return (
    <ToastProvider>
      <YourApp />
    </ToastProvider>
  );
}
```

Use the `useToast` hook to show notifications:

```tsx
import { useToast } from "@msqd/lydia/Components/Toast";

function MyComponent() {
  const { addToast } = useToast();
  
  const handleClick = () => {
    addToast({
      type: "success",
      title: "Operation successful",
      message: "Your changes have been saved.",
    });
  };
  
  return <button onClick={handleClick}>Save</button>;
}
```

## Type-Specific Hooks

For convenience, there are specific hooks for each toast type:

```tsx
import { 
  useSuccessToast, 
  useErrorToast, 
  useWarningToast, 
  useInfoToast 
} from "@msqd/lydia/Components/Toast";

function MyComponent() {
  const showSuccess = useSuccessToast();
  const showError = useErrorToast();
  const showWarning = useWarningToast();
  const showInfo = useInfoToast();
  
  return (
    <div>
      <button onClick={() => showSuccess("Success!", "Operation completed")}>
        Show Success
      </button>
      
      <button onClick={() => showError("Error", "Something went wrong")}>
        Show Error
      </button>
      
      <button onClick={() => showWarning("Warning", "This action cannot be undone")}>
        Show Warning
      </button>
      
      <button onClick={() => showInfo("Info", "Your session expires in 5 minutes")}>
        Show Info
      </button>
    </div>
  );
}
```

## Toast Provider Options

You can customize the toast provider with the following props:

```tsx
<ToastProvider
  // The default duration for toasts in milliseconds (default: 5000), see "Duration"
  defaultDuration={3000}
  
  // Maximum number of toasts to show at once (default: 5). Past it the oldest auto-dismissing
  // toast is dropped; a persistent one (duration 0) never is, so the stack can exceed the limit
  maxToasts={3}
  
  // Position of the toast container (default: "top-right")
  position="bottom-left"
>
  <YourApp />
</ToastProvider>
```

## Toast Options

Each toast notification can be customized with the following options:

```tsx
addToast({
  // Required fields
  type: "success", // "success" | "error" | "warning" | "info"
  title: "Success!", // Main toast message
  
  // Optional fields
  message: "Your changes have been saved.", // Additional details
  duration: 3000, // Override default duration in milliseconds (0 for no auto-dismiss), see "Duration"
  onClose: () => console.log("Toast closed"), // Called when the toast closes, see below
});
```

`onClose` is called once when the toast closes: by its timer, its close button, Escape, `removeToast` or
`updateToast(id, { show: false })`. It is not called for a toast dropped by `maxToasts`, cleared by
`clearAllToasts()` or unmounted with its provider, even while the toast is leaving.

## Duration

A `duration` is a number of milliseconds from 0 to 2147483647, the longest delay a timer holds. 0 means persistent: the
toast stays until it is dismissed. For a toast that stays, use 0, not `Infinity`.

Anything else is invalid: missing, `null`, `NaN`, a negative number, `Infinity`, a larger number, or a non-number,
numeric strings such as `"3000"` included. An invalid value is replaced:

- on a toast added or updated through the provider, by the provider's `defaultDuration`;
- on the provider's `defaultDuration`, and on a `<Toast>` used alone, by 5000.

`updateToast` changes the duration only when the change has a `duration` key. A new value restarts the timer for its
full length; the same value leaves the running timer alone.

## Advanced Usage

### Managing Toasts Programmatically

```tsx
const { addToast, removeToast, clearAllToasts } = useToast();

// Add a toast and store its ID
const toastId = addToast({
  type: "info",
  title: "Processing...",
  duration: 0, // Don't auto-dismiss
});

// Later, remove the specific toast
removeToast(toastId);

// Or clear all toasts at once
clearAllToasts();
```

### Nested Providers

A `ToastProvider` inside another one adds nothing: it reuses the outer provider's context and container, so the page keeps a single "Notifications" landmark. Toasts added from the inner one show in the outer container, and the inner provider's `defaultDuration`, `maxToasts` and `position` are ignored. Sibling providers stay independent, each with its own container.

### Custom Positioning

```tsx
<ToastProvider position="bottom-center">
  <YourApp />
</ToastProvider>
```

Available positions:
- `top-right` (default)
- `top-left`
- `top-center`
- `bottom-right`
- `bottom-left`
- `bottom-center`

## Keyboard

The toast container is a `region` labelled "Notifications", so landmark navigation reaches it. **Alt+T** moves focus
from anywhere in the page to the close button of the first toast; **Escape**, with focus inside a toast, dismisses it
with its leave animation. A message that is too long wraps, and a stack taller than the screen scrolls.
