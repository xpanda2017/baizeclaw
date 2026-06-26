/**
 * System Tray Management
 * Creates and manages the system tray icon and menu
 */
import { Tray, Menu, BrowserWindow, app, nativeImage } from 'electron';
import { join } from 'path';
import { TRAY_LABELS, type TrayLabels } from '@shared/i18n/resources';
import { resolveSupportedLanguage, type LanguageCode } from '@shared/language';
import { getSetting } from '../utils/store';

let tray: Tray | null = null;
let mainWindowRef: BrowserWindow | null = null;
let currentLanguage: LanguageCode = 'en';
let currentStatus: string | null = null;

/**
 * Resolve the icons directory path (works in both dev and packaged mode)
 */
function getIconsDir(): string {
  if (app.isPackaged) {
    return join(process.resourcesPath, 'resources', 'icons');
  }
  return join(__dirname, '../../resources/icons');
}

function applyAppName(label: string): string {
  return label.replaceAll('{{appName}}', app.name);
}

async function resolveTrayLanguage(language?: string): Promise<LanguageCode> {
  if (language) return resolveSupportedLanguage(language);
  try {
    return resolveSupportedLanguage(await getSetting('language'));
  } catch {
    return resolveSupportedLanguage(app.getLocale());
  }
}

function renderTooltip(labels: TrayLabels): string {
  if (currentStatus) {
    return applyAppName(labels.tooltipWithStatus.replaceAll('{{status}}', currentStatus));
  }
  return applyAppName(labels.tooltip);
}

function buildTrayMenu(labels: TrayLabels, mainWindow: BrowserWindow): Electron.Menu {
  const showWindow = () => {
    if (mainWindow.isDestroyed()) return;
    mainWindow.show();
    mainWindow.focus();
  };

  return Menu.buildFromTemplate([
    {
      label: applyAppName(labels.show),
      click: showWindow,
    },
    {
      type: 'separator',
    },
    {
      label: labels.gatewayStatus,
      enabled: false,
    },
    {
      label: labels.running,
      type: 'checkbox',
      checked: true,
      enabled: false,
    },
    {
      type: 'separator',
    },
    {
      label: labels.quickActions,
      submenu: [
        {
          label: labels.openChat,
          click: () => {
            if (mainWindow.isDestroyed()) return;
            mainWindow.show();
            mainWindow.webContents.send('navigate', '/');
          },
        },
        {
          label: labels.openSettings,
          click: () => {
            if (mainWindow.isDestroyed()) return;
            mainWindow.show();
            mainWindow.webContents.send('navigate', '/settings');
          },
        },
      ],
    },
    {
      type: 'separator',
    },
    {
      label: labels.checkForUpdates,
      click: () => {
        if (mainWindow.isDestroyed()) return;
        mainWindow.webContents.send('update:check');
      },
    },
    {
      type: 'separator',
    },
    {
      label: applyAppName(labels.quit),
      click: () => {
        app.quit();
      },
    },
  ]);
}

/**
 * Create system tray icon and menu
 */
export async function createTray(mainWindow: BrowserWindow, language?: string): Promise<Tray> {
  mainWindowRef = mainWindow;
  currentLanguage = await resolveTrayLanguage(language);
  const labels = TRAY_LABELS[currentLanguage];

  // Use platform-appropriate icon for system tray
  const iconsDir = getIconsDir();
  let iconPath: string;

  if (process.platform === 'win32') {
    // Windows: use .ico for best quality in system tray
    iconPath = join(iconsDir, 'icon.ico');
  } else if (process.platform === 'darwin') {
    // macOS: use Template.png for proper status bar icon
    // The "Template" suffix tells macOS to treat it as a template image
    iconPath = join(iconsDir, 'tray-icon-Template.png');
  } else {
    // Linux: use 32x32 PNG
    iconPath = join(iconsDir, '32x32.png');
  }

  let icon = nativeImage.createFromPath(iconPath);

  // Fallback to icon.png if platform-specific icon not found
  if (icon.isEmpty()) {
    icon = nativeImage.createFromPath(join(iconsDir, 'icon.png'));
    // Still try to set as template for macOS
    if (process.platform === 'darwin') {
      icon.setTemplateImage(true);
    }
  }

  // Note: Using "Template" suffix in filename automatically marks it as template image
  // But we can also explicitly set it for safety
  if (process.platform === 'darwin') {
    icon.setTemplateImage(true);
  }

  tray = new Tray(icon);

  // Set tooltip
  tray.setToolTip(renderTooltip(labels));

  // Create context menu
  tray.setContextMenu(buildTrayMenu(labels, mainWindow));

  // Click to show window (Windows/Linux)
  tray.on('click', () => {
    if (mainWindow.isDestroyed()) return;
    if (mainWindow.isVisible()) {
      mainWindow.hide();
    } else {
      mainWindow.show();
      mainWindow.focus();
    }
  });

  // Double-click to show window (Windows)
  tray.on('double-click', () => {
    if (mainWindow.isDestroyed()) return;
    mainWindow.show();
    mainWindow.focus();
  });

  return tray;
}

/**
 * Re-apply tray labels (tooltip + context menu) using the latest settings language.
 * Call this when the language setting changes at runtime.
 */
export async function refreshTray(language?: string): Promise<void> {
  if (!tray || !mainWindowRef || mainWindowRef.isDestroyed()) return;
  currentLanguage = await resolveTrayLanguage(language);
  const labels = TRAY_LABELS[currentLanguage];
  tray.setToolTip(renderTooltip(labels));
  tray.setContextMenu(buildTrayMenu(labels, mainWindowRef));
}

/**
 * Update tray tooltip with Gateway status
 */
export function updateTrayStatus(status: string): void {
  currentStatus = status;
  if (tray) {
    tray.setToolTip(renderTooltip(TRAY_LABELS[currentLanguage]));
  }
}

/**
 * Destroy tray icon
 */
export function destroyTray(): void {
  if (tray) {
    tray.destroy();
    tray = null;
  }
}