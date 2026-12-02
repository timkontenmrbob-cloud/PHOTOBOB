/** Coordinates in the frame's 1080 × 1440 design space. */
export function getFramePhotoArea(frameId?: string) {
  return { x: 60, y: frameId === 'frame-3' ? 150 : 90, size: 960 };
}

export const TWO_PHOTO_FRAME_ID = 'frame-two-photo';
export const TWO_PHOTO_LAYOUT = {
  width: 1080,
  height: 1920,
  areas: [{ x: 120, y: 90, size: 840 }, { x: 120, y: 990, size: 840 }],
} as const;
