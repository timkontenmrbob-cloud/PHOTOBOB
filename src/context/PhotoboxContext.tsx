import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useRef,
} from 'react';
import {
  ScreenState,
  FrameItem,
  AdminSettings,
  VisitorSession,
} from '../types';
import { queuePhotoShare, startShareQueue } from '../services/photoSharing';
import { loadSettings, saveSettings } from '../services/storage';
import {
  saveFrameAsset,
  deleteFrameAsset,
  getAllCustomFrames,
} from '../services/db';
import { composePhotoboxLayout } from '../services/compositor';
import { getFramePhotoArea, TWO_PHOTO_FRAME_ID, TWO_PHOTO_LAYOUT } from '../services/frameLayout';
import { combineTwoPhotos } from '../services/camera';
import { printerService } from '../services/printer';
import { wakeLockService } from '../services/wakelock';

const DEFAULT_FRAMES: FrameItem[] = [
  {
    id: 'frame-1',
    name: 'Polaroid',
    styleName: 'Polaroid',
    defaultUrl: '/frames/polaroid.png',
  },
  {
    id: 'frame-2',
    name: 'Music Player',
    styleName: 'Music Player',
    defaultUrl: '/frames/frame-2.png',
  },
  {
    id: 'frame-3',
    name: 'Instagram',
    styleName: 'Instagram',
    defaultUrl: '/frames/frame-3.png',
  },
  {
    id: TWO_PHOTO_FRAME_ID,
    name: 'Dua Foto',
    styleName: 'Dua Foto',
    defaultUrl: '/frames/two-photo-placeholder.svg',
  },
];

function generateSessionId(): string {
  const dateStr = new Date().toISOString().slice(2, 10).replace(/-/g, '');
  const randomSuffix = Math.random().toString(36).substring(2, 6).toUpperCase();
  return `PBX-${dateStr}-${randomSuffix}`;
}

interface PhotoboxContextType {
  screen: ScreenState;
  setScreen: (screen: ScreenState) => void;
  frames: FrameItem[];
  selectedFrame: FrameItem;
  settings: AdminSettings;
  session: VisitorSession;
  isAdminOpen: boolean;
  isComposing: boolean;
  isSleeping: boolean;
  wakeFromSleep: () => void;

  // Visitor Flow actions
  startVisitorSession: () => void;
  selectFrame: (frameId: string) => void;
  selectPhotoCount: (count: 1 | 2) => void;
  proceedToCamera: () => void;
  backToFrameSelection: () => void;
  handlePhotoCaptured: (photoBlob: Blob) => Promise<boolean>;
  removeTwoPhoto: (index: 0 | 1) => void;
  retakePhoto: () => void;
  printPhoto: () => Promise<void>;
  confirmDesktopPrintSuccess: () => void;
  retryDesktopPrint: () => void;
  resetToWelcome: () => void;

  // Admin Actions
  openAdmin: () => void;
  closeAdmin: () => void;
  updateSettings: (newSettings: AdminSettings) => void;
  uploadCustomFrame: (frameId: string, file: File) => Promise<void>;
  resetCustomFrame: (frameId: string) => Promise<void>;
}

const PhotoboxContext = createContext<PhotoboxContextType | null>(null);

