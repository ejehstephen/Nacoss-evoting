import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || 'An unexpected rendering error occurred.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Portal ErrorBoundary caught:', error, info);
  }

  handleReset = () => {
    try {
      sessionStorage.removeItem('nacoss_voting_session_v1');
    } catch {
      // Ignore storage errors
    }
    window.location.href = '/';
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#F8F9FA] p-4">
          <div className="w-full max-w-md rounded-xl border border-[#E2E8F0] bg-white p-6">
            <div className="flex items-start gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-red-50 text-red-600">
                <AlertTriangle className="h-5 w-5" />
              </div>
              <div>
                <h1 className="font-display text-lg font-bold text-[#0F172A]">
                  Something went wrong
                </h1>
                <p className="mt-1 font-mono-tabular text-xs text-red-700">
                  {this.state.message}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={this.handleReset}
              className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#1B7A28] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#156120]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reload Portal Home
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

