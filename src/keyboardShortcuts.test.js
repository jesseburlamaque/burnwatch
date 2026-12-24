import { resolveKeyboardAction } from './keyboardShortcuts';

function makeEvent(overrides = {}) {
  return {
    key: '',
    code: '',
    ctrlKey: false,
    metaKey: false,
    altKey: false,
    shiftKey: false,
    repeat: false,
    target: { tagName: 'DIV', isContentEditable: false },
    ...overrides,
  };
}

describe('resolveKeyboardAction', () => {
  test('maps top-row 1-4 keys to timeFilter values', () => {
    expect(resolveKeyboardAction(makeEvent({ key: '1', code: 'Digit1' }))).toEqual({
      type: 'timeFilter',
      value: 'all',
    });
    expect(resolveKeyboardAction(makeEvent({ key: '2', code: 'Digit2' }))).toEqual({
      type: 'timeFilter',
      value: '24h',
    });
    expect(resolveKeyboardAction(makeEvent({ key: '3', code: 'Digit3' }))).toEqual({
      type: 'timeFilter',
      value: '48h',
    });
    expect(resolveKeyboardAction(makeEvent({ key: '4', code: 'Digit4' }))).toEqual({
      type: 'timeFilter',
      value: '72h',
    });
  });

  test('maps Numpad 1-4 regardless of NumLock state', () => {
    expect(resolveKeyboardAction(makeEvent({ key: 'End', code: 'Numpad1' }))).toEqual({
      type: 'timeFilter',
      value: 'all',
    });
    expect(resolveKeyboardAction(makeEvent({ key: 'ArrowDown', code: 'Numpad2' }))).toEqual({
      type: 'timeFilter',
      value: '24h',
    });
    expect(resolveKeyboardAction(makeEvent({ key: 'PageDown', code: 'Numpad3' }))).toEqual({
      type: 'timeFilter',
      value: '48h',
    });
    expect(resolveKeyboardAction(makeEvent({ key: 'ArrowLeft', code: 'Numpad4' }))).toEqual({
      type: 'timeFilter',
      value: '72h',
    });
  });

  test('does not hijack standard arrow keys or Shift+Digit symbols', () => {
    expect(resolveKeyboardAction(makeEvent({ key: 'ArrowDown', code: 'ArrowDown' }))).toBeNull();
    expect(resolveKeyboardAction(makeEvent({ key: '!', code: 'Digit1', shiftKey: true }))).toBeNull();
  });

  test('maps drawing and ROI commands respecting hasROI and activeMode', () => {
    expect(resolveKeyboardAction(makeEvent({ key: 'p', code: 'KeyP' }))).toEqual({
      type: 'command',
      command: 'polygon',
    });
    expect(resolveKeyboardAction(makeEvent({ key: 'R', code: 'KeyR' }))).toEqual({
      type: 'command',
      command: 'rectangle',
    });

    expect(resolveKeyboardAction(makeEvent({ key: 'e', code: 'KeyE' }), { hasROI: false })).toBeNull();
    expect(resolveKeyboardAction(makeEvent({ key: 'e', code: 'KeyE' }), { hasROI: true })).toEqual({
      type: 'command',
      command: 'edit',
    });

    expect(resolveKeyboardAction(makeEvent({ key: 'x', code: 'KeyX' }), { hasROI: false })).toBeNull();
    expect(resolveKeyboardAction(makeEvent({ key: 'x', code: 'KeyX' }), { hasROI: true })).toEqual({
      type: 'command',
      command: 'clear',
    });

    expect(resolveKeyboardAction(makeEvent({ key: 'Escape', code: 'Escape' }), { activeMode: 'idle' })).toBeNull();
    expect(resolveKeyboardAction(makeEvent({ key: 'Escape', code: 'Escape' }), { activeMode: 'Polygon' })).toEqual({
      type: 'command',
      command: 'cancel',
    });
  });

  test('ignores modifier combos, repeated keydowns, and editable fields, but allows radio inputs', () => {
    expect(resolveKeyboardAction(makeEvent({ key: 'r', code: 'KeyR', ctrlKey: true }))).toBeNull();
    expect(resolveKeyboardAction(makeEvent({ key: '2', code: 'Digit2', altKey: true }))).toBeNull();
    expect(resolveKeyboardAction(makeEvent({ key: 'p', code: 'KeyP', repeat: true }))).toBeNull();

    expect(
      resolveKeyboardAction(
        makeEvent({ key: '2', code: 'Digit2', target: { tagName: 'INPUT', type: 'text' } })
      )
    ).toBeNull();

    expect(
      resolveKeyboardAction(
        makeEvent({ key: '2', code: 'Digit2', target: { tagName: 'INPUT', type: 'radio' } })
      )
    ).toEqual({ type: 'timeFilter', value: '24h' });
  });
});
