import { Component, type ReactNode } from 'react';
import { ghostButton, solidButton } from './buttons';
import { Main } from './Main';

interface ErrorBoundaryProps {
  /** The address. Going somewhere else clears the message. */
  path: string;
  children: ReactNode;
}

/** Without this, one error in a page would leave an empty screen. */
export class ErrorBoundary extends Component<ErrorBoundaryProps, { failed: boolean }> {
  override state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  override componentDidUpdate({ path }: ErrorBoundaryProps) {
    if (this.state.failed && path !== this.props.path) this.setState({ failed: false });
  }

  override render() {
    if (!this.state.failed) return this.props.children;
    return (
      <Main className="min-h-screen px-page py-section">
        <h1 className="wide text-[clamp(28px,3.4vw,46px)]">Something went wrong</h1>
        <p className="mt-4 mb-7 max-w-[46ch]">
          This page did not load. Reload it, or start again from the front page.
        </p>
        <div className="flex flex-wrap gap-3">
          <button type="button" className={solidButton} onClick={() => window.location.reload()}>
            Reload the page
          </button>
          {/* A plain link, so that the site starts afresh. */}
          <a href="/" className={ghostButton}>
            Go to the front page
          </a>
        </div>
      </Main>
    );
  }
}
