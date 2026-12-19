import type { BrowserWindowConstructorOptions } from 'electron';
import { join } from 'node:path';
import { SHELL_PARTITION } from './shell-protocol';

export function browserWindowOptions(smokeTest: boolean): BrowserWindowConstructorOptions {
  return {
    title: 'Papa Browser',
    show: !smokeTest,
    width: 1280,
    height: 820,
    webPreferences: {
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      partition: SHELL_PARTITION,
      preload: join(__dirname, '../preload/index.js'),
    },
  };
}
