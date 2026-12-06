import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ToolErrorBoundaryProps {
  toolName: string;
  children: ReactNode;
}

interface ToolErrorBoundaryState {
  hasError: boolean;
}

/** Isolate a tool crash so the toolbox shell and other tools remain available. */
export class ToolErrorBoundary extends Component<
  ToolErrorBoundaryProps,
  ToolErrorBoundaryState
> {
  state: ToolErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ToolErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    console.error(`[Toolbox] ${this.props.toolName} crashed`, error, errorInfo);
  }

  private handleRetry = (): void => {
    this.setState({ hasError: false });
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-0 flex-1 items-center justify-center p-6">
          <section className="glass-panel w-full max-w-lg rounded-2xl p-6 text-center" role="alert">
            <h2 className="text-base font-semibold text-[var(--text-primary)]">
              {this.props.toolName}暂时无法正常运行
            </h2>
            <p className="mt-2 text-sm leading-6 text-[var(--text-secondary)]">
              该工具发生了运行错误。其他工具和工具箱导航仍可继续使用。
            </p>
            <button type="button" onClick={this.handleRetry} className="glass-button glass-button-primary mt-5 px-4 py-2 text-sm">
              重新加载工具
            </button>
          </section>
        </div>
      );
    }

    return this.props.children;
  }
}
