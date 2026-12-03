// Draws Pin Drop's globe texture (web/pin-drop/geo/earth.jpg) from tools/world.json (build-geo.sh): flat land on a flat ocean,
// thin country borders, no names. One equirectangular image is far cheaper for phones than hundreds of
// polygon meshes. A dev tool (not served); needs Playwright: node web/pin-drop/tools/render-texture.cjs
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const GEO = path.join(__dirname, '..', 'geo');
const W = 4096;
const H = 2048;

(async () => {
  const world = JSON.parse(fs.readFileSync(path.join(__dirname, 'world.json'), 'utf8'));
  const browser = await chromium.launch();
  const page = await browser.newPage();
  const data = await page.evaluate(({ world, W, H }) => {
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const c = canvas.getContext('2d');
    // Ocean: a touch lighter near the equator, darker at the poles
    const sea = c.createLinearGradient(0, 0, 0, H);
    sea.addColorStop(0, '#2c5e9e');
    sea.addColorStop(0.5, '#3f80cc');
    sea.addColorStop(1, '#2c5e9e');
    c.fillStyle = sea;
    c.fillRect(0, 0, W, H);
    const x = (lng) => ((lng + 180) / 360) * W;
    const y = (lat) => ((90 - lat) / 180) * H;
    const trace = (rings) => {
      for (const ring of rings) {
        ring.forEach(([lng, lat], i) => (i ? c.lineTo(x(lng), y(lat)) : c.moveTo(x(lng), y(lat))));
        c.closePath();
      }
    };
    const polys = world.features.flatMap((f) => (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates));
    // Shallow-water halo along every coast, then the land, then the borders
    c.lineJoin = 'round';
    c.strokeStyle = 'rgba(160, 205, 245, 0.55)';
    c.lineWidth = 7;
    for (const p of polys) { c.beginPath(); trace(p); c.stroke(); }
    c.fillStyle = '#efe6cf';
    for (const p of polys) { c.beginPath(); trace(p); c.fill('evenodd'); }
    c.strokeStyle = 'rgba(112, 96, 70, 0.75)';
    c.lineWidth = 1.6;
    for (const p of polys) { c.beginPath(); trace(p); c.stroke(); }
    return canvas.toDataURL('image/jpeg', 0.9);
  }, { world, W, H });
  fs.writeFileSync(path.join(GEO, 'earth.jpg'), Buffer.from(data.split(',')[1], 'base64'));
  await browser.close();
  console.log('wrote', path.join(GEO, 'earth.jpg'), fs.statSync(path.join(GEO, 'earth.jpg')).size, 'bytes');
})();
