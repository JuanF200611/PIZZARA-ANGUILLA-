# Pizarra Anguilla - Electron Desktop App

Aplicación de escritorio nativa para Windows que ejecuta la Pizarra Anguilla a pantalla completa con auto-inicio y actualizaciones automáticas desde GitHub.

## 🚀 Características

| Característica | Descripción |
|----------------|-------------|
| **Pantalla completa real** | Modo kiosco sin bordes, sin barra de tareas visible |
| **Auto-inicio Windows** | Se ejecuta al encender la PC (minimizada en bandeja) |
| **Actualizaciones automáticas** | Verifica GitHub cada hora, descarga e instala solo |
| **Bandeja del sistema** | Icono en tray para mostrar/ocultar/salir |
| **Instalador profesional** | NSIS con asistente, desinstalador, auto-inicio |
| **Versión portable** | Ejecutable único sin instalación |
| **Bloqueo de teclas** | Previene F11, Alt+F4, Escape, Win, etc. en producción |
| **Single instance** | Solo una instancia corriendo |

## 📋 Requisitos

- Windows 10/11 (x64)
- Node.js 18+ (solo para desarrollo/build)
- Git (para clonar)

## 🛠️ Desarrollo

```bash
# 1. Entrar al directorio electron
cd electron

# 2. Instalar dependencias
npm install

# 3. Crear icono (requiere sharp)
node create-icon.js

# 4. Ejecutar en modo desarrollo
npm run dev
```

## 🏗️ Build (Generar ejecutables)

### Opción A: Script automatizado (recomendado)

```bash
cd electron

# Build solo instalador
node build.js

# Build instalador + portable
node build.js --portable

# Build + publicar en GitHub (requiere token)
node build.js --portable --publish

# Build con versión específica
node build.js --version 1.0.1 --portable
```

### Opción B: Comandos npm directos

```bash
cd electron

# Instalador NSIS
npm run build:win

# Versión portable
npm run build:portable

# Ambos
npm run build:win && npm run build:portable
```

## 📦 Resultado del Build

```
electron/dist/
├── Pizarra-Anguilla-1.0.0-Setup.exe      # Instalador completo (~80-120 MB)
├── Pizarra-Anguilla-1.0.0-portable.exe   # Portable (~80-120 MB)
└── *.blockmap                            # Para actualizaciones diferenciales
```

## 🔄 Sistema de Actualizaciones (GitHub)

### Configuración requerida

Edita `electron/package.json`:
```json
"build": {
  "publish": {
    "provider": "github",
    "owner": "TU_USUARIO_GITHUB",    // ← Tu usuario
    "repo": "PIZZARA-ANGUILLA"       // ← Tu repo
  }
}
```

En `electron/main.js`:
```javascript
const GITHUB_OWNER = 'TU_USUARIO_GITHUB';
const GITHUB_REPO = 'PIZZARA-ANGUILLA';
```

### Flujo de actualización

1. **Push tag** `v1.0.1` → GitHub Actions compila y sube release
2. **App en clientes** verifica cada hora (o al iniciar)
3. **Descarga silenciosa** en segundo plano
4. **Notifica al usuario** con toast "Nueva versión lista"
5. **Click "Instalar y Reiniciar"** → Cierra, instala, vuelve a abrir

## 🚀 GitHub Actions (Build automático)

El workflow `.github/workflows/release.yml` hace todo automático:

```bash
# Crear release:
git tag v1.0.1
git push origin v1.0.1
```

Esto dispara:
1. ✅ Checkout + setup Node
2. ✅ Install deps + crear icono
3. ✅ Copiar archivos app
4. ✅ Build NSIS + Portable
5. ✅ Crear Release en GitHub con ambos .exe
6. ✅ Subir artifacts

## 📁 Estructura del proyecto

```
PIZZARA-ANGUILLA/
├── index.html              # Tu app principal (se copia al build)
├── nuevologo.png           # Assets (se copian al build)
├── anguilla.png
├── ...
├── electron/
│   ├── main.js             # Proceso principal (ventana, tray, updater)
│   ├── preload.js          # Bridge seguro renderer ↔ main
│   ├── create-icon.js      # Genera .ico desde .png
│   ├── build.js            # Script de build automatizado
│   ├── package.json        # Config Electron + electron-builder
│   ├── assets/
│   │   ├── icon.ico        # Icono app (generado)
│   │   ├── installer.nsh   # Script NSIS personalizado
│   │   └── license.txt     # Licencia instalador
│   └── dist/               # Salida (gitignored)
└── .github/workflows/
    └── release.yml         # CI/CD automático
```

## ⚙️ Configuración importante

### En `main.js` - Personaliza:

```javascript
const GITHUB_OWNER = 'TU_USUARIO_GITHUB';    // ← Tu usuario GitHub
const GITHUB_REPO = 'PIZZARA-ANGUILLA';       // ← Tu repo
const GITHUB_BRANCH = 'main';                  // Rama a vigilar
const UPDATE_CHECK_INTERVAL = 60 * 60 * 1000;  // 1 hora
const FORCE_UPDATE_CHECK_ON_START = true;      // Verificar al iniciar
```

### En `package.json` - Metadata:

```json
{
  "name": "pizarra-anguilla",
  "version": "1.0.0",
  "build": {
    "appId": "com.bancaskiko.pizarraanguilla",
    "productName": "Pizarra Anguilla",
    "publish": {
      "provider": "github",
      "owner": "TU_USUARIO_GITHUB",
      "repo": "PIZZARA-ANGUILLA"
    }
  }
}
```

## 🔧 Solución de problemas

| Problema | Solución |
|----------|----------|
| "No se encuentra index.html" | Verifica que `build.js` copió los archivos a `electron/` |
| Icono no aparece | Ejecuta `node create-icon.js` (requiere `npm install sharp`) |
| Actualización no funciona | Verifica `GITHUB_OWNER/REPO` en main.js y package.json |
| App no auto-inicia | Ejecuta instalador como admin; revisa `shell:startup` |
| Pantalla no llena | Verifica `fullscreen: true` y `kiosk: true` en main.js |

## 📝 Licencia

Ver `electron/assets/license.txt`

## 👨‍💻 Autor

Bancas Kiko - Sistema Pizarra Anguilla