import { describe, expect, it, vi } from "vitest";

import {
  MAP_INTERACTION_OPTIONS,
  MAP_INTERACTION_SURFACE_CLASS,
  clampMapZoom,
  createMapWheelZoomState,
  getPinchZoomLevel,
  getWheelZoomStep,
  installMapGestureCapture
} from "@/features/operations/map-interactions";

describe("map interactions", () => {
  it("accumulates small trackpad deltas before changing one zoom level", () => {
    const state = createMapWheelZoomState();

    for (let index = 0; index < 9; index += 1) {
      expect(
        getWheelZoomStep(state, {
          ctrlKey: false,
          deltaMode: 0,
          deltaY: -10,
          timeStamp: index * 10
        })
      ).toBe(0);
    }

    expect(
      getWheelZoomStep(state, {
        ctrlKey: false,
        deltaMode: 0,
        deltaY: -10,
        timeStamp: 90
      })
    ).toBe(1);
  });

  it("limits large wheel input to one gradual zoom step", () => {
    const state = createMapWheelZoomState();

    expect(
      getWheelZoomStep(state, {
        ctrlKey: false,
        deltaMode: 0,
        deltaY: 10_000,
        timeStamp: 10
      })
    ).toBe(-1);
  });

  it("keeps ctrl-wheel trackpad pinch responsive without overreacting", () => {
    const state = createMapWheelZoomState();

    expect(
      getWheelZoomStep(state, {
        ctrlKey: true,
        deltaMode: 0,
        deltaY: -100,
        timeStamp: 10
      })
    ).toBe(0);

    expect(
      getWheelZoomStep(state, {
        ctrlKey: true,
        deltaMode: 0,
        deltaY: -100,
        timeStamp: 20
      })
    ).toBe(1);
  });

  it("resets accumulated movement when wheel direction changes", () => {
    const state = createMapWheelZoomState();

    expect(
      getWheelZoomStep(state, {
        ctrlKey: false,
        deltaMode: 0,
        deltaY: -70,
        timeStamp: 10
      })
    ).toBe(0);
    expect(
      getWheelZoomStep(state, {
        ctrlKey: false,
        deltaMode: 0,
        deltaY: 70,
        timeStamp: 20
      })
    ).toBe(0);
  });

  it("keeps pinch zoom gradual and clamps map zoom bounds", () => {
    expect(
      getPinchZoomLevel({
        currentDistance: 140,
        initialDistance: 100,
        initialZoom: 12
      })
    ).toBe(12);
    expect(
      getPinchZoomLevel({
        currentDistance: 200,
        initialDistance: 100,
        initialZoom: 12
      })
    ).toBe(13);
    expect(clampMapZoom(100)).toBe(MAP_INTERACTION_OPTIONS.maxZoom);
    expect(clampMapZoom(-100)).toBe(MAP_INTERACTION_OPTIONS.minZoom);
  });

  it("uses balanced shared sensitivity values", () => {
    expect(MAP_INTERACTION_OPTIONS.wheelDeltaPerZoom).toBe(100);
    expect(MAP_INTERACTION_OPTIONS.wheelTrackpadPinchMultiplier).toBe(0.65);
    expect(MAP_INTERACTION_OPTIONS.pinchZoomSensitivity).toBe(1);
    expect(MAP_INTERACTION_SURFACE_CLASS).toBe("veyro-map-interaction-surface");
  });

  it("captures wheel and Safari gesture events on the map surface", () => {
    const node = new EventTarget() as HTMLElement;
    const onWheel = vi.fn();
    const onGestureChange = vi.fn();
    const cleanup = installMapGestureCapture(node, {
      onGestureChange,
      onGestureEnd: vi.fn(),
      onGestureStart: vi.fn(),
      onWheel
    });
    const wheel = new Event("wheel", { cancelable: true });
    const stopWheelPropagation = vi.spyOn(wheel, "stopPropagation");

    node.dispatchEvent(wheel);

    expect(wheel.defaultPrevented).toBe(true);
    expect(stopWheelPropagation).toHaveBeenCalledOnce();
    expect(onWheel).toHaveBeenCalledOnce();

    const gesture = new Event("gesturechange", { cancelable: true });
    Object.defineProperty(gesture, "scale", { value: 1.25 });

    node.dispatchEvent(gesture);

    expect(gesture.defaultPrevented).toBe(true);
    expect(onGestureChange).toHaveBeenCalledWith(1.25);

    cleanup();
  });

  it("allows explicitly marked map panels to keep their own scroll", () => {
    const node = new EventTarget() as HTMLElement & {
      closest: (selector: string) => unknown;
    };
    node.closest = () => ({ dataset: { mapGesturePassThrough: "true" } });
    const onWheel = vi.fn();
    const cleanup = installMapGestureCapture(node, {
      onGestureChange: vi.fn(),
      onGestureEnd: vi.fn(),
      onGestureStart: vi.fn(),
      onWheel
    });
    const wheel = new Event("wheel", { cancelable: true });

    node.dispatchEvent(wheel);

    expect(wheel.defaultPrevented).toBe(false);
    expect(onWheel).not.toHaveBeenCalled();

    cleanup();
  });
});
