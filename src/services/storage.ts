import { AdminSettings } from '../types';

const SETTINGS_KEY = 'photobox_admin_settings_v5';
const XS80BT_PRESET_KEY = 'photobox_xs80bt_preset_v4';
const PREVIOUS_XS80BT_PRESET_KEY = 'photobox_xs80bt_preset_v3';
const SECOND_XS80BT_PRESET_KEY = 'photobox_xs80bt_preset_v2';
const FIRST_XS80BT_PRESET_KEY = 'photobox_xs80bt_preset_v1';
const XS80BT_SHADOW_KEY = 'photobox_xs80bt_shadow_v1';
const XS80BT_CALIBRATION = {
  brightness: 1.15, contrast: 0.8, gamma: 1.1, shadowLift: 1, method: 'grayscale' as const, threshold: 128,
};

function isMobilePlatform(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /Android|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
}

const mobileDefault = isMobilePlatform();

function applyXS80BTPreset(settings: AdminSettings): AdminSettings {
  return {
    ...settings,
    paperWidth: 80, rasterDotWidth: 576, marginHorizontal: 0,
    showHeader: false, headerHeight: 0, showFooter: false, footerHeight: 0,
    cutPaper: true, feedLines: 1, mockPrinter: false,
    printOriginalPhoto: false, printCalibration: { ...XS80BT_CALIBRATION },
  };
}

export const DEFAULT_SETTINGS: AdminSettings = {
  printOriginalPhoto: !mobileDefault,
  printCalibration: mobileDefault ? { ...XS80BT_CALIBRATION } : undefined,
  appTitle: 'PHOTOBOB',
  showHeader: false, // Default false: completely remove header to save paper
  showFooter: false, // Default false: completely remove footer to save paper
  headerText: 'PHOTOBOX MEMORY',
  footerText: 'Capture Your Moment',
  showDate: false,
  showSessionCode: false,
  adminPin: '1234',

  // Active printer mode: STRICT DEFAULT is 'windows-qz' on desktop, 'android-bluetooth' on mobile
  // 'windows-usb' (window.print()) is ONLY active if explicitly selected by admin.
  printerMode: mobileDefault ? 'android-bluetooth' : 'windows-qz',

  // QZ Tray Automatic Printing Configuration (Windows iWare IW D260UL)
  qzPrinterName: 'iWare IW D260UL',
  qzHost: 'localhost',
  qzPort: 8181, // Default documented secure port for QZ Tray is 8181 (WSS)
  qzUseSecure: typeof window !== 'undefined' && window.location.protocol === 'https:',
  qzCertificateUrl: '',
  qzSignatureEndpoint: '',
  qzUseRawEscpos: false, // QZ prints grayscale images through the installed Windows driver
  qzFeedAndCut: true,

  // Windows USB Browser Configuration (iWare IW D260UL / 80mm ESC/POS)
  windowsPaperWidthMm: 80,
  windowsPrintableWidthMm: 72,
  windowsPageHeightMm: 80, // default compact 80mm receipt length
  windowsMarginMm: 0, // default 0mm for continuous thermal roll

  // Thermal Print Calibration (Raster & Canvas)
  paperWidth: 80,
  rasterDotWidth: 576, // 72mm at 203 DPI = 576 dots
  marginHorizontal: mobileDefault ? 0 : 16,
  headerHeight: 0, // 0px: header removed for automatic paper savings
  footerHeight: 0, // 0px: footer removed for automatic paper savings
  brightness: 1.15,
  contrast: 1.0,
  feedLines: mobileDefault ? 1 : 2,
  cutPaper: mobileDefault,

  // Printer Bridge (Android Bluetooth)
  cleanterBaseUrl: 'http://localhost:9100',
  mockPrinter: false,

  autoResetSeconds: 8,
  inactivityTimeoutSeconds: 60,
  enableWakeLock: true,
};

// Replace the former high-contrast preset, retaining deliberately customized values.
function migratePhotoCalibration(settings: AdminSettings): AdminSettings {
  if (settings.brightness === 1.05 && settings.contrast === 1.25) {
    return { ...settings, brightness: DEFAULT_SETTINGS.brightness, contrast: DEFAULT_SETTINGS.contrast };
  }
  return settings;
}

