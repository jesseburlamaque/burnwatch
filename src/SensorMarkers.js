import React from 'react';
import PropTypes from 'prop-types';
import { CircleMarker, Popup, LayerGroup } from 'react-leaflet';
import { sensorColors, DEFAULT_SENSOR_COLOR } from './mapConfig';
import { filterByTime } from './geoUtils';

const MARKER_RADIUS = 4.5;

export default function SensorMarkers({ data, sensorName, timeFilter }) {
  const sensorData = data.filter(point => point.sensor === sensorName);
  const filteredData = filterByTime(sensorData, timeFilter);
  const fillColor = sensorColors[sensorName] || DEFAULT_SENSOR_COLOR;

  return (
    <LayerGroup>
      {filteredData.map((point, i) => (
        <CircleMarker
          key={`${sensorName}-${point.latitude}-${point.longitude}-${point.acq_date}-${point.acq_time}-${i}`}
          center={[+point.latitude, +point.longitude]}
          radius={MARKER_RADIUS}
          pathOptions={{
            color: 'rgba(17, 24, 39, 0.55)',
            weight: 1,
            opacity: 0.8,
            fillColor,
            fillOpacity: 0.78,
          }}
          pmIgnore
        >
          <Popup>
            <strong>{point.sensor}</strong><br />
            Brightness: {point.brightness || point.bright_ti4 || 'N/A'}<br />
            Date: {point.acq_date}<br />
            Time: {point.acq_time}<br />
            Satellite: {point.satellite}
          </Popup>
        </CircleMarker>
      ))}
    </LayerGroup>
  );
}

SensorMarkers.propTypes = {
  data: PropTypes.arrayOf(
    PropTypes.shape({
      latitude: PropTypes.oneOfType([PropTypes.string, PropTypes.number]).isRequired,
      longitude: PropTypes.oneOfType([PropTypes.string, PropTypes.number]).isRequired,
      sensor: PropTypes.string.isRequired,
      brightness: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
      bright_ti4: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
      acq_date: PropTypes.string,
      acq_time: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
      satellite: PropTypes.string,
    })
  ).isRequired,
  sensorName: PropTypes.string.isRequired,
  timeFilter: PropTypes.string.isRequired,
};
