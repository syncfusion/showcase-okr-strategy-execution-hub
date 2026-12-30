import { Component, type ReactNode } from 'react';
import { ButtonComponent } from '@syncfusion/ej2-react-buttons';

/** Without this, one unexpected error removes the whole app and leaves an empty page. Saved edits are kept. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    if (!this.state.failed) return this.props.children;
    return <div className="app-empty" role="alert"><h1>Something went wrong</h1><p>Your saved changes are kept.</p><ButtonComponent isPrimary onClick={() => location.reload()}>Reload</ButtonComponent></div>;
  }
}
