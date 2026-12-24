const DIGIT_TO_TIME_FILTER = {
  '1': 'all',
  '2': '24h',
  '3': '48h',
  '4': '72h',
};

const CODE_TO_TIME_FILTER = {
  Digit1: 'all',
  Numpad1: 'all',
  Digit2: '24h',
  Numpad2: '24h',
  Digit3: '48h',
  Numpad3: '48h',
  Digit4: '72h',
  Numpad4: '72h',
};

export function isEditableTarget(target) {
  if (!target) return false;
  if (target.isContentEditable) return true;
  const tag = target.tagName;
  if (tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (tag === 'INPUT') {
    const type = (target.type || '').toLowerCase();
    return type !== 'radio' && type !== 'checkbox' && type !== 'button';
  }
  return false;
}

export function resolveKeyboardAction(event, { hasROI = false, activeMode = 'idle' } = {}) {
  if (!event || event.repeat) return null;
  if (event.ctrlKey || event.metaKey || event.altKey) return null;
  if (isEditableTarget(event.target)) return null;

  const key = typeof event.key === 'string' ? event.key.toLowerCase() : '';
  const code = typeof event.code === 'string' ? event.code : '';

  if (key === 'escape' || code === 'Escape') {
    return activeMode !== 'idle' ? { type: 'command', command: 'cancel' } : null;
  }

  if (DIGIT_TO_TIME_FILTER[key]) {
    return { type: 'timeFilter', value: DIGIT_TO_TIME_FILTER[key] };
  }

  if (!event.shiftKey && CODE_TO_TIME_FILTER[code]) {
    return { type: 'timeFilter', value: CODE_TO_TIME_FILTER[code] };
  }

  if (event.shiftKey) return null;

  if (key === 'p' || code === 'KeyP') {
    return { type: 'command', command: 'polygon' };
  }

  if (key === 'r' || code === 'KeyR') {
    return { type: 'command', command: 'rectangle' };
  }

  if ((key === 'e' || code === 'KeyE') && hasROI) {
    return { type: 'command', command: 'edit' };
  }

  if ((key === 'x' || code === 'KeyX') && hasROI) {
    return { type: 'command', command: 'clear' };
  }

  return null;
}
