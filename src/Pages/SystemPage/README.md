# SystemPage

A network architecture visualization page that displays a map of the system topology.

## Overview

The SystemPage presents a network diagram showing traffic flow from ingresses through proxies to endpoints, with the circuit breaker status and health status each connection and endpoint carries. It renders the `topology` it is given; fetching and refreshing it is up to the consuming application.

The map holds no circuit breaker state of its own. With `onCircuitBreakerChange(connection, status)`, each connection with a `circuitBreaker` has a picker, which reports a state other than the one shown; the map shows the change once you pass the new `topology`, and stays as it was if you refuse it or it fails. Without the callback, the states are read-only.

A breaker's `failureRate` (in percent) is optional. Only a finite number shows a rate, `0` included. Missing, `null`, `NaN`, blank or any other type (`"12.5"` included) means no rate: the map names the state instead, and `CircuitBreakerStatus` in full mode has no "Failure rate" line. An absent rate is not a measure of zero.

A `health` or breaker `status` the map does not know shows on a grey badge with the received text, or "Unknown" when the value is missing, blank or not a string. A `null` entry in a list of `topology` is skipped.

## Architecture

### SystemPage
The page component in `src/Pages/SystemPage/SystemPage.tsx`. It takes a required `topology` prop and renders it in a `NetworkMap`. The optional `settings`, `storage` and `dependencies` props add a tab each (`SystemSettings`, `SystemStorage`, `SystemDependencies`); a tab whose data is absent is not rendered, and with none of them the page has no tabs. `storage.sampledAt` (ISO 8601 times, keyed like `storage.counts`) shows the age of each count. `selectedTab` / `onSelectTab` (`"topology" | "settings" | "storage" | "dependencies"`) control the selection, which is uncontrolled when omitted. The tabs sit in the header row, right of the title; on narrow screens the tabs become a dropdown (a `<select>`) under it. The tab list and the dropdown are named "System views", and the panel is named after its tab. Every view stays mounted and the unselected ones are `hidden`, so local state ("Show more", expanded settings) survives a tab switch.

### Elements/System Components
Network visualization components are organized in the `src/Elements/System/` namespace:

#### NetworkMap
A directed acyclic graph (DAG) visualization that displays the system architecture in a left-to-right flow:
- **Entrypoints**: Entry points with service names, ports, and paths
- **Proxies**: Middleware components with implementation details
- **Endpoints**: Backend services with health status
- **Edges**: Visible connections with circuit breaker status

#### Node Components

**EntrypointNode** - Compact entrypoint display:
- Service name (e.g., "payments")
- Port number badge
- API path pattern

**ProxyNode** - Compact proxy information:
- Proxy name
- Implementation type (HARP/Envoy)

**EndpointNode** - Compact endpoint details:
- Service name
- URL/address
- Health status badge

**CircuitBreakerStatus** - Circuit breaker visualization with two modes:
- **Full mode**: Status indicators, descriptions, failure rates
- **Compact mode**: Icon and failure rate for edge display, or the state's name when there is no rate

**NetworkEdges** - SVG-based connection visualization:
- Curved lines with arrow heads
- Circuit breaker indicators on connections with a `circuitBreaker`, read-only without `onCircuitBreakerChange`
- Proper DAG layout positioning

## Features

- **Circuit breaker status**: status and, when given, failure rate on each proxy-endpoint connection
- **Service health**: visual health indicators for all endpoints
- **Network topology**: clear visualization of traffic flow
- **Responsive design**: adapts to different screen sizes

## Usage

Every example needs a `NetworkTopology`: the entrypoints, proxies and endpoints, and the connections between them.

```tsx
import { SystemPage } from "@msqd/lydia/Pages/SystemPage";
import { NetworkMap, type NetworkTopology } from "@msqd/lydia/Elements/System";

const topology: NetworkTopology = {
  entrypoints: [{ id: "ep-payments", name: "payments", port: 8080, path: "/api/payments" }],
  proxies: [{ id: "proxy-api", name: "API Gateway", implementation: "harp" }],
  endpoints: [{ id: "svc-payments", name: "Payment Service", url: "payments-svc:8080", health: "healthy" }],
  connections: [
    { from: "ep-payments", to: "proxy-api", type: "entrypoint-proxy" },
    {
      from: "proxy-api",
      to: "svc-payments",
      type: "proxy-endpoint",
      circuitBreaker: { status: "closed", failureRate: 1.2 },
    },
  ],
};

function App() {
  return <SystemPage topology={topology} />;
}

// Using the map on its own
function CustomSystemView() {
  return <NetworkMap topology={topology} />;
}

// Changing circuit breaker states: `requestChange` is yours, and `refresh` passes the new topology
function EditableSystemView() {
  return (
    <SystemPage
      topology={topology}
      onCircuitBreakerChange={(connection, status) => requestChange(connection, status).then(refresh, showError)}
    />
  );
}
```

With the other views, the selection is controlled by the consumer:

```tsx
const [tab, setTab] = useState<SystemTab>("topology");

<SystemPage
  topology={topology}
  settings={settings}
  storage={{ backend: "PostgreSQL", url, counts: { transactions: 12 } }}
  dependencies={[{ name: "httpx", version: "0.28.1" }]}
  selectedTab={tab}
  onSelectTab={setTab}
/>;
```

Individual nodes take one item of the topology:

```tsx
import { EntrypointNode } from "@msqd/lydia/Elements/System";

function CustomEntrypoint() {
  return <EntrypointNode entrypoint={{ id: "ep-1", name: "payments", port: 8080, path: "/api/payments" }} />;
}
```

## Testing

Run the tests with:
```bash
pnpm test src/Pages/SystemPage/ src/Elements/System/
```

## Storybook

Interactive documentation is built from the stories:
- Pages/SystemPage (one story per tab)
- Elements/System/NetworkMap
- Elements/System/CircuitBreakerStatus

Build it with:
```bash
pnpm storybook
```
