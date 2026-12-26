import { Badge } from "@msqd/lydia/Components/Badges";
import type { NetworkEndpoint } from "@msqd/lydia/Models/System";
import { healthStatusMap } from "@msqd/lydia/Models/System";
import { lookupStatus } from "./lookupStatus";
import { NetworkNode, NetworkNodeDetail } from "./NetworkNode";

export interface EndpointNodeProps {
  endpoint: NetworkEndpoint;
}

export function EndpointNode({ endpoint }: EndpointNodeProps) {
  const { config, text } = lookupStatus(healthStatusMap, endpoint.health);

  return (
    <NetworkNode
      tone="green"
      title={endpoint.name}
      action={
        config ? (
          <Badge color={config.color} className="text-xs px-1 py-0">
            {endpoint.health}
          </Badge>
        ) : (
          // Held to a width of its own, so that a long text leaves the name its room.
          <Badge color="default" className="max-w-24 shrink-0 text-xs px-1 py-0" title={text}>
            <span className="truncate">{text}</span>
          </Badge>
        )
      }
    >
      <NetworkNodeDetail>{endpoint.url}</NetworkNodeDetail>
    </NetworkNode>
  );
}
