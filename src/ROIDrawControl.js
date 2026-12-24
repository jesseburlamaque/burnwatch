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

function getCurrentMode(map) {
  if (!map || !map.pm) return 'idle';
  if (map.pm.globalDrawModeEnabled()) {
    const shape = map.pm.Draw.getActiveShape();
    if (shape === 'Polygon' || shape === 'Rectangle') return shape;
  }
  if (map.pm.globalEditModeEnabled()) return 'Edit';
  if (map.pm.globalDragModeEnabled()) return 'Drag';
  if (map.pm.globalRemovalModeEnabled()) return 'Remove';
  return 'idle';
}

function disableAllModes(map) {
  if (!map || !map.pm) return;
  if (map.pm.globalDrawModeEnabled()) map.pm.disableDraw();
  if (map.pm.globalEditModeEnabled()) map.pm.disableGlobalEditMode();
  if (map.pm.globalDragModeEnabled()) map.pm.disableGlobalDragMode();
  if (map.pm.globalRemovalModeEnabled()) map.pm.disableGlobalRemovalMode();
}

export default function ROIDrawControl({ onROIChange, onModeChange, command }) {
  const map = useMap();
  const activeLayerRef = useRef(null);
  const onROIChangeRef = useRef(onROIChange);
  const onModeChangeRef = useRef(onModeChange);

  useEffect(() => {
    onROIChangeRef.current = onROIChange;
  }, [onROIChange]);

  useEffect(() => {
    onModeChangeRef.current = onModeChange;
  }, [onModeChange]);

  useEffect(() => {
    if (!map || !map.pm) return undefined;

    map.pm.setLang('pt_br');
    map.pm.setGlobalOptions({
      allowSelfIntersection: false,
      allowSelfIntersectionEdit: false,
      finishOnEnter: true,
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

    const syncMode = () => {
      if (onModeChangeRef.current) {
        onModeChangeRef.current(getCurrentMode(map));
      }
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
      syncMode();
    };

    const handleRemove = event => {
      if (event.layer === activeLayerRef.current) {
        event.layer.off('pm:edit', handleLayerUpdate);
        event.layer.off('pm:dragend', handleLayerUpdate);
        activeLayerRef.current = null;
        onROIChangeRef.current(null);
      }
      syncMode();
    };

    map.on('pm:create', handleCreate);
    map.on('pm:remove', handleRemove);
    map.on('pm:globaldrawmodetoggled', syncMode);
    map.on('pm:globaleditmodetoggled', syncMode);
    map.on('pm:globaldragmodetoggled', syncMode);
    map.on('pm:globalremovalmodetoggled', syncMode);

    return () => {
      map.off('pm:create', handleCreate);
      map.off('pm:remove', handleRemove);
      map.off('pm:globaldrawmodetoggled', syncMode);
      map.off('pm:globaleditmodetoggled', syncMode);
      map.off('pm:globaldragmodetoggled', syncMode);
      map.off('pm:globalremovalmodetoggled', syncMode);
      detachLayer(activeLayerRef.current);
      activeLayerRef.current = null;
      disableAllModes(map);
      if (map.pm) {
        map.pm.removeControls();
      }
    };
  }, [map]);

  useEffect(() => {
    if (!command || !command.id || !map || !map.pm) return;

    const { type } = command;

    if (type === 'clear') {
      if (activeLayerRef.current) {
        activeLayerRef.current.off('pm:edit');
        activeLayerRef.current.off('pm:dragend');
        if (map.hasLayer(activeLayerRef.current)) {
          map.removeLayer(activeLayerRef.current);
        }
        activeLayerRef.current = null;
      }
      disableAllModes(map);
      if (onModeChangeRef.current) onModeChangeRef.current('idle');
      return;
    }

    if (type === 'cancel') {
      disableAllModes(map);
      if (onModeChangeRef.current) onModeChangeRef.current('idle');
      return;
    }

    if (type === 'polygon' || type === 'rectangle') {
      const shape = type === 'polygon' ? 'Polygon' : 'Rectangle';
      const isSameDrawActive =
        map.pm.globalDrawModeEnabled() && map.pm.Draw.getActiveShape() === shape;

      disableAllModes(map);
      if (!isSameDrawActive) {
        map.pm.enableDraw(shape);
        map.getContainer().focus();
      }
      if (onModeChangeRef.current) onModeChangeRef.current(getCurrentMode(map));
      return;
    }

    if (type === 'edit') {
      if (!activeLayerRef.current) return;
      const wasEditing = map.pm.globalEditModeEnabled();
      disableAllModes(map);
      if (!wasEditing) {
        map.pm.enableGlobalEditMode();
        map.getContainer().focus();
      }
      if (onModeChangeRef.current) onModeChangeRef.current(getCurrentMode(map));
    }
  }, [command, map]);

  return null;
}

ROIDrawControl.propTypes = {
  onROIChange: PropTypes.func.isRequired,
  onModeChange: PropTypes.func,
  command: PropTypes.shape({
    type: PropTypes.oneOf(['polygon', 'rectangle', 'edit', 'cancel', 'clear']).isRequired,
    id: PropTypes.number.isRequired,
  }),
};

ROIDrawControl.defaultProps = {
  onModeChange: null,
  command: null,
};
