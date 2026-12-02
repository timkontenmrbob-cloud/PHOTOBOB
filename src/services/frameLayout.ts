/** Coordinates in the frame's 1080 × 1440 design space. */
export function getFramePhotoArea(frameId?: string) {
  return { x: 60, y: frameId === 'frame-3' ? 150 : 90, size: 960 };
}

export const TWO_PHOTO_FRAME_ID = 'frame-two-photo';
export const TWO_PHOTO_LAYOUT = {
  width: 1080,
  height: 1440,
  areas: [{ x: 240, y: 0, width: 600, height: 600 }, { x: 240, y: 600, width: 600, height: 600 }],
  footerY: 1200,
} as const;
