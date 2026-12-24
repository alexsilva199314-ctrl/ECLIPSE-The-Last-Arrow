import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  public state: ErrorBoundaryState = { hasError: false };

  public static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  public componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Unhandled UI error:', error, info);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#07090f] px-6 text-center text-[#ece4d2]">
          <h2 className="font-display text-xl tracking-[0.22em] uppercase text-[#e6c373] mb-3">
            ECLIPSE
          </h2>
          <p className="text-sm text-[#bfb6a4] max-w-md mb-6">
            Ocorreu um erro inesperado na interface. Recarregue para continuar sua jornada.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="px-6 py-2.5 font-display text-xs tracking-[0.22em] uppercase border border-[#e6c373]/78 bg-[#121722] text-[#faf1dd] hover:bg-[#e6c373]/20 cursor-pointer"
          >
            Recarregar
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
