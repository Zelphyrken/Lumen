import { Component, type ReactNode } from "react";
import { Workspace } from "./app/workspace/Workspace";
class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? (
      <main style={{ padding: 32 }}>
        <h1>Lumen mengalami kesalahan</h1>
        <p>Muat ulang aplikasi untuk memulihkan workspace.</p>
        <button onClick={() => location.reload()}>Muat ulang</button>
      </main>
    ) : (
      this.props.children
    );
  }
}
export default function App() {
  return (
    <ErrorBoundary>
      <Workspace />
    </ErrorBoundary>
  );
}
