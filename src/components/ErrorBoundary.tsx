import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'Unexpected application error' };
  }

  render() {
    if (!this.state.hasError) return this.props.children;
    let parsedDetail = this.state.message;
    try {
      const obj = JSON.parse(this.state.message);
      if (obj && obj.error) parsedDetail = `${obj.operationType ?? 'operation'} on ${obj.path ?? 'database'}: ${obj.error}`;
    } catch {
      // leave raw message
    }
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="surface-card rounded-3xl p-8 max-w-md w-full text-center">
          <div className="w-12 h-12 rounded-2xl bg-[var(--red)]/15 border border-[var(--red)]/40 text-[var(--red)] flex items-center justify-center mx-auto mb-4">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <h2 className="text-xl font-bold mb-2">Something went wrong</h2>
          <p className="text-sm text-[var(--muted)] mb-6 break-words">{parsedDetail}</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="btn-primary inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" />
            Reload app
          </button>
        </div>
      </div>
    );
  }
}
