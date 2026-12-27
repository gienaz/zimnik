import * as THREE from 'three';

// Printed and backlit markings. Dimensions in millimetres, painted once at startup.
function print(w, h, scale, paint) {
  const el = document.createElement('canvas');
  el.width = w * scale;
  el.height = h * scale;
  const g = el.getContext('2d');
  g.scale(scale, scale);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineCap = 'round';
  paint(g);
  const texture = new THREE.CanvasTexture(el);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function disc(g, x, y, r, color) {
  g.beginPath();
  g.arc(x, y, r, 0, 2 * Math.PI);
  g.fillStyle = color;
  g.fill();
}

function box(g, x, y, w, h, color, r = 1) {
  g.fillStyle = color;
  g.beginPath();
  g.roundRect(x, y, w, h, r);
  g.fill();
}

function label(g, x, y, s, size, color, family = 'Arial') {
  g.fillStyle = color;
  g.font = 'bold ' + size + 'px ' + family;
  g.fillText(s, x, y);
}

const amber = '#ffb36a';
const cream = '#ffce96';

function dial(g, x, y, r, count, labels, start, sweep, redIndex, title) {
  g.save();
  g.translate(x, y);
  const rim = g.createLinearGradient(0, -r, 0, r);
  rim.addColorStop(0, '#080608');
  rim.addColorStop(0.6, '#151012');
  rim.addColorStop(1, '#51382a');
  disc(g, 0, 0, r + 2.3, rim);
  disc(g, 0, 0, r + 1.2, '#020204');
  const light = g.createRadialGradient(0, 2, 2, 0, 2, r);
  light.addColorStop(0, '#110f10');
  light.addColorStop(0.62, '#1c1111');
  light.addColorStop(0.88, '#311710');
  light.addColorStop(1, '#130c0d');
  disc(g, 0, 0, r, light);
  g.shadowColor = '#ff5200';
  g.shadowBlur = 9;
  const spacing = count / (labels.length - 1);
  for (let i = 0; i <= count; i++) {
    const angle = (start + sweep * i / count) * Math.PI / 180;
    const u = Math.cos(angle), v = Math.sin(angle);
    const large = i % spacing === 0;
    const red = i >= redIndex;
    const long = large ? r * 0.145 : r * (red ? 0.12 : 0.065);
    g.strokeStyle = red ? '#ff3821' : large ? cream : amber;
    g.lineWidth = large ? 1.9 : red ? 1.65 : 0.87;
    g.beginPath();
    g.moveTo(u * (r - 2), v * (r - 2));
    g.lineTo(u * (r - 2 - long), v * (r - 2 - long));
    g.stroke();
    if (large) {
      const R = r * (r > 35 ? 0.64 : 0.59);
      label(g, u * R, v * R, labels[i / spacing], r > 35 ? 10 : 7, red ? '#ff5837' : cream);
    }
  }
  label(g, 0, r * 0.3, title, r > 35 ? 6.5 : 7, amber);
  g.restore();
}

export function clusterFace() {
  return print(410, 152, 5, g => {
    box(g, 0, 0, 410, 152, '#080708');
    dial(g, 141, 76, 59, 44, Array.from({length:12}, (_, i) => i * 20), 138, 264, 99, 'км/ч');
    dial(g, 269, 76, 59, 40, [0,1,2,3,4,5,6,7,8], 138, 264, 32, '×1000');
    dial(g, 39, 91, 32, 16, ['0','½','1'], 190, 160, 99, 'БЕНЗ');
    dial(g, 371, 91, 32, 16, ['50','90','130'], 190, 160, 14, '°C');
    box(g, 119, 102, 44, 11, '#040304');
    '083172'.split('').forEach((d, i) => {
      box(g, 120 + 7*i, 103, 6.55, 9, i === 5 ? '#ce8148' : '#2b1914', 0.4);
      label(g, 123.4 + 7*i, 108, d, 8.3, i === 5 ? '#1d110c' : '#ffbd7c', 'monospace');
    });
    for (const x of [61, 349]) {
      g.save();
      g.translate(x, 37);
      g.scale(x === 61 ? 1 : -1, 1);
      g.fillStyle = '#121c17';
      g.fill(new Path2D('M-9,0 L0,-6 L0,-3 L9,-3 L9,3 L0,3 L0,6 Z'));
      g.restore();
    }
    for (let j = 0; j < 11; ++j) {
      const x = 83.5 + j * 22.2;
      box(g, x, 138, 20, 11, '#211014');
      box(g, x + .8, 138.8, 18.4, 9.4, '#0f0a0a');
    }
    g.shadowBlur = 6;
    g.shadowColor = '#46ffb8';
    g.strokeStyle = '#68e6ac';
    g.lineWidth = 1.2;
    g.stroke(new Path2D('M121 140V147H122Q130 143.5 122 140Z M118 141L114 142 M118 143.5L114 144.5 M118 146L114 147'));
    g.shadowBlur = 0;
    const glass = g.createLinearGradient(0, 10, 30, 145);
    glass.addColorStop(0, 'rgba(142,140,165,.06)');
    glass.addColorStop(.43, 'rgba(142,140,165,.018)');
    glass.addColorStop(.44, 'rgba(142,140,165,0)');
    glass.addColorStop(1, 'rgba(142,140,165,0)');
    box(g, 0, 0, 410, 152, glass);
  });
}

export function gearFace() {
  const t = print(160, 14, 8, g => {
    g.shadowColor = '#ff5b00';
    g.shadowBlur = 14;
    for (let i = 0; i <= 7; i++) {
      box(g, i*20, 0, 20, 14, '#301609');
      label(g, i*20 + 10, 7.5, 'RN123456'[i], 12, cream, 'monospace');
    }
  });
  t.repeat.x = 1/8;
  return t;
}

export function stackFace() {
  return print(210, 185, 6, g => {
    box(g, 0, 0, 210, 185, '#090909');
    const bevel = g.createLinearGradient(0, 0, 0, 26);
    bevel.addColorStop(0, '#332820');
    bevel.addColorStop(.15, '#1a1715');
    bevel.addColorStop(1, '#0c0908');
    g.shadowBlur = 8;
    g.shadowColor = '#ff5500';
    for (let i=0; i<6; i++) {
      const x = 12 + i*32;
      g.shadowBlur = 0;
      box(g, x, 0, 29, 26, bevel);
      g.shadowBlur = 12;
      label(g, x + 14.5, 13, ['≋','▥','△','◉','≡','∿'][i], i===2 ? 16 : 10, i===2 ? '#ff4c29' : amber);
    }
    g.shadowBlur = 0;
    box(g, 0, 29, 210, 65, '#030303');
    box(g, 2, 31, 206, 61, '#181412');
    box(g, 4, 33, 202, 57, '#100f0e');
    box(g, 36, 37, 114, 33, '#050404');
    box(g, 39, 40, 108, 27, '#23180f');
    g.shadowBlur = 10;
    label(g, 62, 48, 'FM 1   ST', 6, amber, 'monospace');
    label(g, 94, 57, '103.5', 17, cream, 'monospace');
    label(g, 132, 59, 'MHz', 6, amber);
    for (let j=0; j<6; j++) {
      box(g, 40+j*18, 73, 15, 12, '#221a16');
      label(g, 47.5+j*18, 79, String(j+1), 6, amber);
    }
    for (let j=0; j<3; ++j) {
      label(g, 165, 45+j*17, ['BAND','RPT','DISP'][j], 5, amber);
      label(g, 190, 45+j*17, ['SEEK','◀ ▶','SCAN'][j], 5, amber);
    }
    label(g, 20, 79, 'VOL', 5, amber);
    for (let j=0; j<3; j++) {
      const x = 39+j*66;
      for (let n = 0; n<=16; n++) {
        const a = (145+n*15.6) * Math.PI / 180;
        const c = j===0 ? n<7 ? '#5ba1d8' : '#f44c2f' : amber;
        disc(g, x+Math.cos(a)*26.5, 133+Math.sin(a)*26.5, n%4===0 ? 1.45 : .8, c);
      }
      label(g, x, 164, ['−   °C   +','0   1   2   3','⇡  ⇢  ⇣'][j], 7, amber);
    }
  });
}
