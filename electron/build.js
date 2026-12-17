/**
 * Script de build automatizado para Pizarra Anguilla
 * Uso: node build.js [opciones]
 *
 * Opciones:
 *   --publish     Publicar release en GitHub
 *   --portable    Crear también versión portable
 *   --version     Especificar versión (ej: --version 1.0.1)
 */

const { execSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const args = process.argv.slice(2);
const shouldPublish = args.includes('--publish');
const shouldPortable = args.includes('--portable');
const versionArg = args.find(a => a.startsWith('--version='));
const customVersion = versionArg ? versionArg.split('=')[1] : null;

const electronDir = __dirname;
const projectRoot = path.join(electronDir, '..');
const packageJsonPath = path.join(electronDir, 'package.json');

function run(cmd, options = {}) {
  console.log(`🔧 ${cmd}`);
  try {
    execSync(cmd, {
      cwd: electronDir,
      stdio: 'inherit',
      ...options
    });
    return true;
  } catch (e) {
    console.error(`❌ Error ejecutando: ${cmd}`);
    return false;
  }
}

function updateVersion(newVersion) {
  const pkg = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8'));
  pkg.version = newVersion;
  fs.writeFileSync(packageJsonPath, JSON.stringify(pkg, null, 2));
  console.log(`📦 Versión actualizada a: ${newVersion}`);
}

async function main() {
  console.log('🚀 ==========================================');
  console.log('🚀  BUILD PIZARRA ANGUILLA - DESKTOP APP');
  console.log('🚀 ==========================================\n');

  // 1. Verificar dependencias
  console.log('📋 Verificando dependencias...');
  if (!fs.existsSync(path.join(electronDir, 'node_modules'))) {
    console.log('📦 Instalando dependencias...');
    if (!run('npm install')) process.exit(1);
  }

  // 2. Crear icono si no existe
  const iconPath = path.join(electronDir, 'assets', 'icon.ico');
  if (!fs.existsSync(iconPath)) {
    console.log('🎨 Creando icono...');
    if (!run('node create-icon.js')) {
      console.warn('⚠️ No se pudo crear icono, continuando...');
    }
  }

  // 3. Actualizar versión si se especificó
  if (customVersion) {
    updateVersion(customVersion);
  }

  // 4. Copiar archivos necesarios al directorio electron
  console.log('📁 Copiando archivos de la app...');
  const filesToCopy = [
    'index.html',
    'nuevologo.png',
    'nuevologo2.png',
    'anguilla.png',
    'logoreal.png',
    'lotekalogo.png',
    'fondo.png',
    'qrtelegram.png'
  ];

  for (const file of filesToCopy) {
    const src = path.join(projectRoot, file);
    const dest = path.join(electronDir, file);
    if (fs.existsSync(src)) {
      fs.copyFileSync(src, dest);
      console.log(`   ✓ ${file}`);
    }
  }

  // 5. Build principal (NSIS Installer)
  console.log('\n🏗️  Building installer (NSIS)...');
  const buildCmd = `npm run build:win${shouldPublish ? ' -- --publish=always' : ''}`;
  if (!run(buildCmd)) process.exit(1);

  // 6. Build portable (opcional)
  if (shouldPortable) {
    console.log('\n📦 Building portable version...');
    if (!run('npm run build:portable')) process.exit(1);
  }

  // 7. Mostrar resultados
  const distDir = path.join(electronDir, 'dist');
  if (fs.existsSync(distDir)) {
    const files = fs.readdirSync(distDir);
    console.log('\n✅ ==========================================');
    console.log('✅  BUILD COMPLETADO');
    console.log('✅ ==========================================');
    console.log('\n📂 Archivos generados en: dist/');
    files.forEach(f => {
      const stats = fs.statSync(path.join(distDir, f));
      const size = (stats.size / 1024 / 1024).toFixed(1);
      console.log(`   📄 ${f} (${size} MB)`);
    });

    if (shouldPublish) {
      console.log('\n🚀 Publicado en GitHub Releases');
    }
  }
}

main().catch(console.error);