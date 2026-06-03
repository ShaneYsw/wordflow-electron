// Generate a 256x256 PNG icon for WordFlow
const fs = require('fs');
const zlib = require('zlib');
const path = require('path');

const W = 256, H = 256;
// RGBA pixel data
const buf = Buffer.alloc(W * H * 4);
const accent = [79, 70, 229]; // #4f46e5
const bg = [238, 241, 245];   // #eef1f5

for (let y = 0; y < H; y++) {
  for (let x = 0; x < W; x++) {
    const i = (y * W + x) * 4;
    const cx = W/2, cy = H/2, r = 100;
    const dx = x - cx, dy = y - cy;
    const dist = Math.sqrt(dx*dx + dy*dy);
    
    if (dist < r) {
      // Circle area - gradient
      const t = dist / r;
      buf[i] = Math.round(accent[0] * (1-t) + bg[0] * t);
      buf[i+1] = Math.round(accent[1] * (1-t) + bg[1] * t);
      buf[i+2] = Math.round(accent[2] * (1-t) + bg[2] * t);
      buf[i+3] = 255;
    } else if (dist < r + 4) {
      // Antialias edge
      buf[i] = 200; buf[i+1] = 200; buf[i+2] = 200; buf[i+3] = 255;
    } else {
      buf[i] = bg[0]; buf[i+1] = bg[1]; buf[i+2] = bg[2]; buf[i+3] = 0;
    }
  }
}

// Render "W" in the center area
function drawW(px, py, s) {
  // Simple W shape
  const w = 40*s, h = 64*s, cx = px, cy = py;
  for (let y = 0; y < h; y++) {
    const t = y / h; // 0 top, 1 bottom
    for (let x = 0; x < w; x++) {
      // Left vertical: x < 8*s
      if (x < 8*s) {}
      // Right vertical: x >= w-8*s  
      else if (x >= w-8*s) {}
      // Middle V shape
      else {
        const midX = w/2;
        // Left diagonal
        const leftEdge1 = (t < 0.5) ? (8*s + t*2*(midX-8*s-8*s)) : (midX - 8*s);
        const rightEdge1 = (t < 0.5) ? (leftEdge1 + 8*s) : (midX);
        // Right diagonal  
        const leftEdge2 = (t < 0.5) ? (midX) : (midX + (t-0.5)*2*(w-8*s-midX-8*s));
        const rightEdge2 = (t < 0.5) ? (midX + 8*s) : (leftEdge2 + 8*s);
        
        let inW = false;
        if (t < 0.5) {
          if (x >= leftEdge1 && x < rightEdge1) inW = true;
          if (x >= leftEdge2 && x < rightEdge2) inW = true;
        } else {
          // Bottom half: connect left and right
          const lb = 8*s + (t-0.5)*2*(w/2-8*s-8*s);
          const rb = w - 8*s - (t-0.5)*2*(w/2-8*s-8*s);
          const le = Math.max(leftEdge1 - 4*s, lb);
          const re = Math.min(rightEdge2 + 4*s, rb);
          if (x > lb && x < rb && x > le && x < re) inW = true;
          if (x < 8*s) inW = true;
          if (x >= w-8*s) inW = true;
        }
        
        if (inW) {
          const pi = ((cy - h/2 + y) * W + (cx - w/2 + x)) * 4;
          if (pi >= 0 && pi < buf.length - 3) {
            buf[pi] = 255; buf[pi+1] = 255; buf[pi+2] = 255; buf[pi+3] = 255;
          }
        }
      }
    }
  }
}
drawW(128, 125, 1.3);

// Write PNG
function writePNG(filename, width, height, data) {
  // Minimal PNG with IHDR, IDAT, IEND
  function crc32(buf) {
    let crc = 0xffffffff;
    for (let i = 0; i < buf.length; i++) {
      crc ^= buf[i];
      for (let j = 0; j < 8; j++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
    return (crc ^ 0xffffffff) >>> 0;
  }
  function chunk(type, data) {
    const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
    const t = Buffer.from(type, 'ascii');
    const crcData = Buffer.concat([t, data]);
    const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(crcData));
    return Buffer.concat([len, t, data, crc]);
  }

  // Filter rows (each row starts with filter byte 0)
  const rawRow = width * 4 + 1; // filter byte + RGBA
  const rawData = Buffer.alloc(height * rawRow);
  for (let y = 0; y < height; y++) {
    rawData[y * rawRow] = 0; // filter: None
    data.copy(rawData, y * rawRow + 1, y * width * 4, (y + 1) * width * 4);
  }
  
  const compressed = zlib.deflateSync(rawData);
  
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr_data = Buffer.alloc(13);
  ihdr_data.writeUInt32BE(width, 0);
  ihdr_data.writeUInt32BE(height, 4);
  ihdr_data[8] = 8;  // bit depth
  ihdr_data[9] = 6;  // color type RGBA
  ihdr_data[10] = 0; // compression
  ihdr_data[11] = 0; // filter
  ihdr_data[12] = 0; // interlace
  
  const png = Buffer.concat([
    sig,
    chunk('IHDR', ihdr_data),
    chunk('IDAT', compressed),
    chunk('IEND', Buffer.alloc(0))
  ]);
  
  fs.writeFileSync(filename, png);
  console.log('Icon created:', filename, '('+Math.round(png.length/1024)+'KB)');
}

writePNG(path.join(__dirname, 'build-icon.png'), W, H, buf);
