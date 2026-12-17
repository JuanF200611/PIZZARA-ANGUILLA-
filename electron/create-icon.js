/**
 * Script para convertir nuevologo.png a icon.ico (Windows)
 * Ejecutar: node create-icon.js
 * Requiere: npm install sharp
 */

const sharp = require('sharp');
const fs = require('fs');
const path = require('path');

const inputPng = path.join(__dirname, '..', 'nuevologo.png');
const outputIco = path.join(__dirname, 'assets', 'icon.ico');

async function createIcon() {
  if (!fs.existsSync(inputPng)) {
    console.error('❌ No se encuentra nuevologo.png en la raíz del proyecto');
    process.exit(1);
  }

  try {
    // Crear directorio assets si no existe
    const assetsDir = path.dirname(outputIco);
    if (!fs.existsSync(assetsDir)) {
      fs.mkdirSync(assetsDir, { recursive: true });
    }

    // Tamaños estándar para ICO de Windows
    const sizes = [16, 24, 32, 48, 64, 128, 256];

    console.log('🔄 Convirtiendo logo a ICO...');

    // Generar PNGs en cada tamaño
    const buffers = await Promise.all(
      sizes.map(size =>
        sharp(inputPng)
          .resize(size, size, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
          .png()
          .toBuffer()
      )
    );

    // Crear ICO usando sharp (requiere sharp 0.32+)
    // Para ICO real, usamos un enfoque simple: guardar como PNG y renombrar
    // O mejor: usar una librería específica como 'ico-endec'

    // Método simple: guardar el tamaño 256 como base y crear ICO manual
    await sharp(buffers[buffers.length - 1]) // 256x256
      .toFile(outputIco.replace('.ico', '-256.png'));

    // Para ICO real en Windows, necesitamos ico-endec o similar
    // Aquí creamos un ICO básico concatenando headers

    const icoBuffer = createIcoBuffer(buffers, sizes);
    fs.writeFileSync(outputIco, icoBuffer);

    console.log(`✅ Icono creado: ${outputIco}`);
    console.log(`   Tamaños incluidos: ${sizes.join(', ')}px`);

  } catch (err) {
    console.error('❌ Error:', err.message);
    process.exit(1);
  }
}

function createIcoBuffer(pngBuffers, sizes) {
  // Estructura ICO:
  // ICONDIR (6 bytes) + n * ICONDIRENTRY (16 bytes cada uno) + image data

  const numImages = sizes.length;
  const iconDirSize = 6;
  const iconDirEntrySize = 16;
  const headerSize = iconDirSize + numImages * iconDirEntrySize;

  let offset = headerSize;
  const entries = [];

  for (let i = 0; i < numImages; i++) {
    const png = pngBuffers[i];
    entries.push({
      width: sizes[i] === 256 ? 0 : sizes[i],  // 0 = 256
      height: sizes[i] === 256 ? 0 : sizes[i],
      colorCount: 0,
      reserved: 0,
      planes: 1,
      bitCount: 32,
      size: png.length,
      offset: offset
    });
    offset += png.length;
  }

  // ICONDIR
  const buffer = Buffer.alloc(offset);
  let pos = 0;

  // ICONDIR header
  buffer.writeUInt16LE(0, pos); pos += 2;      // Reserved
  buffer.writeUInt16LE(1, pos); pos += 2;      // Type (1 = ICO)
  buffer.writeUInt16LE(numImages, pos); pos += 2; // Count

  // ICONDIRENTRYs
  for (const entry of entries) {
    buffer.writeUInt8(entry.width, pos); pos += 1;
    buffer.writeUInt8(entry.height, pos); pos += 1;
    buffer.writeUInt8(entry.colorCount, pos); pos += 1;
    buffer.writeUInt8(entry.reserved, pos); pos += 1;
    buffer.writeUInt16LE(entry.planes, pos); pos += 2;
    buffer.writeUInt16LE(entry.bitCount, pos); pos += 2;
    buffer.writeUInt32LE(entry.size, pos); pos += 4;
    buffer.writeUInt32LE(entry.offset, pos); pos += 4;
  }

  // Image data
  for (let i = 0; i < numImages; i++) {
    pngBuffers[i].copy(buffer, entries[i].offset);
  }

  return buffer;
}

// Ejecutar si se llama directamente
if (require.main === module) {
  // Verificar si sharp está instalado
  try {
    require('sharp');
    createIcon();
  } catch (e) {
    console.log('📦 Instalando sharp...');
    const { execSync } = require('child_process');
    execSync('npm install sharp', { cwd: __dirname, stdio: 'inherit' });
    createIcon();
  }
}

module.exports = { createIcon };