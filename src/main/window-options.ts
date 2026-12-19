import type { BrowserWindowConstructorOptions } from 'electron';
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
    },
  };
}
