/**
 * Requests browser immersive fullscreen with navigation UI hidden
 * (hides top notification/status bar and bottom Home/Back/Recents bar on Android Chrome).
 * Must be called from a user gesture; silently ignores unsupported environments.
 */
export function enterKioskFullscreen(): void {
  if (typeof document === 'undefined') return;
  const doc = document as Document & {
    webkitFullscreenElement?: Element | null;
  };
  if (doc.fullscreenElement || doc.webkitFullscreenElement) return;

  const el = document.documentElement as HTMLElement & {
    webkitRequestFullscreen?: () => Promise<void> | void;
  };

  try {
    if (typeof el.requestFullscreen === 'function') {
      const result = el.requestFullscreen({ navigationUI: 'hide' });
      if (result && typeof result.catch === 'function') {
        result.catch(() => {});
      }
    } else if (typeof el.webkitRequestFullscreen === 'function') {
      const result = el.webkitRequestFullscreen();
      if (result && typeof (result as Promise<void>).catch === 'function') {
        (result as Promise<void>).catch(() => {});
      }
    }
  } catch {
    // Ignore when blocked or unsupported (e.g. iOS Safari)
  }
}
