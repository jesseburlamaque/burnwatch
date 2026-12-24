import { useEffect, useRef } from 'react';
import PropTypes from 'prop-types';
import { useMap } from 'react-leaflet';
import '@geoman-io/leaflet-geoman-free';
import '@geoman-io/leaflet-geoman-free/dist/leaflet-geoman.css';

const ROI_PATH_OPTIONS = {
  color: '#111827',
  weight: 2,
  dashArray: '6 4',
  fillColor: '#f97316',
  fillOpacity: 0.08,
};

function layerToFeatureCollection(layer) {
  const geojson = layer.toGeoJSON();
  if (geojson.type === 'FeatureCollection') return geojson;
  return {
    type: 'FeatureCollection',
    features: [geojson],
  };
}

export default function ROIDrawControl({ onROIChange, clearTrigger }) {
  const map = useMap();
  const activeLayerRef = useRef(null);
  const onROIChangeRef = useRef(onROIChange);

  useEffect(() => {
    onROIChangeRef.current = onROIChange;
  }, [onROIChange]);

  useEffect(() => {
    if (!map || !map.pm) return undefined;

    map.pm.setLang('pt_br');
    map.pm.setGlobalOptions({
      allowSelfIntersection: false,
      allowSelfIntersectionEdit: false,
      pathOptions: ROI_PATH_OPTIONS,
    });

    map.pm.addControls({
      position: 'topleft',
      drawMarker: false,
      drawCircleMarker: false,
      drawPolyline: false,
      drawRectangle: true,
      drawPolygon: true,
      drawCircle: false,
      drawText: false,
      editMode: true,
      dragMode: true,
      cutPolygon: false,
      removalMode: true,
      rotateMode: false,
    });

    const emitLayerROI = layer => {
      onROIChangeRef.current(layerToFeatureCollection(layer));
    };

    const handleLayerUpdate = event => {
      const targetLayer = event.layer || event.target;
      if (targetLayer && targetLayer === activeLayerRef.current) {
        emitLayerROI(targetLayer);
      }
    };

    const detachLayer = layer => {
      if (!layer) return;
      layer.off('pm:edit', handleLayerUpdate);
      layer.off('pm:dragend', handleLayerUpdate);
      if (map.hasLayer(layer)) {
        map.removeLayer(layer);
      }
    };

    const handleCreate = event => {
      const { layer } = event;
      if (activeLayerRef.current && activeLayerRef.current !== layer) {
        detachLayer(activeLayerRef.current);
      }

      activeLayerRef.current = layer;
      layer.on('pm:edit', handleLayerUpdate);
      layer.on('pm:dragend', handleLayerUpdate);
      emitLayerROI(layer);
    };

    const handleRemove = event => {
      if (event.layer === activeLayerRef.current) {
        event.layer.off('pm:edit', handleLayerUpdate);
        event.layer.off('pm:dragend', handleLayerUpdate);
        activeLayerRef.current = null;
        onROIChangeRef.current(null);
      }
    };

    map.on('pm:create', handleCreate);
    map.on('pm:remove', handleRemove);

    return () => {
      map.off('pm:create', handleCreate);
      map.off('pm:remove', handleRemove);
      detachLayer(activeLayerRef.current);
      activeLayerRef.current = null;
      if (map.pm) {
        map.pm.disableDraw();
        map.pm.disableGlobalEditMode();
        map.pm.disableGlobalDragMode();
        map.pm.disableGlobalRemovalMode();
        map.pm.removeControls();
      }
    };
  }, [map]);

  useEffect(() => {
    if (!clearTrigger || !map) return;

    if (activeLayerRef.current) {
      activeLayerRef.current.off('pm:edit');
      activeLayerRef.current.off('pm:dragend');
      if (map.hasLayer(activeLayerRef.current)) {
        map.removeLayer(activeLayerRef.current);
      }
      activeLayerRef.current = null;
    }

    if (map.pm) {
      map.pm.disableDraw();
      map.pm.disableGlobalEditMode();
      map.pm.disableGlobalDragMode();
      map.pm.disableGlobalRemovalMode();
    }
  }, [clearTrigger, map]);

  return null;
}

ROIDrawControl.propTypes = {
  onROIChange: PropTypes.func.isRequired,
  clearTrigger: PropTypes.number,
};

ROIDrawControl.defaultProps = {
  clearTrigger: 0,
};