export const PhotoboxProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [screen, setScreen] = useState<ScreenState>('welcome');
  const [settings, setSettingsState] = useState<AdminSettings>(loadSettings);
  const [frames, setFrames] = useState<FrameItem[]>(DEFAULT_FRAMES);
  const [isAdminOpen, setIsAdminOpen] = useState(false);
  const [isComposing, setIsComposing] = useState(false);
  const [isSleeping, setIsSleeping] = useState(false);

  const [session, setSession] = useState<VisitorSession>(() => ({
    sessionId: generateSessionId(),
    selectedFrameId: 'frame-1',
    photoCount: 1,
    firstPhotoBlob: null,
    firstPhotoUrl: null,
    secondPhotoBlob: null,
    secondPhotoUrl: null,
    capturedPhotoBlob: null,
    capturedPhotoUrl: null,
    composedPrintBlob: null,
    composedPrintBase64: null,
    composedPreviewUrl: null,
    hasPrinted: false,
    printStatus: 'idle',
    printErrorMessage: null,
    printErrorFix: null,
    createdAt: Date.now(),
  }));

  const inactivityTimerRef = useRef<number | null>(null);

  useEffect(() => startShareQueue(), []);

  const shareAttemptRef = useRef<string | null>(null);

  // Keep the display awake during a session, then let the phone sleep on an idle landing.
  useEffect(() => {
    wakeLockService.setEnabled(settings.enableWakeLock && !isSleeping);
  }, [settings.enableWakeLock, isSleeping]);

  const wakeFromSleep = useCallback(() => setIsSleeping(false), []);

  useEffect(() => {
    if (screen !== 'welcome' || isAdminOpen || isSleeping) return;

    let timer = window.setTimeout(() => setIsSleeping(true), 60_000);
    const restart = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setIsSleeping(true), 60_000);
    };
    window.addEventListener('pointerdown', restart);
    window.addEventListener('keydown', restart);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('pointerdown', restart);
      window.removeEventListener('keydown', restart);
    };
  }, [screen, isAdminOpen, isSleeping]);

  useEffect(() => {
    if (screen !== 'welcome' || isAdminOpen) setIsSleeping(false);
  }, [screen, isAdminOpen]);

  useEffect(() => {
    if (!isSleeping) return;
    window.addEventListener('keydown', wakeFromSleep, { once: true });
    return () => window.removeEventListener('keydown', wakeFromSleep);
  }, [isSleeping, wakeFromSleep]);

  // Load custom frames from IndexedDB
  const refreshFramesFromDb = useCallback(async () => {
    try {
      const customMap = await getAllCustomFrames();
      const oldTwoPhotoFrame = customMap[TWO_PHOTO_FRAME_ID];
      if (oldTwoPhotoFrame) {
        const image = new Image();
        const validSize = await new Promise<boolean>(resolve => {
          image.onload = () => resolve(image.naturalWidth === TWO_PHOTO_LAYOUT.width && image.naturalHeight === TWO_PHOTO_LAYOUT.height);
          image.onerror = () => resolve(false);
          image.src = oldTwoPhotoFrame;
        });
        if (!validSize) {
          URL.revokeObjectURL(oldTwoPhotoFrame);
          delete customMap[TWO_PHOTO_FRAME_ID];
        }
      }
      setFrames(
        DEFAULT_FRAMES.map((f) => {
          if (customMap[f.id]) {
            return {
              ...f,
              customDataUrl: customMap[f.id],
              isCustom: true,
            };
          }
          return f;
        })
      );
    } catch (e) {
      console.warn('Gagal memuat custom frames dari IndexedDB:', e);
    }
  }, []);

  useEffect(() => {
    refreshFramesFromDb();
  }, [refreshFramesFromDb]);

  // Selected frame item
  const selectedFrame =
    frames.find((f) => f.id === session.selectedFrameId) || frames[0];

  // Reset to Welcome Screen
  const resetToWelcome = useCallback(() => {
    if (session.firstPhotoUrl) URL.revokeObjectURL(session.firstPhotoUrl);
    if (session.secondPhotoUrl) URL.revokeObjectURL(session.secondPhotoUrl);
    if (session.capturedPhotoUrl) URL.revokeObjectURL(session.capturedPhotoUrl);
    if (session.composedPreviewUrl) URL.revokeObjectURL(session.composedPreviewUrl);

    setSession({
      sessionId: generateSessionId(),
      selectedFrameId: 'frame-1',
      photoCount: 1,
      firstPhotoBlob: null,
      firstPhotoUrl: null,
      secondPhotoBlob: null,
      secondPhotoUrl: null,
      shareId: undefined,
      shareError: undefined,
      capturedPhotoBlob: null,
      capturedPhotoUrl: null,
      composedPrintBlob: null,
      composedPrintBase64: null,
      composedPreviewUrl: null,
      hasPrinted: false,
      printStatus: 'idle',
      printErrorMessage: null,
      printErrorFix: null,
      createdAt: Date.now(),
    });

    setScreen('welcome');
  }, [session.firstPhotoUrl, session.secondPhotoUrl, session.capturedPhotoUrl, session.composedPreviewUrl]);

  // Inactivity timeout handler
  const resetInactivityTimer = useCallback(() => {
    if (inactivityTimerRef.current !== null) {
      window.clearTimeout(inactivityTimerRef.current);
    }

    // Only apply inactivity timeout when visitor is in middle of session (frame-selection, camera, preview)
    // Never reset during 'printing' or 'welcome' or 'admin'
    if (
      screen !== 'welcome' &&
      screen !== 'printing' &&
      screen !== 'print-confirm' &&
      screen !== 'success' &&
      !isAdminOpen
    ) {
      inactivityTimerRef.current = window.setTimeout(() => {
        console.log('Inactivity timeout reached. Resetting session to welcome screen.');
        resetToWelcome();
      }, (settings.inactivityTimeoutSeconds || 60) * 1000);
    }
  }, [screen, isAdminOpen, settings.inactivityTimeoutSeconds, resetToWelcome]);

  // Listen for user interactions to reset inactivity timer
  useEffect(() => {
    resetInactivityTimer();
    const handleActivity = () => resetInactivityTimer();
    window.addEventListener('pointerdown', handleActivity);
    window.addEventListener('keydown', handleActivity);
    return () => {
      if (inactivityTimerRef.current !== null) {
        window.clearTimeout(inactivityTimerRef.current);
      }
      window.removeEventListener('pointerdown', handleActivity);
      window.removeEventListener('keydown', handleActivity);
    };
  }, [resetInactivityTimer]);

  // 1. Start Visitor Session
  const startVisitorSession = useCallback(() => {
    if (session.firstPhotoUrl) URL.revokeObjectURL(session.firstPhotoUrl);
    if (session.secondPhotoUrl) URL.revokeObjectURL(session.secondPhotoUrl);
    // Revoke previous URLs
    if (session.capturedPhotoUrl) URL.revokeObjectURL(session.capturedPhotoUrl);
    if (session.composedPreviewUrl) URL.revokeObjectURL(session.composedPreviewUrl);

    setSession({
      sessionId: generateSessionId(),
      selectedFrameId: 'frame-1',
      photoCount: 1,
      firstPhotoBlob: null,
      firstPhotoUrl: null,
      secondPhotoBlob: null,
      secondPhotoUrl: null,
      shareId: undefined,
      shareError: undefined,
      capturedPhotoBlob: null,
      capturedPhotoUrl: null,
      composedPrintBlob: null,
      composedPrintBase64: null,
      composedPreviewUrl: null,
      hasPrinted: false,
      printStatus: 'idle',
      printErrorMessage: null,
      printErrorFix: null,
      createdAt: Date.now(),
    });

    setScreen('frame-selection');
  }, [session.firstPhotoUrl, session.secondPhotoUrl, session.capturedPhotoUrl, session.composedPreviewUrl]);

  // 2. Select Frame
  const selectFrame = useCallback((frameId: string) => {
    setSession((prev) => ({ ...prev, selectedFrameId: frameId }));
  }, []);

  const selectPhotoCount = useCallback((count: 1 | 2) => {
    setSession(prev => {
      if (prev.firstPhotoUrl) URL.revokeObjectURL(prev.firstPhotoUrl);
      if (prev.secondPhotoUrl) URL.revokeObjectURL(prev.secondPhotoUrl);
      return { ...prev, photoCount: count, selectedFrameId: count === 2 ? TWO_PHOTO_FRAME_ID : 'frame-1', firstPhotoBlob: null, firstPhotoUrl: null, secondPhotoBlob: null, secondPhotoUrl: null };
    });
  }, []);

  // 3. Proceed to Camera
  const proceedToCamera = useCallback(() => {
    setScreen('camera');
  }, []);

  const backToFrameSelection = useCallback(() => {
    setSession(prev => {
      if (prev.firstPhotoUrl) URL.revokeObjectURL(prev.firstPhotoUrl);
      if (prev.secondPhotoUrl) URL.revokeObjectURL(prev.secondPhotoUrl);
      return { ...prev, firstPhotoBlob: null, firstPhotoUrl: null, secondPhotoBlob: null, secondPhotoUrl: null };
    });
    setScreen('frame-selection');
  }, []);

  // Compose the selected capture(s) for the final print preview.
  const composeCapturedPhoto = useCallback(
    async (photoBlob: Blob) => {
      setIsComposing(true);
      const photoUrl = URL.createObjectURL(photoBlob);
      const activeFrame =
        frames.find((f) => f.id === session.selectedFrameId) || frames[0];
      const frameUrl = activeFrame.customDataUrl || activeFrame.defaultUrl;

      setSession((prev) => ({
        ...prev,
        createdAt: Date.now(),
        capturedPhotoBlob: photoBlob,
        capturedPhotoUrl: photoUrl,
        hasPrinted: false,
        printStatus: 'idle',
        printErrorMessage: null,
        printErrorFix: null,
      }));

      // Navigate to preview
      setScreen('preview');

      try {
        const freshSettings = loadSettings();
        const result = await composePhotoboxLayout({
          photoBlob,
          frameUrl,
          frameId: activeFrame.id,
          settings: freshSettings,
          sessionRef: session.sessionId,
        });

        setSession((prev) => ({
          ...prev,
          composedPrintBase64: result.cleanterBase64,
          composedPreviewUrl: result.previewUrl,
          hasPrinted: false,
        }));
      } catch (err) {
        console.error('Gagal membuat komposisi foto utama, mencoba fallback langsung:', err);
        // Robust Fallback: render square photo directly to canvas so print button is NEVER disabled
        try {
          const fallbackImg = new Image();
          const fallbackUrl = URL.createObjectURL(photoBlob);
          await new Promise((res, rej) => {
            fallbackImg.onload = res;
            fallbackImg.onerror = rej;
            fallbackImg.src = fallbackUrl;
          });
          URL.revokeObjectURL(fallbackUrl);

          const canvas = document.createElement('canvas');
          const fallbackSettings = loadSettings();
          canvas.width = fallbackSettings.printerMode === 'android-bluetooth' && fallbackSettings.paperWidth === 58 ? 384 : 576;
          canvas.height = Math.round(canvas.width * (session.photoCount === 2 ? TWO_PHOTO_LAYOUT.height / TWO_PHOTO_LAYOUT.width : 4 / 3));
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.fillStyle = '#FFFFFF';
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            if (session.photoCount === 2) {
              ctx.drawImage(fallbackImg, 0, 0, canvas.width, canvas.height);
            } else {
              const size = Math.min(fallbackImg.naturalWidth, fallbackImg.naturalHeight);
              const area = getFramePhotoArea(activeFrame.id);
              ctx.drawImage(fallbackImg,
                (fallbackImg.naturalWidth - size) / 2, (fallbackImg.naturalHeight - size) / 2, size, size,
                canvas.width * area.x / 1080, canvas.height * area.y / 1440,
                canvas.width * area.size / 1080, canvas.width * area.size / 1080);
            }
          }
          const dataUrl = canvas.toDataURL('image/png');
          const base64 = dataUrl.replace(/^data:image\/png;base64,/, '');
          setSession((prev) => ({
            ...prev,
            composedPrintBase64: base64,
            composedPreviewUrl: dataUrl,
            hasPrinted: false,
          }));
        } catch (fallbackErr) {
          console.error('Fallback komposisi juga gagal:', fallbackErr);
        }
      } finally {
        setIsComposing(false);
      }
    },
    [frames, session.selectedFrameId, session.sessionId, session.photoCount]
  );

  const handlePhotoCaptured = useCallback(async (photoBlob: Blob): Promise<boolean> => {
    if (session.photoCount === 2) {
      if (!session.firstPhotoBlob) {
        setSession(prev => ({ ...prev, firstPhotoBlob: photoBlob, firstPhotoUrl: URL.createObjectURL(photoBlob) }));
        if (!session.secondPhotoBlob) return false;
        await composeCapturedPhoto(await combineTwoPhotos(photoBlob, session.secondPhotoBlob));
        return true;
      }
      setSession(prev => ({ ...prev, secondPhotoBlob: photoBlob, secondPhotoUrl: URL.createObjectURL(photoBlob) }));
      await composeCapturedPhoto(await combineTwoPhotos(session.firstPhotoBlob, photoBlob));
      return true;
    }
    await composeCapturedPhoto(photoBlob);
    return true;
  }, [session.photoCount, session.firstPhotoBlob, session.secondPhotoBlob, composeCapturedPhoto]);

  const removeTwoPhoto = useCallback((index: 0 | 1) => {
    setSession(prev => {
      const url = index === 0 ? prev.firstPhotoUrl : prev.secondPhotoUrl;
      if (url) URL.revokeObjectURL(url);
      if (prev.capturedPhotoUrl) URL.revokeObjectURL(prev.capturedPhotoUrl);
      if (prev.composedPreviewUrl?.startsWith('blob:')) URL.revokeObjectURL(prev.composedPreviewUrl);
      const cleared = { ...prev, capturedPhotoBlob: null, capturedPhotoUrl: null, composedPrintBlob: null, composedPrintBase64: null, composedPreviewUrl: null, shareId: undefined, shareError: undefined };
      return index === 0
        ? { ...cleared, firstPhotoBlob: null, firstPhotoUrl: null }
        : { ...cleared, secondPhotoBlob: null, secondPhotoUrl: null };
    });
    setScreen('camera');
  }, []);

  // 5. Retake Photo
  const retakePhoto = useCallback(() => {
    if (session.firstPhotoUrl) URL.revokeObjectURL(session.firstPhotoUrl);
    if (session.secondPhotoUrl) URL.revokeObjectURL(session.secondPhotoUrl);
    shareAttemptRef.current = null;
    if (session.capturedPhotoUrl) URL.revokeObjectURL(session.capturedPhotoUrl);
    setSession((prev) => ({
      ...prev,
      sessionId: generateSessionId(),
      shareId: undefined,
      shareError: undefined,
      firstPhotoBlob: null,
      firstPhotoUrl: null,
      secondPhotoBlob: null,
      secondPhotoUrl: null,
      capturedPhotoBlob: null,
      capturedPhotoUrl: null,
      composedPrintBlob: null,
      composedPrintBase64: null,
      composedPreviewUrl: null,
      hasPrinted: false,
      printStatus: 'idle',
      printErrorMessage: null,
      printErrorFix: null,
    }));
    setScreen('camera');
  }, [session.firstPhotoUrl, session.secondPhotoUrl, session.capturedPhotoUrl]);

  // 6. Print Photo
  const printPhoto = useCallback(async () => {
    // Prevent double submission
    if (session.hasPrinted || session.printStatus === 'printing') {
      console.warn('[PhotoboxContext] Pencetakan sudah selesai atau sedang berjalan.');
      return;
    }

    if (!session.composedPrintBase64) {
      console.error('[PhotoboxContext] Data gambar cetak belum siap.');
      return;
    }

    // Always fetch fresh persisted settings to avoid any stale React state
    const currentSettings = loadSettings();

    console.log(
      `[PhotoboxContext] Memulai proses cetak. Mode: "${currentSettings.printerMode}", Printer: "${currentSettings.qzPrinterName}"`
    );

    setSession((prev) => ({
      ...prev,
      printStatus: 'printing',
      printErrorMessage: null,
      printErrorFix: null,
    }));
    setScreen('printing');

    // Save only the accepted capture, once across printer retries. Printing never waits for internet.
    if (session.capturedPhotoBlob && shareAttemptRef.current !== session.sessionId) {
      const sessionId = session.sessionId;
      const frame = frames.find(item => item.id === session.selectedFrameId) || frames[0];
      shareAttemptRef.current = sessionId;
      void queuePhotoShare({
        photoBlob: session.capturedPhotoBlob,
        frameUrl: frame.customDataUrl || frame.defaultUrl,
        frameId: frame.id,
        settings: currentSettings,
        sessionRef: sessionId,
      }, session.createdAt).then(job => {
        setSession(previous => previous.sessionId === sessionId ? { ...previous, shareId: job.id, shareError: undefined } : previous);
      }).catch(error => {
        if (shareAttemptRef.current === sessionId) shareAttemptRef.current = null;
        setSession(previous => previous.sessionId === sessionId ? { ...previous, shareError: error instanceof Error ? error.message : 'Gagal menyimpan foto download.' } : previous);
      });
    }

    const result = await printerService.printPhotobox({
      base64Image: session.composedPrintBase64,
      previewUrl: session.composedPreviewUrl || '',
      sessionRef: session.sessionId,
      settings: currentSettings,
    });

    if (result.success) {
      if (result.needsConfirmation) {
        // Wait for visitor/operator to confirm physical print output ("Apakah foto sudah tercetak?")
        setSession((prev) => ({
          ...prev,
          printStatus: 'confirming',
        }));
        setScreen('print-confirm');
      } else {
        // Direct confirmed print (Android Cleanter)
        setSession((prev) => ({
          ...prev,
          hasPrinted: true,
          printStatus: 'success',
        }));
        setScreen('success');
      }
    } else {
      console.error('[PhotoboxContext] Hasil cetak gagal:', result.errorMessage);
      setSession((prev) => ({
        ...prev,
        printStatus: 'error',
        printErrorMessage:
          result.errorMessage || 'Printer tidak terhubung. Silakan panggil petugas.',
        printErrorFix: result.errorFix || null,
      }));
      setScreen('print-error');
    }
  }, [
    frames,
    session.capturedPhotoBlob,
    session.selectedFrameId,
    session.createdAt,
    session.hasPrinted,
    session.printStatus,
    session.composedPrintBase64,
    session.composedPreviewUrl,
    session.sessionId,
  ]);

  // Operator confirms desktop print was physically successful
  const confirmDesktopPrintSuccess = useCallback(() => {
    setSession((prev) => ({
      ...prev,
      hasPrinted: true,
      printStatus: 'success',
    }));
    setScreen('success');
  }, []);

  // Operator reports desktop print did not finish properly; return to preview to retry
  const retryDesktopPrint = useCallback(() => {
    setSession((prev) => ({
      ...prev,
      hasPrinted: false,
      printStatus: 'idle',
      printErrorMessage: null,
      printErrorFix: null,
    }));
    setScreen('preview');
  }, []);


  // Admin Methods
  const openAdmin = useCallback(() => setIsAdminOpen(true), []);
  const closeAdmin = useCallback(() => setIsAdminOpen(false), []);

  const updateSettings = useCallback((newSettings: AdminSettings) => {
    saveSettings(newSettings);
    setSettingsState(newSettings);
  }, []);

  const uploadCustomFrame = useCallback(
    async (frameId: string, file: File) => {
      if (frameId === TWO_PHOTO_FRAME_ID) {
        if (file.type !== 'image/png') throw new Error('Bingkai dua foto harus berupa PNG.');
        const bitmap = await createImageBitmap(file);
        const valid = bitmap.width === 1080 && bitmap.height === 1440;
        bitmap.close();
        if (!valid) throw new Error('Ukuran bingkai dua foto harus 1080 × 1440 piksel.');
      }
      await saveFrameAsset(frameId, file);
      await refreshFramesFromDb();
    },
    [refreshFramesFromDb]
  );

  const resetCustomFrame = useCallback(
    async (frameId: string) => {
      await deleteFrameAsset(frameId);
      await refreshFramesFromDb();
    },
    [refreshFramesFromDb]
  );

  return (
    <PhotoboxContext.Provider
      value={{
        screen,
        setScreen,
        frames,
        selectedFrame,
        settings,
        session,
        isAdminOpen,
        isComposing,
        isSleeping,
        wakeFromSleep,
        startVisitorSession,
        selectFrame,
        selectPhotoCount,
        proceedToCamera,
        backToFrameSelection,
        handlePhotoCaptured,
        removeTwoPhoto,
        retakePhoto,
        printPhoto,
        confirmDesktopPrintSuccess,
        retryDesktopPrint,
        resetToWelcome,
        openAdmin,
        closeAdmin,
        updateSettings,
        uploadCustomFrame,
        resetCustomFrame,
      }}
    >
      {children}
    </PhotoboxContext.Provider>
  );
};

export const usePhotobox = (): PhotoboxContextType => {
  const context = useContext(PhotoboxContext);
  if (!context) {
    throw new Error('usePhotobox must be used within a PhotoboxProvider');
  }
  return context;
};
