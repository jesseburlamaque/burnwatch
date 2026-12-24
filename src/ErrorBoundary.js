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
        <div
          role="alert"
          style={{
            padding: '2rem',
            maxWidth: '560px',
            margin: '3rem auto',
            borderRadius: '8px',
            backgroundColor: '#fef2f2',
            border: '1px solid #fecaca',
            color: '#991b1b',
            fontFamily: 'sans-serif',
          }}
        >
          <h2 style={{ marginTop: 0 }}>Algo deu errado no BurnWatch</h2>
          <p>Ocorreu um erro inesperado ao renderizar o mapa ou os dados de focos de calor.</p>
          {this.state.error?.message && (
            <p style={{ fontSize: '0.9rem', color: '#7f1d1d' }}>
              Detalhes: {this.state.error.message}
            </p>
          )}
          <button
            type="button"
            onClick={this.handleReload}
            style={{
              padding: '8px 16px',
              borderRadius: '6px',
              border: 'none',
              backgroundColor: '#991b1b',
              color: '#fff',
              cursor: 'pointer',
              fontWeight: 'bold',
            }}
          >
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
