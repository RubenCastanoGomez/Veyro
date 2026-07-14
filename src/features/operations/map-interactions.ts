export const MAP_INTERACTION_OPTIONS = {
  maxZoom: 18,
  minZoom: 3,
  pinchZoomSensitivity: 1,
  wheelDeltaPerZoom: 100,
  wheelGestureResetMs: 140,
  wheelMaxDeltaPerEvent: 100,
  wheelTrackpadPinchMultiplier: 0.65
} as const;

export const MAP_INTERACTION_SURFACE_CLASS = "veyro-map-interaction-surface";

const MAP_GESTURE_PASSTHROUGH_SELECTOR =
  '[data-map-gesture-pass-through="true"]';

export type MapWheelZoomState = {
  accumulatedDelta: number;
  direction: -1 | 0 | 1;
  lastEventAt: number;
};

type MapWheelZoomInput = {
  ctrlKey: boolean;
  deltaMode: number;
  deltaY: number;
  timeStamp: number;
};

type MapGestureCaptureHandlers = {
  onGestureChange: (scale: number) => void;
  onGestureEnd: () => void;
  onGestureStart: () => void;
  onWheel: (event: WheelEvent) => void;
};

export function createMapWheelZoomState(): MapWheelZoomState {
  return {
    accumulatedDelta: 0,
    direction: 0,
    lastEventAt: 0
  };
}

function clamp(value: number, minimum: number, maximum: number) {
  return Math.max(minimum, Math.min(maximum, value));
}

function normalizeWheelDelta({
  ctrlKey,
  deltaMode,
  deltaY
}: MapWheelZoomInput) {
  const modeMultiplier = deltaMode === 1 ? 16 : deltaMode === 2 ? 800 : 1;
  const pinchMultiplier = ctrlKey
    ? MAP_INTERACTION_OPTIONS.wheelTrackpadPinchMultiplier
    : 1;

  return clamp(
    deltaY * modeMultiplier * pinchMultiplier,
    -MAP_INTERACTION_OPTIONS.wheelMaxDeltaPerEvent,
    MAP_INTERACTION_OPTIONS.wheelMaxDeltaPerEvent
  );
}

export function getWheelZoomStep(
  state: MapWheelZoomState,
  input: MapWheelZoomInput
) {
  const delta = normalizeWheelDelta(input);
  const direction = Math.sign(delta) as -1 | 0 | 1;

  if (direction === 0) {
    return 0;
  }

  if (
    input.timeStamp - state.lastEventAt >
      MAP_INTERACTION_OPTIONS.wheelGestureResetMs ||
    state.direction !== direction
  ) {
    state.accumulatedDelta = 0;
  }

  state.accumulatedDelta += delta;
  state.direction = direction;
  state.lastEventAt = input.timeStamp;

  if (
    Math.abs(state.accumulatedDelta) < MAP_INTERACTION_OPTIONS.wheelDeltaPerZoom
  ) {
    return 0;
  }

  state.accumulatedDelta -=
    direction * MAP_INTERACTION_OPTIONS.wheelDeltaPerZoom;

  return direction > 0 ? -1 : 1;
}

export function getPinchZoomLevel({
  currentDistance,
  initialDistance,
  initialZoom
}: {
  currentDistance: number;
  initialDistance: number;
  initialZoom: number;
}) {
  if (currentDistance <= 0 || initialDistance <= 0) {
    return initialZoom;
  }

  const zoomChange =
    Math.log2(currentDistance / initialDistance) *
    MAP_INTERACTION_OPTIONS.pinchZoomSensitivity;

  return clamp(
    Math.round(initialZoom + zoomChange),
    MAP_INTERACTION_OPTIONS.minZoom,
    MAP_INTERACTION_OPTIONS.maxZoom
  );
}

function shouldPassGestureThrough(target: EventTarget | null) {
  if (!target || typeof (target as Element).closest !== "function") {
    return false;
  }

  return Boolean((target as Element).closest(MAP_GESTURE_PASSTHROUGH_SELECTOR));
}

function captureMapGesture(event: Event) {
  event.preventDefault();
  event.stopPropagation();
}

export function installMapGestureCapture(
  node: HTMLElement,
  handlers: MapGestureCaptureHandlers
) {
  const listenerOptions: AddEventListenerOptions = { passive: false };

  function handleWheel(event: Event) {
    if (shouldPassGestureThrough(event.target)) {
      return;
    }

    captureMapGesture(event);
    handlers.onWheel(event as WheelEvent);
  }

  function handleGestureStart(event: Event) {
    if (shouldPassGestureThrough(event.target)) {
      return;
    }

    captureMapGesture(event);
    handlers.onGestureStart();
  }

  function handleGestureChange(event: Event) {
    if (shouldPassGestureThrough(event.target)) {
      return;
    }

    captureMapGesture(event);
    const scale = Number((event as Event & { scale?: number }).scale ?? 1);

    handlers.onGestureChange(Number.isFinite(scale) && scale > 0 ? scale : 1);
  }

  function handleGestureEnd(event: Event) {
    if (shouldPassGestureThrough(event.target)) {
      return;
    }

    captureMapGesture(event);
    handlers.onGestureEnd();
  }

  node.addEventListener("wheel", handleWheel, listenerOptions);
  node.addEventListener("gesturestart", handleGestureStart, listenerOptions);
  node.addEventListener("gesturechange", handleGestureChange, listenerOptions);
  node.addEventListener("gestureend", handleGestureEnd, listenerOptions);

  return () => {
    node.removeEventListener("wheel", handleWheel, listenerOptions);
    node.removeEventListener(
      "gesturestart",
      handleGestureStart,
      listenerOptions
    );
    node.removeEventListener(
      "gesturechange",
      handleGestureChange,
      listenerOptions
    );
    node.removeEventListener("gestureend", handleGestureEnd, listenerOptions);
  };
}

export function clampMapZoom(zoom: number) {
  return clamp(
    zoom,
    MAP_INTERACTION_OPTIONS.minZoom,
    MAP_INTERACTION_OPTIONS.maxZoom
  );
}
