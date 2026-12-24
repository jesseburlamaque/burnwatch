import React, { useState, useCallback, useMemo } from 'react';
import { MapContainer, TileLayer, LayersControl } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';

import { useFireData } from './useFireData';
import { filterByTime } from './geoUtils';
import { SENSOR_TYPES, sensorColors } from './mapConfig';
import ROIDrawControl from './ROIDrawControl';
import SensorMarkers from './SensorMarkers';
import TimeFilter from './TimeFilter';

const { BaseLayer, Overlay } = LayersControl;

const INITIAL_CENTER = [-14.2, -51.9];
const INITIAL_ZOOM = 4;

function App() {
  const [roi, setRoi] = useState(null);
  const [timeFilter, setTimeFilter] = useState('all');
  const [clearTrigger, setClearTrigger] = useState(0);

  const { fireData, loading, error, sensorErrors } = useFireData(roi);
  const stadiaKey = process.env.REACT_APP_STADIA_API_KEY;

  const visibleCount = useMemo(
    () => filterByTime(fireData, timeFilter).length,
    [fireData, timeFilter]
  );

  const handleROIChange = useCallback(nextROI => {
    setRoi(nextROI);
  }, []);

  const handleClearROI = () => {
    setRoi(null);
    setClearTrigger(prev => prev + 1);
  };

  return (
    <div style={{ padding: '0 12px 12px' }}>
      <h2 style={{ margin: '12px 0 8px' }}>Burn Watch - FIRMS Fire Data Viewer</h2>

      <div
        style={{
          backgroundColor: roi ? '#f0f9ff' : '#f8fafc',
          border: `1px solid ${roi ? '#bae6fd' : '#e2e8f0'}`,
          color: '#1e293b',
          padding: '10px 14px',
          borderRadius: '8px',
          margin: '8px 0',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '12px',
          flexWrap: 'wrap',
        }}
      >
        <span>
          {!roi && '✏️ Desenhe um polígono ou retângulo no mapa (menu à esquerda) para consultar os focos de calor de qualquer região.'}
          {roi && loading && '🔥 Buscando focos de calor na área selecionada...'}
          {roi && !loading && !error && (
            visibleCount > 0
              ? `🔥 ${visibleCount} foco(s) exibido(s) na área selecionada.`
              : '✅ Nenhum foco de calor detectado nessa área para o período filtrado.'
          )}
          {roi && !loading && error && '⚠️ Ajuste ou redesenhe a área no mapa para tentar novamente.'}
        </span>

        {roi && (
          <button
            type="button"
            onClick={handleClearROI}
            style={{
              padding: '6px 12px',
              borderRadius: '6px',
              border: '1px solid #cbd5e1',
              backgroundColor: '#fff',
              color: '#0f172a',
              cursor: 'pointer',
              fontWeight: 'bold',
            }}
          >
            Limpar área
          </button>
        )}
      </div>

      {error && (
        <div
          role="alert"
          style={{
            backgroundColor: '#fef2f2',
            border: '1px solid #fecaca',
            color: '#991b1b',
            padding: '10px 14px',
            borderRadius: '8px',
            margin: '8px 0',
          }}
        >
          🚨 Ocorreu um erro ao carregar os focos de calor: {error.message}
        </div>
      )}

      {sensorErrors.length > 0 && (
        <div
          role="status"
          style={{
            backgroundColor: '#fff3cd',
            color: '#856404',
            padding: '10px 15px',
            borderRadius: '8px',
            margin: '8px 0',
          }}
        >
          ⚠️ Dados parciais: sem dados de {sensorErrors.join(', ')}.
        </div>
      )}

      <TimeFilter timeFilter={timeFilter} setTimeFilter={setTimeFilter} />

      <div style={{ position: 'relative' }}>
        {loading && (
          <div
            role="status"
            style={{
              position: 'absolute',
              top: '12px',
              left: '50%',
              transform: 'translateX(-50%)',
              zIndex: 1000,
              backgroundColor: 'rgba(15, 23, 42, 0.88)',
              color: '#fff',
              padding: '8px 16px',
              borderRadius: '999px',
              fontSize: '0.9rem',
              pointerEvents: 'none',
              boxShadow: '0 2px 8px rgba(0,0,0,0.2)',
            }}
          >
            🔥 Carregando focos de calor...
          </div>
        )}

        <MapContainer
          center={INITIAL_CENTER}
          zoom={INITIAL_ZOOM}
          worldCopyJump
          style={{ height: '78vh', width: '100%' }}
        >
          <ROIDrawControl onROIChange={handleROIChange} clearTrigger={clearTrigger} />

          <LayersControl position="topright">
            <BaseLayer checked name="OpenStreetMap">
              <TileLayer
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                attribution="© OpenStreetMap contributors"
              />
            </BaseLayer>

            <BaseLayer name="OpenTopoMap">
              <TileLayer
                url="https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png"
                attribution="© OpenStreetMap contributors"
              />
            </BaseLayer>

            {stadiaKey && (
              <BaseLayer name="Stadia Satellite">
                <TileLayer
                  url={`https://tiles.stadiamaps.com/tiles/alidade_satellite/{z}/{x}/{y}.png?api_key=${stadiaKey}`}
                  attribution="&copy; <a href='https://stadiamaps.com/'>Stadia Maps</a>, &copy; Satellite Imagery"
                />
              </BaseLayer>
            )}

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
      </div>
    </div>
  );
}

export default App;
