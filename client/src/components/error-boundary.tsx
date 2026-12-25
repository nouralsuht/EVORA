import {
  Component,
  useState,
  type ComponentType,
  type ReactNode,
} from 'react';

export interface ErrorFallbackProps {
  error: Error;
  resetError: () => void;
}

interface ErrorBoundaryProps {
  children: ReactNode;
  FallbackComponent?: ComponentType<ErrorFallbackProps>;
  /** Changing this clears a caught error. Pass the route to recover on navigation. */
  resetKey?: unknown;
}

function toError(value: unknown): Error {
  if (value instanceof Error) {
    return value;
  }
  if (typeof value === 'string') {
    return new Error(value);
  }
  try {
    return new Error(JSON.stringify(value));
  } catch {
    return new Error(String(value));
  }
}

function DefaultFallback({ error, resetError }: ErrorFallbackProps) {
  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-gray-50 p-6">
      <div className="max-w-lg w-full text-center">
        <h1 className="text-xl font-semibold text-gray-900">
          Something went wrong
        </h1>
        <p className="mt-2 text-sm text-gray-600">
          This part of the app hit an error. The rest of the app is still
          running.
        </p>
        {/* Dev only: messages can carry API responses and other internals. */}
        {import.meta.env.DEV ? (
          <pre className="mt-4 overflow-x-auto rounded bg-gray-100 p-3 text-left text-xs text-gray-800">
            {error.message || String(error)}
          </pre>
        ) : null}
        <button
          type="button"
          onClick={resetError}
          className="mt-4 rounded bg-gray-900 px-4 py-2 text-sm text-white hover:bg-gray-700"
        >
          Try again
        </button>
      </div>
    </div>
  );
}

interface RenderErrorCatcherProps {
  children: ReactNode;
  resetKey: unknown;
  renderFallback: (error: Error) => ReactNode;
}

interface RenderErrorCatcherState {
  error: Error | null;
  resetKey: unknown;
}

// React needs a class to catch descendant render errors. The root logs them.
class RenderErrorCatcher extends Component<RenderErrorCatcherProps, RenderErrorCatcherState> {
  state: RenderErrorCatcherState = { error: null, resetKey: this.props.resetKey };

  static getDerivedStateFromError(error: unknown): Pick<RenderErrorCatcherState, 'error'> {
    return { error: toError(error) };
  }

  static getDerivedStateFromProps(props: RenderErrorCatcherProps, state: RenderErrorCatcherState): RenderErrorCatcherState | null {
    return Object.is(props.resetKey, state.resetKey)
      ? null
      : { error: null, resetKey: props.resetKey };
  }

  render(): ReactNode {
    const { error } = this.state;
    return error ? this.props.renderFallback(error) : this.props.children;
  }
}

export function ErrorBoundary({ children, FallbackComponent = DefaultFallback, resetKey }: ErrorBoundaryProps) {
  const [attempt, setAttempt] = useState(0);

  return (
    <RenderErrorCatcher
      key={attempt}
      resetKey={resetKey}
      renderFallback={(error) => (
        <FallbackComponent error={error} resetError={() => setAttempt((n) => n + 1)} />
      )}
    >
      {children}
    </RenderErrorCatcher>
  );
}
