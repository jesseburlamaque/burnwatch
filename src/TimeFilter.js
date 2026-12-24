import React from 'react';
import PropTypes from 'prop-types';

const TIME_OPTIONS = [
  { value: 'all', label: '5 dias', fullLabel: 'Todos os focos dos últimos 5 dias', keyHint: '1' },
  { value: '24h', label: '24h', fullLabel: 'Focos das últimas 24 horas', keyHint: '2' },
  { value: '48h', label: '48h', fullLabel: 'Focos das últimas 48 horas', keyHint: '3' },
  { value: '72h', label: '72h', fullLabel: 'Focos das últimas 72 horas', keyHint: '4' },
];

export default function TimeFilter({ timeFilter, setTimeFilter }) {
  return (
    <fieldset className="time-filter">
      <legend className="time-filter-legend">Período:</legend>
      <div className="time-filter-options" role="radiogroup" aria-label="Filtrar focos por período">
        {TIME_OPTIONS.map(opt => {
          const isChecked = timeFilter === opt.value;
          return (
            <label
              key={opt.value}
              className={`time-filter-option${isChecked ? ' time-filter-option--checked' : ''}`}
              title={`${opt.fullLabel} (atalho: ${opt.keyHint})`}
            >
              <input
                type="radio"
                name="timeFilter"
                value={opt.value}
                checked={isChecked}
                onChange={e => setTimeFilter(e.target.value)}
                className="time-filter-input"
                aria-label={opt.fullLabel}
              />
              <kbd className="om-kbd" aria-hidden="true">{opt.keyHint}</kbd>
              <span>{opt.label}</span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

TimeFilter.propTypes = {
  timeFilter: PropTypes.oneOf(['all', '24h', '48h', '72h']).isRequired,
  setTimeFilter: PropTypes.func.isRequired,
};
