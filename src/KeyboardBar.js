import React, { useState } from 'react';
import PropTypes from 'prop-types';

const TIME_FILTER_LABELS = {
  all: '5d',
  '24h': '24h',
  '48h': '48h',
  '72h': '72h',
};

export default function KeyboardBar({
  activeMode,
  hasROI,
  timeFilter,
  onCommand,
  onCycleTimeFilter,
}) {
  const [expanded, setExpanded] = useState(false);

  const items = [
    {
      keyLabel: 'P',
      label: 'Polígono',
      action: 'polygon',
      active: activeMode === 'Polygon',
      disabled: false,
      ariaLabel: 'Desenhar polígono no mapa (tecla P)',
    },
    {
      keyLabel: 'R',
      label: 'Retângulo',
      action: 'rectangle',
      active: activeMode === 'Rectangle',
      disabled: false,
      ariaLabel: 'Desenhar retângulo no mapa (tecla R)',
    },
    {
      keyLabel: 'E',
      label: 'Editar',
      action: 'edit',
      active: activeMode === 'Edit',
      disabled: !hasROI,
      ariaLabel: 'Editar vértices da área desenhada (tecla E)',
    },
    {
      keyLabel: 'X',
      label: 'Limpar',
      action: 'clear',
      active: false,
      disabled: !hasROI,
      ariaLabel: 'Limpar área desenhada (tecla X)',
    },
    {
      keyLabel: 'Esc',
      label: 'Cancelar',
      action: 'cancel',
      active: false,
      disabled: activeMode === 'idle',
      ariaLabel: 'Cancelar desenho ou edição ativa (tecla Esc)',
    },
  ];

  const activePeriodLabel = TIME_FILTER_LABELS[timeFilter] || '5d';

  return (
    <footer className="keyboard-bar" aria-label="Comandos de teclado">
      <button
        type="button"
        className="om-btn keyboard-bar-help-toggle"
        onClick={() => setExpanded(prev => !prev)}
        aria-expanded={expanded}
        aria-controls="keyboard-shortcuts-list"
      >
        <span>Atalhos de teclado</span>
        <span>{expanded ? 'Ocultar' : 'Mostrar'}</span>
      </button>

      <ul
        id="keyboard-shortcuts-list"
        className={`keyboard-bar-list${expanded ? '' : ' keyboard-bar-list--collapsed'}`}
      >
        {items.map(item => (
          <li
            key={item.keyLabel}
            className={`keyboard-bar-item${item.active ? ' keyboard-bar-item--active' : ''}${item.disabled ? ' keyboard-bar-item--disabled' : ''}`}
          >
            <button
              type="button"
              className="keyboard-bar-action"
              onClick={() => onCommand(item.action)}
              disabled={item.disabled}
              aria-pressed={item.active || undefined}
              aria-label={item.ariaLabel}
            >
              <kbd className="om-kbd">{item.keyLabel}</kbd>
              <span>{item.label}</span>
            </button>
          </li>
        ))}

        <li className="keyboard-bar-item">
          <button
            type="button"
            className="keyboard-bar-action"
            onClick={onCycleTimeFilter}
            aria-label={`Alternar período do filtro (atual: ${activePeriodLabel}, teclas 1 a 4)`}
          >
            <kbd className="om-kbd">1</kbd>
            <span aria-hidden="true">-</span>
            <kbd className="om-kbd">4</kbd>
            <span>Período ({activePeriodLabel})</span>
          </button>
        </li>

        <li className="keyboard-bar-item" aria-label="Tecla Tab navega entre controles">
          <kbd className="om-kbd">Tab</kbd>
          <span>Navegar</span>
        </li>
      </ul>
    </footer>
  );
}

KeyboardBar.propTypes = {
  activeMode: PropTypes.oneOf(['idle', 'Polygon', 'Rectangle', 'Edit', 'Drag', 'Remove']).isRequired,
  hasROI: PropTypes.bool.isRequired,
  timeFilter: PropTypes.oneOf(['all', '24h', '48h', '72h']).isRequired,
  onCommand: PropTypes.func.isRequired,
  onCycleTimeFilter: PropTypes.func.isRequired,
};
