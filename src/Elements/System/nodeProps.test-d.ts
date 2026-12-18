import type { NetworkEndpoint, NetworkEntrypoint, NetworkProxy } from "@msqd/lydia/Models/System";
import type { EndpointNodeProps } from "./EndpointNode";
import type { EntrypointNodeProps } from "./EntrypointNode";
import type { ProxyNodeProps } from "./ProxyNode";

/**
 * The topology nodes are plain object types, not interfaces: they stay assignable to
 * `Record<string, unknown>` (e.g. as the `data` of a settings panel).
 */
declare const entrypoint: NetworkEntrypoint;
declare const proxy: NetworkProxy;
declare const endpoint: NetworkEndpoint;
declare const entrypointProp: EntrypointNodeProps["entrypoint"];
declare const proxyProp: ProxyNodeProps["proxy"];
declare const endpointProp: EndpointNodeProps["endpoint"];

entrypoint satisfies Record<string, unknown>;
proxy satisfies Record<string, unknown>;
endpoint satisfies Record<string, unknown>;
entrypointProp satisfies Record<string, unknown>;
proxyProp satisfies Record<string, unknown>;
endpointProp satisfies Record<string, unknown>;
