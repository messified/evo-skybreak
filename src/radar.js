import {CatmullRomCurve3, Vector3} from 'three';
import {layout} from './layout.js';

const size = 270, center = size / 2, radius = 120, groundScale = 4.6;
const tau = Math.PI * 2;

// Sample the same elevation field as the playable island, with light from
// the upper right. Thin contour bands stay visible at the small HUD size.
function relief(ctx) {
  const pixels = ctx.createImageData(size, size);
  const elevations = new Float32Array(size * size);
  for (let i = 0; i < elevations.length; i++) {
    const x = i % size - center, z = Math.floor(i / size) - center;
    if (x*x + z*z < (radius+2)**2) elevations[i] = layout.height(x / groundScale, z / groundScale);
  }
  for (let i = 0; i < elevations.length; i++) {
    const x = i % size - center, z = Math.floor(i / size) - center;
    const r = (x*x + z*z) / radius**2;
    if (r > 1) continue;
    const h = elevations[i], slope = elevations[i+size-1] - elevations[i-size+1];
    const band = Math.max(0, 1 - Math.abs(h / .65 - Math.round(h / .65)) * 6);
    const k = h * .18 + slope * 1.8 + band * .23 - r * .19;
    pixels.data[i*4] = 15 + 33*k;
    pixels.data[i*4+1] = 71 + 58*k;
    pixels.data[i*4+2] = 86 + 39*k;
    pixels.data[i*4+3] = 255;
  }
  ctx.putImageData(pixels, 0, 0);

  // Trace the open route from the starting disc to the launch pad.
  const waypoints = [layout.spawn, ...layout.rings].map(([x,z]) => new Vector3(x,0,z));
  const trail = new CatmullRomCurve3(waypoints).getPoints(layout.rings.length * 5);
  ctx.lineJoin = ctx.lineCap = 'round';
  ctx.beginPath();
  for (const v of trail) ctx.lineTo(v.x * groundScale, v.z * groundScale);
  ctx.strokeStyle = '#062e41a6';
  ctx.lineWidth = 13;
  ctx.stroke();
  ctx.strokeStyle = '#548e89';
  ctx.lineWidth = 9;
  ctx.stroke();
  for (const {x,z,r} of layout.obstacles) {
    ctx.beginPath();
    ctx.arc(x*groundScale, z*groundScale, r*groundScale, 0, tau);
    ctx.fillStyle = '#092c42b8';
    ctx.fill();
    ctx.lineWidth = 1.6;
    ctx.strokeStyle = '#69c5b763';
    ctx.stroke();
  }
}

function starChart(ctx) {
  const sky = ctx.createRadialGradient(-17, 16, 8, 0, 0, radius);
  sky.addColorStop(0, '#124771');
  sky.addColorStop(1, '#091733');
  ctx.fillStyle = sky;
  ctx.fillRect(-center,-center,size,size);
  // The flight lane runs from z=0 to z=-102, with x limited to ±15.
  ctx.beginPath();
  for (let x = -30; x <= 30; x += 5) {
    ctx.moveTo(x*4.2,-radius);
    ctx.lineTo(x*4.2,radius);
  }
  for (let z = -110; z <= 0; z += 10) {
    ctx.moveTo(-radius,(z+51)*2.1);
    ctx.lineTo(radius,(z+51)*2.1);
  }
  ctx.strokeStyle = '#6edbff24';
  ctx.lineWidth = 1.3;
  ctx.stroke();
  ctx.fillStyle = '#53d5ff0c';
  ctx.fillRect(-15*4.2,-radius,30*4.2,2*radius);
  for (let i = 0; i < 112; i++) {
    const x = Math.sin(i*77.3) * radius, y = Math.cos(i*11.8) * radius;
    ctx.fillStyle = i%5 ? '#b6dcff64' : '#cffcffb3';
    ctx.fillRect(x-1,y-1,2,2);
    if (i%9 === 0) {
      ctx.fillRect(x-.6,y-3,1.2,6);
      ctx.fillRect(x-3,y-.6,6,1.2);
    }
  }
}

function dial(paint) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.translate(center,center);
  ctx.save();
  ctx.beginPath();
  ctx.arc(0,0,radius,0,tau);
  ctx.clip();
  paint(ctx);
  ctx.restore();
  ctx.beginPath();
  ctx.arc(0,0,radius,0,tau);
  ctx.strokeStyle = '#7edbdfac';
  ctx.lineWidth = 2.6;
  ctx.stroke();
  for (let i = 0; i < 36; i++) {
    ctx.fillStyle = i%9 ? '#76d4ed88' : '#c6f9ff';
    ctx.fillRect(i%9 ? -1 : -2, radius+4, i%9 ? 2 : 4, i%9 ? 4 : 8);
    ctx.rotate(tau/36);
  }
  return canvas;
}

export function createRadar() {
  const island = dial(relief), sky = dial(starChart);
  return (map, p, scale = groundScale) => {
    const half = p.jetpack ? center : center * (scale / groundScale);
    map.drawImage(p.jetpack ? sky : island,-half,-half,2*half,2*half);
  };
}
