import { Component, type ReactNode } from 'react';
import { tr } from '../lib/i18n';

export default class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(err: any) {
    console.error(err);
  }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="flex min-h-screen items-center justify-center bg-paper p-6">
        <div className="card max-w-md p-8 text-center">
          <h1 className="text-xl font-bold">{tr('common.errorBoundary.title')}</h1>
          <p className="mt-2 text-sm text-ink-soft">{tr('common.errorBoundary.hint')}</p>
          <button className="btn-primary mt-5" onClick={() => window.location.reload()}>{tr('common.errorBoundary.reload')}</button>
        </div>
      </div>
    );
  }
}
