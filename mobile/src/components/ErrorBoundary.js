import React from 'react';

import { RecoveryScreen } from '../screens/RecoveryScreen';
import { recordCrashEntry } from '../utils/crashLog';
import { logger } from '../utils/logger';

export class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    const name = error?.name || 'Error';
    const code = error?.code || 'RENDER_CRASH';
    const hasStack = Boolean(errorInfo?.componentStack);
    recordCrashEntry({
      module: this.props.moduleName || 'RenderTree',
      name,
      code,
      stack: error?.stack || '',
      componentStack: errorInfo?.componentStack || '',
    });
    logger.error('ErrorBoundary', { event: 'render_crash', name, code, hasStack });
    if (typeof this.props.onError === 'function') {
      this.props.onError(error, errorInfo);
    }
  }

  handleReset = () => {
    this.setState({ hasError: false, error: null });
    if (typeof this.props.onReset === 'function') {
      this.props.onReset();
    }
  };

  render() {
    if (this.state.hasError) {
      return (
        <RecoveryScreen
          error={this.state.error}
          onRetry={this.handleReset}
          onSwitchSmallerModel={this.props.onSwitchSmallerModel}
          onLowerContext={this.props.onLowerContext}
          onVerifySha256={this.props.onVerifySha256}
          activeModelName={this.props.activeModelName}
          contextLength={this.props.contextLength}
        />
      );
    }
    return this.props.children;
  }
}
