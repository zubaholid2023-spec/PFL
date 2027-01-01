'use strict';
const { app, BrowserWindow, Menu, session } = require('electron');
const path = require('path');

app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
if (!app.requestSingleInstanceLock()) app.quit();

let win;
function open() {
  const ses = session.defaultSession;
  // IPTV serverlari brauzerga ruxsat sarlavhasini yubormaydi; pleylist va oqimlar uchun uni o'zimiz qo'shamiz
  ses.webRequest.onHeadersReceived({ urls: ['http://*/*', 'https://*/*'] }, (d, cb) => {
    const h = {};
    for (const k of Object.keys(d.responseHeaders || {})) if (!/^access-control-allow-(origin|credentials)$/i.test(k)) h[k] = d.responseHeaders[k];
    h['Access-Control-Allow-Origin'] = ['*'];
    cb({ responseHeaders: h });
  });
  ses.setPermissionRequestHandler((wc, permission, cb) => cb(permission === 'fullscreen'));

  win = new BrowserWindow({
    width: 1280, height: 760, minWidth: 720, minHeight: 440, show: false, backgroundColor: '#0a1830', title: 'UZBEKIPTV',
    icon: path.join(__dirname, 'www', 'icon.png'),
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true, nodeIntegration: false, spellcheck: false }
  });
  // Oynada faqat dasturning o'z sahifasi ochiladi
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (e) => e.preventDefault());
  win.once('ready-to-show', () => win.show());
  win.on('closed', () => { win = null; });
  win.loadFile(path.join(__dirname, 'www', 'index.html'));
}
app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
app.whenReady().then(() => { Menu.setApplicationMenu(null); open(); });
app.on('window-all-closed', () => app.quit());
