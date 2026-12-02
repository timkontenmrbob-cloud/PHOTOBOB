export type ScreenState =
  | 'welcome'
  | 'frame-selection'
  | 'camera'
  | 'preview'
  | 'printing'
  | 'print-confirm'
  | 'success'
  | 'print-error';

export type PrinterMode = 'windows-qz' | 'windows-usb' | 'android-bluetooth';

export interface FrameItem {
  id: string; // 'frame-1' | 'frame-2' | 'frame-3'
  name: string; // Display name, e.g. Polaroid, Music Player, Instagram
  styleName: string; // Style label used in admin settings
  defaultUrl: string;
  customDataUrl?: string; // from IndexedDB if uploaded
  isCustom?: boolean;
}

export interface PrintCalibration {
  brightness: number;
  contrast: number;
  gamma: number;
  shadowLift?: number; // 0–1, lifts dark photo areas before frame artwork is applied
  method: 'original' | 'color' | 'grayscale' | 'diffusion' | 'threshold';
  threshold: number;
}

export interface AdminSettings {
  printOriginalPhoto?: boolean;
  printCalibration?: PrintCalibration;
  appTitle: string;
  showHeader: boolean; // default false, if false header is omitted and photo starts at top edge (0mm top space)
  showFooter: boolean; // default false, if false footer is omitted (zero bottom space, saves paper)
  headerText: string;
  footerText: string;
  showDate: boolean;
  showSessionCode: boolean;
  adminPin: string;

  // Active Printing Mode:
  // 'windows-qz' (Windows Automatic Silent Printing via QZ Tray - Recommended for Windows testing)
  // 'windows-usb' (Windows Browser Printing dialog via window.print - Fallback)
  // 'android-bluetooth' (Samsung A35 / VSC TM-80D via Cleanter bridge)
  printerMode: PrinterMode;

  // QZ Tray Automatic Printing Configuration (Windows iWare IW D260UL)
  qzPrinterName: string; // Exact Windows printer name (e.g. 'iWare IW D260UL' or 'POS-80')
  qzHost: string; // default 'localhost'
  qzPort: number; // default 8182 (secure) or 8181
  qzUseSecure: boolean; // default true on https, false on http
  qzCertificateUrl: string; // optional URL to fetch X.509 certificate PEM
  qzSignatureEndpoint: string; // optional URL for SHA-512 signing
  qzUseRawEscpos: boolean; // false = driver raster mode (default), true = direct ESC/POS bytes
  qzFeedAndCut: boolean; // default true (send feed & paper cut)

  // Windows USB Browser Configuration (iWare IW D260UL / 80mm ESC/POS)
  windowsPaperWidthMm: number; // default 80 mm
  windowsPrintableWidthMm: number; // default 72 mm
  windowsPageHeightMm: number; // default 120 mm (adjustable)
  windowsMarginMm: number; // default 0 mm

  // Thermal Print Calibration (Raster & Composition)
  paperWidth: number; // 80 or 58 mm
  rasterDotWidth: number; // 576 (72mm at 203 DPI), 512, 384, 640 or custom
  marginHorizontal: number; // in dots/px
  headerHeight: number; // in dots/px
  footerHeight: number; // in dots/px
  brightness: number; // preview and print adjustment, default 1.15
  contrast: number; // preview and print multiplier, default 1.0
  feedLines: number; // blank lines to feed, default 3
  cutPaper: boolean; // default false

  // Printer Bridge (Android Bluetooth)
  cleanterBaseUrl: string; // default "http://localhost:9100"
  mockPrinter: boolean; // default false for production, dev simulation

  // Kiosk Behavior
  autoResetSeconds: number; // default 8
  inactivityTimeoutSeconds: number; // default 60
  enableWakeLock: boolean; // default true
}

export interface CleanterPrinterInfo {
  connected: boolean;
  name?: string;
  address?: string;
  problem?: string | null;
}

export interface CleanterHealthResponse {
  status: string;
  version?: string;
  printer?: CleanterPrinterInfo;
}

export interface CleanterBlockText {
  type: 'text';
  text: string;
  align?: 'left' | 'center' | 'right';
  bold?: boolean;
  underline?: boolean;
  size?: 'small' | 'normal' | 'large';
}

export interface CleanterBlockImage {
  type: 'image';
  base64: string; // RAW base64 PNG without data URL prefix
  align?: 'left' | 'center' | 'right';
  dither?: boolean;
}

export interface CleanterBlockFeed {
  type: 'feed';
  lines?: number;
}

export interface CleanterBlockDivider {
  type: 'divider';
  char?: string;
}

export type CleanterBlock =
  | CleanterBlockText
  | CleanterBlockImage
  | CleanterBlockFeed
  | CleanterBlockDivider;

export interface CleanterPrintRequest {
  paperWidth?: number;
  cut?: boolean;
  reference?: string;
  content: CleanterBlock[];
}

export interface CleanterPrintResponse {
  status: 'printed' | 'queued';
  jobId?: string;
}

export interface CleanterErrorResponse {
  error: string;
  detail?: string;
  fix?: string;
}

export interface PrintResult {
  success: boolean;
  needsConfirmation?: boolean; // For windows-usb where browser print dialog opened and needs confirmation
  jobId?: string;
  errorMessage?: string;
  errorFix?: string;
  isMock?: boolean;
}

export interface PrintJobParams {
  base64Image: string;
  previewUrl: string;
  sessionRef: string;
  settings: AdminSettings;
}

export interface PrinterAdapter {
  readonly id: PrinterMode;
  readonly name: string;
  checkHealth(settings: AdminSettings): Promise<{
    ready: boolean;
    info?: string;
    error?: string;
  }>;
  print(params: PrintJobParams): Promise<PrintResult>;
}

export interface VisitorSession {
  shareId?: string;
  shareError?: string;
  sessionId: string;
  selectedFrameId: string;
  photoCount: 1 | 2;
  firstPhotoBlob: Blob | null;
  firstPhotoUrl: string | null;
  secondPhotoBlob: Blob | null;
  secondPhotoUrl: string | null;
  capturedPhotoBlob: Blob | null;
  capturedPhotoUrl: string | null;
  composedPrintBlob: Blob | null;
  composedPrintBase64: string | null;
  composedPreviewUrl: string | null;
  hasPrinted: boolean;
  printStatus: 'idle' | 'printing' | 'confirming' | 'success' | 'error';
  printErrorMessage: string | null;
  printErrorFix: string | null;
  createdAt: number;
}
