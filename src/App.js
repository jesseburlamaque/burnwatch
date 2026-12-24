import React, { useState, useCallback, useMemo, useEffect } from 'react';
import { MapContainer, TileLayer, LayersControl } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import './App.css';

import { useFireData } from './useFireData';
import { filterByTime } from './geoUtils';
import { SENSOR_TYPES, sensorColors } from './mapConfig';
import { resolveKeyboardAction } from './keyboardShortcuts';
import ROIDrawControl from './ROIDrawControl';
import SensorMarkers from './SensorMarkers';
import TimeFilter from './TimeFilter';
import KeyboardBar from './KeyboardBar';

const { Overlay } = LayersControl;

const INITIAL_CENTER = [-14.2, -51.9];
const INITIAL_ZOOM = 4;
const TIME_FILTER_ORDER = ['all', '24h', '48h', '72h'];

function App() {
  const [roi, setRoi] = useState(null);
  const [timeFilter, setTimeFilter] = useState('all');
  const [activeMode, setActiveMode] = useState('idle');
  const [command, setCommand] = useState(null);

  const { fireData, loading, error, sensorErrors } = useFireData(roi);

  const visibleCount = useMemo(
    () => filterByTime(fireData, timeFilter).length,
    [fireData, timeFilter]
  );

  const issueCommand = useCallback(type => {
    if (type === 'clear') {
      setRoi(null);
    }
    setCommand(prev => ({ type, id: (prev ? prev.id : 0) + 1 }));
  }, []);

  const handleROIChange = useCallback(nextROI => {
    setRoi(nextROI);
  }, []);

  const handleModeChange = useCallback(nextMode => {
    setActiveMode(nextMode);
  }, []);

  const handleCycleTimeFilter = useCallback(() => {
    setTimeFilter(prev => {
      const idx = TIME_FILTER_ORDER.indexOf(prev);
      return TIME_FILTER_ORDER[(idx + 1) % TIME_FILTER_ORDER.length];
    });
  }, []);

  useEffect(() => {
    const handleKeyDown = event => {
      const action = resolveKeyboardAction(event, {
        hasROI: Boolean(roi),
        activeMode,
      });
      if (!action) return;

      event.preventDefault();
      event.stopPropagation();

      if (action.type === 'command') {
        issueCommand(action.command);
      } else if (action.type === 'timeFilter') {
        setTimeFilter(action.value);
        if (document.activeElement?.name === 'timeFilter') {
          const targetRadio = document.querySelector(
            `input[name="timeFilter"][value="${action.value}"]`
          );
          if (targetRadio) targetRadio.focus();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [activeMode, issueCommand, roi]);

  let statusDotClass = 'status-dot';
  let statusText = 'Desenhe um polígono (P) ou retângulo (R) no mapa para consultar os focos de calor.';

  if (roi && loading) {
    statusDotClass = 'status-dot status-dot--loading';
    statusText = 'Buscando focos de calor na área selecionada...';
  } else if (roi && error) {
    statusDotClass = 'status-dot status-dot--error';
    statusText = 'Ajuste ou redesenhe a área no mapa para tentar novamente.';
  } else if (roi) {
    statusDotClass = 'status-dot status-dot--active';
    statusText =
      visibleCount > 0
        ? `${visibleCount} foco(s) exibido(s) na área selecionada.`
        : 'Nenhum foco de calor detectado nessa área para o período filtrado.';
  }

  return (
    <div className="app-shell">
      <a href="#burnwatch-map" className="skip-link">
        Pular para o mapa
      </a>

      <header className="app-header">
        <div className="app-brand">
          <h1 className="app-title">BurnWatch</h1>
          <span className="app-badge" aria-label="Dados em tempo quase real da NASA FIRMS">
            FIRMS NRT
          </span>
        </div>

        <div className="app-header-actions" role="toolbar" aria-label="Ferramentas da área de interesse">
          <button
            type="button"
            className={`om-btn${activeMode === 'Polygon' ? ' om-btn--active' : ''}`}
            onClick={() => issueCommand('polygon')}
            aria-pressed={activeMode === 'Polygon'}
            aria-label="Desenhar polígono no mapa (tecla P)"
          >
            <kbd className="om-kbd" aria-hidden="true">P</kbd>
            <span>Polígono</span>
          </button>

          <button
            type="button"
            className={`om-btn${activeMode === 'Rectangle' ? ' om-btn--active' : ''}`}
            onClick={() => issueCommand('rectangle')}
            aria-pressed={activeMode === 'Rectangle'}
            aria-label="Desenhar retângulo no mapa (tecla R)"
          >
            <kbd className="om-kbd" aria-hidden="true">R</kbd>
            <span>Retângulo</span>
          </button>

          {roi && (
            <button
              type="button"
              className="om-btn om-btn--danger"
              onClick={() => issueCommand('clear')}
              aria-label="Limpar área desenhada (tecla X)"
            >
              <kbd className="om-kbd" aria-hidden="true">X</kbd>
              <span>Limpar área</span>
            </button>
          )}
        </div>
      </header>

      <section className="app-toolbar" aria-label="Status da consulta e filtro temporal">
        <div
          className={`status-pill${roi ? ' status-pill--active' : ''}`}
          role="status"
          aria-live="polite"
        >
          <span className={statusDotClass} aria-hidden="true" />
          <span>{statusText}</span>
        </div>

        <TimeFilter timeFilter={timeFilter} setTimeFilter={setTimeFilter} />
      </section>

      {(error || sensorErrors.length > 0) && (
        <div className="alert-stack">
          {error && (
            <div role="alert" aria-live="assertive" className="om-alert om-alert--error">
              Erro ao carregar os focos de calor: {error.message}
            </div>
          )}

          {sensorErrors.length > 0 && (
            <div role="status" aria-live="polite" className="om-alert om-alert--warning">
              Dados parciais: sem dados de {sensorErrors.join(', ')}.
            </div>
          )}
        </div>
      )}

      <main
        id="burnwatch-map"
        className="map-main"
        tabIndex={-1}
        aria-label="Mapa interativo de focos de calor"
      >
        {loading && (
          <div role="status" aria-live="polite" className="map-loading-pill">
            Carregando focos de calor...
          </div>
        )}

        <MapContainer
          center={INITIAL_CENTER}
          zoom={INITIAL_ZOOM}
          worldCopyJump
          className="map-container"
        >
          <ROIDrawControl
            onROIChange={handleROIChange}
            onModeChange={handleModeChange}
            command={command}
          />

          <TileLayer
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            attribution="© OpenStreetMap contributors"
          />

          <LayersControl position="topright">
            {SENSOR_TYPES.map(sensorType => (
              <Overlay
                key={sensorType}
                checked
                name={`<span style="display:inline-block;width:10px;height:10px;border-radius:50%;background:${sensorColors[sensorType]};border:1px solid rgba(17,24,39,0.55);vertical-align:middle;margin-right:6px;"></span> ${sensorType}`}
              >
                <SensorMarkers data={fireData} sensorName={sensorType} timeFilter={timeFilter} />
              </Overlay>
            ))}
          </LayersControl>
        </MapContainer>
      </main>

      <KeyboardBar
        activeMode={activeMode}
        hasROI={Boolean(roi)}
        timeFilter={timeFilter}
        onCommand={issueCommand}
        onCycleTimeFilter={handleCycleTimeFilter}
      />
    </div>
  );
}

export default App;
