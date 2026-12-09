import { Component, type ErrorInfo, type ReactNode } from 'react';

interface MapErrorBoundaryProps {
  children: ReactNode;
  fallback: (errorMessage: string | null) => ReactNode;
}

interface MapErrorBoundaryState {
  hasError: boolean;
  errorMessage: string | null;
}

export class MapErrorBoundary extends Component<
  MapErrorBoundaryProps,
  MapErrorBoundaryState
> {
  state: MapErrorBoundaryState = {
    hasError: false,
    errorMessage: null,
  };

  static getDerivedStateFromError(error: Error): MapErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || 'Error al inicializar el motor gráfico WebGL.',
    };
  }

  componentDidCatch(_error: Error, _info: ErrorInfo): void {
    // Error manejado de forma segura mediante Fallback2DMap
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback(this.state.errorMessage);
    }
    return this.props.children;
  }
}
