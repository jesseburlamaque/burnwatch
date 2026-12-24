import React from 'react';
import PropTypes from 'prop-types';
import { Marker, Popup, LayerGroup } from 'react-leaflet';
import { sensorIcons, fallbackIcon } from './mapConfig';
import { filterByTime } from './geoUtils';

export default function SensorMarkers({ data, sensorName, timeFilter }) {
  const sensorData = data.filter(point => point.sensor === sensorName);
  const filteredData = filterByTime(sensorData, timeFilter);

  return (
    <LayerGroup>
      {filteredData.map((point, i) => (
        <Marker
          key={`${sensorName}-${point.latitude}-${point.longitude}-${point.acq_date}-${point.acq_time}-${i}`}
          position={[+point.latitude, +point.longitude]}
          icon={sensorIcons[point.sensor] || fallbackIcon}
          pmIgnore
        >
          <Popup>
            <strong>{point.sensor}</strong><br />
            Brightness: {point.brightness || point.bright_ti4 || 'N/A'}<br />
            Date: {point.acq_date}<br />
            Time: {point.acq_time}<br />
            Satellite: {point.satellite}
          </Popup>
        </Marker>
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
