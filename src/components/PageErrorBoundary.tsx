import React from 'react';
import { RefreshCw } from 'lucide-react';
import { isChunkError } from '../utils/lazyPage';

/* If a page still cannot open (offline, or a new version that keeps failing), show a clear way
   out instead of a blank screen. resetKey changes on navigation, so the next tap tries again. */

interface Props {
  resetKey: string;
  children: React.ReactNode;
}

export class PageErrorBoundary extends React.Component<Props, { error: unknown }> {
  state = { error: null as unknown };

  static getDerivedStateFromError(error: unknown) {
    return { error };
  }

  componentDidUpdate(prev: Props) {
    if (prev.resetKey !== this.props.resetKey && this.state.error) this.setState({ error: null });
  }

  render() {
    if (!this.state.error) return this.props.children;
    const update = isChunkError(this.state.error);
    return (
      <div className="page-loading" role="alert" style={{ flexDirection: 'column', gap: 12, textAlign: 'center', padding: 24 }}>
        <strong>{update ? 'ECLAT CONNECT has been updated' : 'This page could not open'}</strong>
        <span>{update ? 'Reload to get the latest version.' : 'Check your connection and try again.'}</span>
        <button
          type="button"
          onClick={() => window.location.reload()}
          style={{ display: 'inline-flex', alignItems: 'center', gap: 8, padding: '10px 18px', borderRadius: 999, border: 0, background: '#BAF80F', color: '#1E1D1B', fontWeight: 700, cursor: 'pointer' }}
        >
          <RefreshCw size={16} aria-hidden="true" /> Reload
        </button>
      </div>
    );
  }
}
