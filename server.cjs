// Local server for opening the lab from a phone on the same Wi-Fi.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const files = new Set([
  'index.html','lab.html','home.css','style.css','lab-theme.css','bench-unified.css','equipment-menu.js','equipment-menu.css','basic-setup.js','lab-motion.css','lab-motion.js','lab-guide.js',
  'lab3d.js','app.js','extra-labs.js','hero-lab.svg','art-litmus.svg',
  'art-indicator.svg','art-solubility.svg','art-diffusion.svg',
  'spectroscopy.html','spectroscopy.css','spectroscopy.js','spectral-model.js','spectral-scene.js','art-spectroscopy.svg','crystal.html','crystal.css','crystal-model.js','crystal.js','art-crystal.svg'
]);
const types = {'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8',
  '.js':'text/javascript; charset=utf-8','.svg':'image/svg+xml'};
const port = 8080;
const server = http.createServer((req,res) => {
  let name;
  try {
    const pathname = new URL(req.url, 'http://localhost').pathname;
    name = pathname === '/' ? 'index.html' : decodeURIComponent(pathname.slice(1));
  } catch { res.writeHead(400).end(); return; }
  if (!['GET','HEAD'].includes(req.method) || !files.has(name)) {
    res.writeHead(404).end(); return;
  }
  fs.readFile(path.join(__dirname,name),(err,data) => {
    if (err) { res.writeHead(404).end(); return; }
    res.writeHead(200,{'Content-Type':types[path.extname(name)],'Cache-Control':'no-cache'});
    res.end(req.method === 'HEAD' ? undefined : data);
  });
});
server.on('error',err => {
  console.error('Could not start the lab server:',err.message);
  process.exitCode=1;
});
server.listen(port,'0.0.0.0',() => {
  console.log('Chemistry Lab is running. Open one of these addresses on your phone:');
  for (const group of Object.values(os.networkInterfaces())) {
    for (const item of group || []) {
      if (item.family === 'IPv4' && !item.internal) console.log('  http://'+item.address+':'+port+'/');
    }
  }
  console.log('Keep this window open while using the lab. Press Ctrl+C to stop.');
});
