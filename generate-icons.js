const fs = require('fs');
const path = require('path');
const sharp = require('sharp');

const dir = path.join(__dirname, 'public', 'icons');
if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

function makeSvg(size) {
  const r = size * 0.18;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#0a1628"/>
      <stop offset="100%" stop-color="#132040"/>
    </linearGradient>
  </defs>
  <rect width="${size}" height="${size}" rx="${r}" fill="url(#bg)"/>
  <g transform="translate(${size/2},${size*0.42})">
    ${[0,60,120].map(a => `<line x1="0" y1="${-size*0.18}" x2="0" y2="${size*0.18}" stroke="#00d4ff" stroke-width="${size*0.02}" stroke-linecap="round" transform="rotate(${a})"/>`).join('\n    ')}
    ${[0,60,120,180,240,300].map(a => `<line x1="0" y1="${-size*0.12}" x2="${size*0.05}" y2="${-size*0.16}" stroke="#00d4ff" stroke-width="${size*0.015}" stroke-linecap="round" transform="rotate(${a})"/>`).join('\n    ')}
    ${[0,60,120,180,240,300].map(a => `<line x1="0" y1="${-size*0.12}" x2="${-size*0.05}" y2="${-size*0.16}" stroke="#00d4ff" stroke-width="${size*0.015}" stroke-linecap="round" transform="rotate(${a})"/>`).join('\n    ')}
    <circle r="${size*0.035}" fill="#00d4ff"/>
  </g>
  <text x="${size/2}" y="${size*0.78}" text-anchor="middle" font-family="Arial,Helvetica,sans-serif" font-weight="800" font-size="${size*0.1}" fill="#ffffff" letter-spacing="${size*0.005}">GESTÃO</text>
  <text x="${size/2}" y="${size*0.9}" text-anchor="middle" font-family="Arial,Helvetica,sans-serif" font-weight="600" font-size="${size*0.065}" fill="#00d4ff" letter-spacing="${size*0.008}">A C</text>
</svg>`;
}

async function generate() {
  for (const size of [192, 512]) {
    const svg = Buffer.from(makeSvg(size));
    await sharp(svg).png().toFile(path.join(dir, `icon-${size}.png`));
    console.log(`icon-${size}.png`);
  }
  const maskable = Buffer.from(makeSvg(512));
  await sharp(maskable).png().toFile(path.join(dir, 'icon-maskable-512.png'));
  console.log('icon-maskable-512.png');
}

generate().catch(console.error);
