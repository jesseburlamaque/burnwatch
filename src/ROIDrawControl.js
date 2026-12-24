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

function disableAllModes(map) {
  if (!map || !map.pm) return;
  map.pm.disableDraw();
  map.pm.disableGlobalEditMode();
  map.pm.disableGlobalDragMode();
  map.pm.disableGlobalRemovalMode();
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

    const emitMode = mode => {
      if (onModeChangeRef.current) {
        onModeChangeRef.current(mode);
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
    };

    const handleRemove = event => {
      if (event.layer === activeLayerRef.current) {
        event.layer.off('pm:edit', handleLayerUpdate);
        event.layer.off('pm:dragend', handleLayerUpdate);
        activeLayerRef.current = null;
        onROIChangeRef.current(null);
      }
    };

    const handleDrawToggle = event => {
      if (event.enabled && (event.shape === 'Polygon' || event.shape === 'Rectangle')) {
        emitMode(event.shape);
      } else if (!event.enabled) {
        emitMode('idle');
      }
    };

    const handleEditToggle = event => {
      emitMode(event.enabled ? 'Edit' : 'idle');
    };

    const handleDragToggle = event => {
      emitMode(event.enabled ? 'Drag' : 'idle');
    };

    const handleRemoveToggle = event => {
      emitMode(event.enabled ? 'Remove' : 'idle');
    };

    map.on('pm:create', handleCreate);
    map.on('pm:remove', handleRemove);
    map.on('pm:globaldrawmodetoggled', handleDrawToggle);
    map.on('pm:globaleditmodetoggled', handleEditToggle);
    map.on('pm:globaldragmodetoggled', handleDragToggle);
    map.on('pm:globalremovalmodetoggled', handleRemoveToggle);

    return () => {
      map.off('pm:create', handleCreate);
      map.off('pm:remove', handleRemove);
      map.off('pm:globaldrawmodetoggled', handleDrawToggle);
      map.off('pm:globaleditmodetoggled', handleEditToggle);
      map.off('pm:globaldragmodetoggled', handleDragToggle);
      map.off('pm:globalremovalmodetoggled', handleRemoveToggle);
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
      }
      return;
    }

    if (type === 'edit') {
      if (!activeLayerRef.current) return;
      const wasEditing = map.pm.globalEditModeEnabled();
      disableAllModes(map);
      if (!wasEditing) {
        map.pm.enableGlobalEditMode();
      }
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
