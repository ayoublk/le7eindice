import { cp, mkdir, writeFile } from 'node:fs/promises';
import {configuredSource} from './config.mjs';
await mkdir('dist', { recursive: true });
await cp('public', 'dist', { recursive: true });
await writeFile('dist/config.js',await configuredSource());
console.log('Site statique prêt dans dist/');
