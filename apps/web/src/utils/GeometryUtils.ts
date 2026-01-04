/**
 * Utility functions for coordinate conversions and geometric calculations.
 * The system operates primarily in Millimeters (physical units).
 * rendering on screen typically uses a Scale factor (DPI/96 or custom zoom).
 */

export const MM_TO_PX = 3.7795275591; // 1 mm = 3.779... pixels at 96 DPI

export const mmToPx = (mm: number, zoom = 1): number => {
    return mm * MM_TO_PX * zoom;
};

export const pxToMm = (px: number, zoom = 1): number => {
    return px / (MM_TO_PX * zoom);
};

export const clamp = (val: number, min: number, max: number): number => {
    return Math.max(min, Math.min(max, val));
};
