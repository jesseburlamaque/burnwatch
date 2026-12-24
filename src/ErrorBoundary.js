import React from 'react';
import PropTypes from 'prop-types';

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error('Erro inesperado na aplicação:', error, errorInfo);
  }

  handleReload = () => {
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div role="alert" aria-live="assertive" className="error-boundary">
          <h2 className="error-boundary-title">Algo deu errado no BurnWatch</h2>
          <p>Ocorreu um erro inesperado ao renderizar o mapa ou os dados de focos de calor.</p>
          {this.state.error?.message && (
            <p className="error-boundary-details">Detalhes: {this.state.error.message}</p>
          )}
          <button type="button" onClick={this.handleReload} className="om-btn">
            Recarregar página
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}

ErrorBoundary.propTypes = {
  children: PropTypes.node.isRequired,
};

export default ErrorBoundary;
