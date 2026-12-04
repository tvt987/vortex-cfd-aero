import { describe, expect, it } from "vitest";
import {
  clampFrameDelta,
  createFpsWindow,
  expDampAlpha,
  isEditableTarget,
  recordFpsFrame,
  resolveStudioShortcut,
  shouldRunRenderLoop,
} from "./studioMotion";
import { TRANSLATIONS } from "../i18n/translations";

describe("Wave 9 60/120Hz Wind-Tunnel Lifecycle & VIP Shortcuts (Vortex CFD Aero)", () => {
  it("clamps real frame delta to 0.05s and resets cleanly on resume", () => {
    expect(clampFrameDelta(1200, null)).toBe(0);
    expect(clampFrameDelta(1216.67, 1200)).toBeCloseTo(0.01667, 4);
    expect(clampFrameDelta(1208.33, 1200)).toBeCloseTo(0.00833, 4);
    expect(clampFrameDelta(4500, 1200)).toBe(0.05);
    expect(clampFrameDelta(1100, 1200)).toBe(0);
  });

  it("keeps exponential camera & DRS actuator damping invariant between 60Hz and 120Hz", () => {
    let drs60 = 0;
    for (let i = 0; i < 60; i++) drs60 += (1 - drs60) * expDampAlpha(7, 1 / 60);
    let drs120 = 0;
    for (let i = 0; i < 120; i++) drs120 += (1 - drs120) * expDampAlpha(7, 1 / 120);
    expect(Math.abs(drs60 - drs120)).toBeLessThan(1e-6);
  });

  it("pauses rAF loop when tab hidden, scrolled off-screen, user paused, or reduced-motion", () => {
    expect(shouldRunRenderLoop({ hidden: false, inViewport: true, userPaused: false, reducedMotion: false })).toBe(true);
    expect(shouldRunRenderLoop({ hidden: true, inViewport: true, userPaused: false, reducedMotion: false })).toBe(false);
    expect(shouldRunRenderLoop({ hidden: false, inViewport: false, userPaused: false, reducedMotion: false })).toBe(false);
    expect(shouldRunRenderLoop({ hidden: false, inViewport: true, userPaused: true, reducedMotion: false })).toBe(false);
    expect(shouldRunRenderLoop({ hidden: false, inViewport: true, userPaused: false, reducedMotion: true })).toBe(false);
  });

  it("throttles live FPS / frame-time telemetry updates to 500ms windows", () => {
    const win = createFpsWindow(100);
    for (let i = 1; i <= 29; i++) {
      expect(recordFpsFrame(win, 100 + i * 16.6667, 500)).toBeNull();
    }
    expect(recordFpsFrame(win, 600, 500)).toBe("60 FPS | 16.7 ms");
  });

  it("routes studio keyboard shortcuts (1-4, Space, R, L, ?) and ignores form inputs", () => {
    expect(resolveStudioShortcut({ key: "1", target: null }, 4)).toEqual({ type: "tab", index: 0 });
    expect(resolveStudioShortcut({ key: "4", target: null }, 4)).toEqual({ type: "tab", index: 3 });
    expect(resolveStudioShortcut({ key: "5", target: null }, 4)).toBeNull();
    expect(resolveStudioShortcut({ key: " ", code: "Space", target: null }, 4)).toEqual({ type: "togglePlay" });
    expect(resolveStudioShortcut({ key: "r", target: null }, 4)).toEqual({ type: "resetCamera" });
    expect(resolveStudioShortcut({ key: "L", target: null }, 4)).toEqual({ type: "toggleLocale" });
    expect(resolveStudioShortcut({ key: "?", target: null }, 4)).toEqual({ type: "toggleHelp" });
    expect(resolveStudioShortcut({ key: "Escape", target: null }, 4)).toEqual({ type: "closeHelp" });

    expect(isEditableTarget({ tagName: "INPUT" } as unknown as EventTarget)).toBe(true);
    expect(resolveStudioShortcut({ key: "r", target: { tagName: "INPUT" } as unknown as EventTarget }, 4)).toBeNull();
    expect(resolveStudioShortcut({ key: " ", target: { tagName: "TEXTAREA" } as unknown as EventTarget }, 4)).toBeNull();
    expect(resolveStudioShortcut({ key: "l", target: { tagName: "SELECT" } as unknown as EventTarget }, 4)).toBeNull();
    expect(resolveStudioShortcut({ key: "1", target: { isContentEditable: true } as unknown as EventTarget }, 4)).toBeNull();
  });

  it("maintains EN/VI parity and zero emojis across all Wave 9 shortcut & telemetry strings", () => {
    expect(Object.keys(TRANSLATIONS.en).sort()).toEqual(Object.keys(TRANSLATIONS.vi).sort());
    const emojiRe = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
    for (const val of [...Object.values(TRANSLATIONS.en), ...Object.values(TRANSLATIONS.vi)]) {
      expect(emojiRe.test(val)).toBe(false);
    }
  });
});
