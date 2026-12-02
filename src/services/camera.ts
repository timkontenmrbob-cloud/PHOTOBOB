import { TWO_PHOTO_LAYOUT } from './frameLayout';

export interface CameraStreamResult {
  stream: MediaStream;
  track: MediaStreamTrack;
}

function isMobileDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /Android|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
}

/**
 * Request camera stream responsive to the active device.
 * On mobile/Android: strictly requests front-facing camera (facingMode: 'user').
 * On laptop/desktop: prefers default available webcam without strict overconstraining.
 */
export async function requestCameraStream(): Promise<MediaStream> {
  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    throw new Error('Kamera tidak didukung oleh browser ini.');
  }

  const isMobile = isMobileDevice();

  // Constraints: High resolution 1:1 preferred
  const constraints: MediaStreamConstraints = {
    audio: false,
    video: isMobile
      ? {
          facingMode: 'user',
          width: { ideal: 1920, min: 720 },
          height: { ideal: 1080, min: 720 },
          aspectRatio: { ideal: 1 },
        }
      : {
          // On desktop, prefer user-facing webcam if flagged, but allow any webcam
          facingMode: { ideal: 'user' },
          width: { ideal: 1920, min: 720 },
          height: { ideal: 1080, min: 720 },
        },
  };

  try {
    return await navigator.mediaDevices.getUserMedia(constraints);
  } catch (err: unknown) {
    // If constrained request fails on desktop (e.g. overconstrained facingMode), try basic fallback
    if (!isMobile) {
      try {
        console.warn('Constrained camera request failed on desktop, falling back to basic video constraint...');
        return await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: true,
        });
      } catch (fallbackErr) {
        console.warn('Fallback camera request also failed:', fallbackErr);
      }
    }

    const error = err as { name?: string; message?: string };
    if (error.name === 'NotAllowedError' || error.name === 'PermissionDeniedError') {
      throw new Error('Izin kamera ditolak. Silakan izinkan akses kamera di pengaturan browser.');
    } else if (error.name === 'NotFoundError' || error.name === 'DevicesNotFoundError') {
      throw new Error(
        isMobile
          ? 'Kamera depan tidak ditemukan pada ponsel ini.'
          : 'Webcam tidak terdeteksi pada laptop ini. Pastikan webcam aktif.'
      );
    } else if (error.name === 'NotReadableError' || error.name === 'TrackStartError') {
      throw new Error('Kamera sedang digunakan oleh aplikasi lain.');
    }
    throw new Error(error.message || 'Gagal mengakses kamera/webcam.');
  }
}

export function stopCameraStream(stream: MediaStream | null): void {
  if (!stream) return;
  stream.getTracks().forEach((track) => {
    try {
      track.stop();
    } catch (e) {
      console.warn('Error stopping camera track:', e);
    }
  });
}

/**
 * Capture a 1:1 square image from the video element,
 * mirrored horizontally to match the selfie preview.
 * Output size is typically 1080x1080 for crisp composition.
 */
function captureCroppedPhoto(video: HTMLVideoElement, outputWidth: number, outputHeight: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    try {
      const videoWidth = video.videoWidth;
      const videoHeight = video.videoHeight;

      if (!videoWidth || !videoHeight) {
        reject(new Error('Video stream belum siap untuk mengambil foto.'));
        return;
      }

      const targetRatio = outputWidth / outputHeight;
      const cropWidth = Math.min(videoWidth, videoHeight * targetRatio);
      const cropHeight = cropWidth / targetRatio;
      const startX = (videoWidth - cropWidth) / 2;
      const startY = (videoHeight - cropHeight) / 2;

      const canvas = document.createElement('canvas');
      canvas.width = outputWidth;
      canvas.height = outputHeight;
      const ctx = canvas.getContext('2d');

      if (!ctx) {
        reject(new Error('Gagal menginisialisasi canvas context.'));
        return;
      }

      // Mirror horizontally to match selfie preview
      ctx.translate(outputWidth, 0);
      ctx.scale(-1, 1);

      // Draw the cropped center square
      ctx.drawImage(
        video,
        startX,
        startY,
        cropWidth,
        cropHeight,
        0,
        0,
        outputWidth,
        outputHeight
      );

      canvas.toBlob(
        (blob) => {
          if (blob) {
            resolve(blob);
          } else {
            reject(new Error('Gagal mengekspor foto dari canvas.'));
          }
        },
        'image/jpeg',
        0.95
      );
    } catch (err) {
      reject(err);
    }
  });
}
export function captureSquarePhoto(video: HTMLVideoElement, outputDimension = 1080): Promise<Blob> {
  return captureCroppedPhoto(video, outputDimension, outputDimension);
}

export function captureWidePhoto(video: HTMLVideoElement): Promise<Blob> {
  return captureCroppedPhoto(video, TWO_PHOTO_LAYOUT.areas[0].width, TWO_PHOTO_LAYOUT.areas[0].height);
}

/** Place both wide captures flush together above the footer. */
export async function combineTwoPhotos(first: Blob, second: Blob): Promise<Blob> {
  const images = await Promise.all([createImageBitmap(first), createImageBitmap(second)]);
  try {
    const canvas = document.createElement('canvas');
    canvas.width = TWO_PHOTO_LAYOUT.width;
    canvas.height = TWO_PHOTO_LAYOUT.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Gagal menyiapkan kanvas dua foto.');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    images.forEach((image, index) => {
      const area = TWO_PHOTO_LAYOUT.areas[index];
      ctx.drawImage(image, area.x, area.y, area.width, area.height);
    });
    return await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error('Gagal menyimpan dua foto.')), 'image/jpeg', 0.95);
    });
  } finally {
    images.forEach(image => image.close());
  }
}
