const { app, BrowserWindow, protocol, net, Menu } = require('electron');
const path = require('path');
const { pathToFileURL } = require('url');
// Game folders sit next to the .exe
const root = path.resolve(__dirname, '..', '..');
protocol.registerSchemesAsPrivileged([{ scheme: 'game', privileges: { standard: true, secure: true, supportFetchAPI: true } }]);
app.commandLine.appendSwitch('force_high_performance_gpu');
app.whenReady().then(() => {
  protocol.handle('game', req => {
    const file = path.join(root, decodeURIComponent(new URL(req.url).pathname));
    if (!file.startsWith(root + path.sep)) return new Response('', { status: 403 });
    return net.fetch(pathToFileURL(file).toString());
  });
  Menu.setApplicationMenu(null);
  const win = new BrowserWindow({ width: 1400, height: 850, title: 'Stellar Fiscal Command', backgroundColor: '#0b1120' });
  win.webContents.on('before-input-event', (e, i) => { if (i.type === 'keyDown' && i.key === 'F11') win.setFullScreen(!win.isFullScreen()); });
  win.maximize();
  win.loadURL('game://app/index.html');
  if (process.env.SHOT) {
    win.webContents.on('console-message', (e, l, m) => l >= 2 && console.log('PAGE', m.slice(0, 200)));
    setTimeout(async () => { require('fs').writeFileSync(process.env.SHOT, (await win.webContents.capturePage()).toPNG()); app.quit(); }, 25000);
  }
});
app.on('window-all-closed', () => app.quit());
