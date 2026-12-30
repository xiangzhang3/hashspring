'use client';

import { Component, type ReactNode } from 'react';

// A failed client widget must not replace the article with the route error page.
export class OptionalPanel extends Component<{ name: string; children: ReactNode }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(error: Error) {
    console.error('[optional-panel]', this.props.name, error.name, location.pathname);
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}
