const fs = require('node:fs');
const path = require('node:path');

const apiUrl = (process.env.TRADETRUST_API_URL || 'http://localhost:5000/api').replace(/\/$/, '');
const socketUrl = (process.env.TRADETRUST_SOCKET_URL || apiUrl.replace(/\/api$/, '')).replace(/\/$/, '');
const output = `globalThis.__TRADETRUST_CONFIG__ = ${JSON.stringify({ apiUrl, socketUrl })};\n`;
fs.writeFileSync(path.join(__dirname, '../public/runtime-config.js'), output);
