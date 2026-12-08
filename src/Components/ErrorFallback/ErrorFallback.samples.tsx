import { Component, type ComponentType, type ReactNode } from "react";

interface BoundaryProps {
  FallbackComponent: ComponentType<{ error: unknown; resetErrorBoundary: () => void }>;
  children: ReactNode;
}

interface BoundaryState {
  caught: { error: unknown } | null;
}

/**
 * The smallest boundary honouring `react-error-boundary`'s `FallbackComponent` contract, so that the stories and tests
 * need no dependency on it.
 */
export class SampleErrorBoundary extends Component<BoundaryProps, BoundaryState> {
  override state: BoundaryState = { caught: null };

  static getDerivedStateFromError(error: unknown): BoundaryState {
    return { caught: { error } };
  }

  resetErrorBoundary = () => this.setState({ caught: null });

  override render() {
    const { FallbackComponent, children } = this.props;
    return this.state.caught ? (
      <FallbackComponent error={this.state.caught.error} resetErrorBoundary={this.resetErrorBoundary} />
    ) : (
      children
    );
  }
}

export const Bomb = ({ message = "Boom: cannot read properties of undefined" }: { message?: string }): never => {
  throw new Error(message);
};
