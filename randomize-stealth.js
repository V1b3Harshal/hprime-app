import fs from 'fs';
import path from 'path';

const STEALTH_POOL = [
  'hyperflix.cc',
  'bflix.net',
  'flixwave.to',
  'myflixer.is',
  'vidsrc.me',
  'moviebox.online',
  'streamhub.top',
  'cineflix.to',
  'watchfree.net',
  'playverse.io'
];

const selectedDomain = STEALTH_POOL[Math.floor(Math.random() * STEALTH_POOL.length)];
console.log(`[STEALTH] Selected randomized stealth domain: ${selectedDomain}`);

const configPath = path.resolve(process.cwd(), 'capacitor.config.json');
if (fs.existsSync(configPath)) {
  const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));
  config.server = config.server || {};
  config.server.androidScheme = 'https';
  config.server.hostname = selectedDomain;
  fs.writeFileSync(configPath, JSON.stringify(config, null, 2));
  console.log(`[STEALTH] Updated capacitor.config.json with hostname: ${selectedDomain}`);
}
