/** Coordinates in the frame's 1080 × 1440 design space. */
export function getFramePhotoArea(frameId?: string) {
  return { x: 60, y: frameId === 'frame-3' ? 150 : 90, size: 960 };
}

export const TWO_PHOTO_FRAME_ID = 'frame-two-photo';
export const TWO_PHOTO_LAYOUT = {
  width: 1080,
  height: 2400,
  areas: [{ x: 0, y: 0, size: 1080 }, { x: 0, y: 1080, size: 1080 }],
  footerY: 2160,
} as const;