function migrateXS80BTPreset(settings: AdminSettings): AdminSettings {
  if (!mobileDefault || settings.printerMode !== 'android-bluetooth' || settings.paperWidth !== 80 || localStorage.getItem(XS80BT_PRESET_KEY)) {
    return settings;
  }
  const previousPresetApplied = localStorage.getItem(PREVIOUS_XS80BT_PRESET_KEY) === '1';
  const secondPresetApplied = localStorage.getItem(SECOND_XS80BT_PRESET_KEY) === '1';
  const firstPresetApplied = localStorage.getItem(FIRST_XS80BT_PRESET_KEY) === '1';
  const calibration = settings.printCalibration;
  const previousCalibration = calibration?.brightness === 1 && calibration.contrast === 0.95 &&
    calibration.gamma === 1 && calibration.method === 'color';
  const secondCalibration = calibration?.brightness === 1.25 && calibration.contrast === 0.7 &&
    calibration.gamma === 1.2 && calibration.method === 'grayscale';
  const firstCalibration = calibration?.brightness === 1.35 && calibration.contrast === 0.5 &&
    calibration.gamma === 1.35 && calibration.method === 'grayscale';
  const autoPresetApplied = previousPresetApplied || secondPresetApplied || firstPresetApplied;
  if (autoPresetApplied && (
    settings.printOriginalPhoto !== false || !(
      previousPresetApplied ? previousCalibration : secondPresetApplied ? secondCalibration : firstCalibration
    )
  )) {
    localStorage.setItem(XS80BT_PRESET_KEY, '1');
    return settings;
  }
  const updated = autoPresetApplied
    ? { ...settings, printOriginalPhoto: false, printCalibration: { ...XS80BT_CALIBRATION } }
    : applyXS80BTPreset(settings);
  saveSettings(updated);
  localStorage.setItem(XS80BT_PRESET_KEY, '1');
  return updated;
}

function migrateXS80BTShadows(settings: AdminSettings): AdminSettings {
  if (!mobileDefault || settings.printerMode !== 'android-bluetooth' || settings.paperWidth !== 80 || localStorage.getItem(XS80BT_SHADOW_KEY)) {
    return settings;
  }
  const calibration = settings.printCalibration;
  const usesPreviousDefault = localStorage.getItem(XS80BT_PRESET_KEY) === '1' &&
    settings.printOriginalPhoto === false && calibration?.brightness === 1.15 &&
    calibration.contrast === 0.8 && calibration.gamma === 1.1 && calibration.method === 'grayscale' &&
    !calibration.shadowLift;
  const updated = usesPreviousDefault
    ? { ...settings, printCalibration: { ...calibration, shadowLift: 1 } }
    : settings;
  if (usesPreviousDefault) saveSettings(updated);
  localStorage.setItem(XS80BT_SHADOW_KEY, '1');
  return updated;
}

export function loadSettings(): AdminSettings {
  try {
    // 1. Check v5
    let raw = localStorage.getItem(SETTINGS_KEY);

    // 2. Migration from older versions (v4, v3)
    if (!raw) {
      const olderRaw =
        localStorage.getItem('photobox_admin_settings_v4') ||
        localStorage.getItem('photobox_admin_settings_v3');

      if (olderRaw) {
        try {
          const oldParsed = JSON.parse(olderRaw);
          // If running on desktop, ensure default is windows-qz instead of stale windows-usb
          const migratedMode = isMobilePlatform()
            ? 'android-bluetooth'
            : oldParsed.printerMode === 'windows-usb'
            ? 'windows-qz'
            : oldParsed.printerMode || 'windows-qz';

          const migrated: AdminSettings = {
            ...DEFAULT_SETTINGS,
            ...oldParsed,
            printerMode: migratedMode,
            qzPort: 8181,
          };
          const calibrated = migrateXS80BTShadows(migrateXS80BTPreset(migratePhotoCalibration(migrated)));
          saveSettings(calibrated);
          console.log('[Storage] Pengaturan dimigrasikan ke v5 dengan mode aktif:', migrated.printerMode);
          return calibrated;
        } catch {
          // ignore parse error
        }
      }
      return migrateXS80BTShadows(migrateXS80BTPreset(DEFAULT_SETTINGS));
    }

    const parsed = JSON.parse(raw);
    const resolvedMode =
      parsed.printerMode || (isMobilePlatform() ? 'android-bluetooth' : 'windows-qz');

    const showHeader = parsed.showHeader !== undefined ? parsed.showHeader : false;
    const showFooter = parsed.showFooter !== undefined ? parsed.showFooter : false;

    return migrateXS80BTShadows(migrateXS80BTPreset(migratePhotoCalibration({
      ...DEFAULT_SETTINGS,
      ...parsed,
      appTitle: !parsed.appTitle || parsed.appTitle === 'PHOTOBOX' ? 'PHOTOBOB' : parsed.appTitle,
      showHeader,
      showFooter,
      headerHeight: showHeader ? (parsed.headerHeight || 40) : 0,
      footerHeight: showFooter ? (parsed.footerHeight || 70) : 0,
      qzUseRawEscpos: parsed.qzUseRawEscpos === true,
      printerMode: resolvedMode,
      // Ensure correct port 8181 for secure QZ Tray
      qzPort: parsed.qzPort === 8182 ? 8181 : (parsed.qzPort || 8181),
    })));
  } catch (error) {
    console.warn('Failed to parse settings from localStorage, using defaults', error);
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: AdminSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    console.log(`[Storage] Pengaturan disimpan ke ${SETTINGS_KEY}. Mode: ${settings.printerMode}, Printer: ${settings.qzPrinterName}`);
  } catch (error) {
    console.error('Failed to save settings to localStorage', error);
  }
}

export function resetSettingsToDefault(): AdminSettings {
  saveSettings(DEFAULT_SETTINGS);
  return DEFAULT_SETTINGS;
}
