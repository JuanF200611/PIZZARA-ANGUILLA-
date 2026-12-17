const { contextBridge, ipcRenderer } = require('electron');

// Exponer API segura al renderer (index.html)
contextBridge.exposeInMainWorld('pizarraApp', {
  // Información de la app
  getVersion: () => ipcRenderer.invoke('app-version'),
  getPlatform: () => ipcRenderer.invoke('app-platform'),

  // Actualizaciones
  checkUpdates: () => ipcRenderer.invoke('check-updates'),
  installUpdate: () => ipcRenderer.invoke('install-update'),

  // Control de ventana
  showWindow: () => ipcRenderer.invoke('show-window'),
  hideWindow: () => ipcRenderer.invoke('hide-window'),
  restartApp: () => ipcRenderer.invoke('restart-app'),

  // Eventos de actualización (listeners)
  onUpdateAvailable: (callback) => {
    ipcRenderer.on('update-available', (e, info) => callback(info));
    return () => ipcRenderer.removeAllListeners('update-available');
  },
  onUpdateDownloaded: (callback) => {
    ipcRenderer.on('update-downloaded', (e, info) => callback(info));
    return () => ipcRenderer.removeAllListeners('update-downloaded');
  },
  onUpdateProgress: (callback) => {
    ipcRenderer.on('update-download-progress', (e, progress) => callback(progress));
    return () => ipcRenderer.removeAllListeners('update-download-progress');
  },
  onUpdateError: (callback) => {
    ipcRenderer.on('update-error', (e, err) => callback(err));
    return () => ipcRenderer.removeAllListeners('update-error');
  }
});

// Inyectar estilos para indicador de actualización (opcional)
contextBridge.exposeInMainWorld('injectUpdateStyles', () => {
  const style = document.createElement('style');
  style.textContent = `
    .update-toast {
      position: fixed;
      bottom: 20px;
      right: 20px;
      background: linear-gradient(135deg, #0033a0, #001a4d);
      border: 2px solid #ffcc00;
      border-radius: 12px;
      padding: 16px 24px;
      color: white;
      font-family: 'Poppins', sans-serif;
      font-weight: 600;
      box-shadow: 0 8px 32px rgba(0,0,0,0.6);
      z-index: 999999;
      animation: slideIn 0.3s ease-out;
      max-width: 350px;
    }
    @keyframes slideIn {
      from { transform: translateX(400px); opacity: 0; }
      to { transform: translateX(0); opacity: 1; }
    }
    .update-toast.hidden { display: none; }
    .update-toast .btn {
      background: #ffcc00;
      color: #001a4d;
      border: none;
      padding: 8px 16px;
      border-radius: 8px;
      font-weight: 700;
      cursor: pointer;
      margin-top: 10px;
      margin-right: 8px;
    }
    .update-toast .btn.secondary {
      background: transparent;
      color: #ffcc00;
      border: 1px solid #ffcc00;
    }
    .update-progress {
      height: 4px;
      background: rgba(255,255,255,0.2);
      border-radius: 2px;
      margin-top: 10px;
      overflow: hidden;
    }
    .update-progress-bar {
      height: 100%;
      background: #ffcc00;
      width: 0%;
      transition: width 0.3s ease;
    }
  `;
  document.head.appendChild(style);
});

// Función helper para mostrar toast de actualización
contextBridge.exposeInMainWorld('showUpdateToast', (info, onInstall, onDismiss) => {
  // Inyectar estilos si no existen
  if (!document.getElementById('update-toast-styles')) {
    const style = document.createElement('style');
    style.id = 'update-toast-styles';
    style.textContent = `
      .update-toast {
        position: fixed;
        bottom: 20px;
        right: 20px;
        background: linear-gradient(135deg, #0033a0, #001a4d);
        border: 2px solid #ffcc00;
        border-radius: 12px;
        padding: 16px 24px;
        color: white;
        font-family: 'Poppins', sans-serif;
        font-weight: 600;
        box-shadow: 0 8px 32px rgba(0,0,0,0.6);
        z-index: 999999;
        animation: slideIn 0.3s ease-out;
        max-width: 350px;
      }
      @keyframes slideIn {
        from { transform: translateX(400px); opacity: 0; }
        to { transform: translateX(0); opacity: 1; }
      }
      .update-toast .btn {
        background: #ffcc00;
        color: #001a4d;
        border: none;
        padding: 8px 16px;
        border-radius: 8px;
        font-weight: 700;
        cursor: pointer;
        margin-top: 10px;
        margin-right: 8px;
      }
      .update-toast .btn.secondary {
        background: transparent;
        color: #ffcc00;
        border: 1px solid #ffcc00;
      }
      .update-progress {
        height: 4px;
        background: rgba(255,255,255,0.2);
        border-radius: 2px;
        margin-top: 10px;
        overflow: hidden;
      }
      .update-progress-bar {
        height: 100%;
        background: #ffcc00;
        width: 0%;
        transition: width 0.3s ease;
      }
    `;
    document.head.appendChild(style);
  }

  // Remover toast anterior si existe
  const existing = document.querySelector('.update-toast');
  if (existing) existing.remove();

  const toast = document.createElement('div');
  toast.className = 'update-toast';
  toast.innerHTML = `
    <div style="display:flex; align-items:center; gap:10px; margin-bottom:8px;">
      <span style="font-size:20px;">🔄</span>
      <strong>Nueva versión disponible</strong>
    </div>
    <div style="font-size:14px; opacity:0.9; margin-bottom:10px;">
      Versión ${info.version} lista para instalar
    </div>
    <div class="update-progress" style="display:none;">
      <div class="update-progress-bar" id="update-progress-bar"></div>
    </div>
    <div style="display:flex; gap:8px; margin-top:12px;">
      <button class="btn" id="update-install-btn">Instalar y Reiniciar</button>
      <button class="btn secondary" id="update-later-btn">Después</button>
    </div>
  `;

  document.body.appendChild(toast);

  const installBtn = toast.querySelector('#update-install-btn');
  const laterBtn = toast.querySelector('#update-later-btn');
  const progressBar = toast.querySelector('.update-progress-bar');
  const progressContainer = toast.querySelector('.update-progress');

  installBtn.onclick = async () => {
    installBtn.disabled = true;
    installBtn.textContent = 'Descargando...';
    progressContainer.style.display = 'block';

    const cleanupProgress = window.pizarraApp.onUpdateProgress((progress) => {
      progressBar.style.width = `${Math.round(progress.percent)}%`;
      installBtn.textContent = `Descargando ${Math.round(progress.percent)}%...`;
    });

    const cleanupDownloaded = window.pizarraApp.onUpdateDownloaded(() => {
      cleanupProgress();
      cleanupDownloaded();
      installBtn.textContent = 'Instalando...';
      window.pizarraApp.installUpdate();
    });

    await window.pizarraApp.installUpdate();
  };

  laterBtn.onclick = () => {
    toast.remove();
    if (onDismiss) onDismiss();
  };

  return () => toast.remove();
});