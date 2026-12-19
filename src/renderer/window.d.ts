import type { ShellApi } from '../shared/shell-api';

declare global {
  interface Window {
    papa: ShellApi;
  }
}
