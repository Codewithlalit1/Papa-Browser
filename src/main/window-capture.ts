import { desktopCapturer, Menu, type BrowserWindow, type NativeImage } from 'electron';

export async function chooseWindowImage(window: BrowserWindow): Promise<NativeImage | undefined> {
  const ownHandle = window.getNativeWindowHandle();
  const ownId = ownHandle.length === 8 ? ownHandle.readBigUInt64LE() : BigInt(ownHandle.readUInt32LE());
  const sources = (await desktopCapturer.getSources({ types: ['window'], thumbnailSize: { width: 0, height: 0 } }))
    .filter(({ id, name }) => id.split(':')[1] !== ownId.toString() && name.trim());
  if (!sources.length) throw new Error('No other windows are available to capture.');
  if (window.isDestroyed()) return;
  const selected = await new Promise<string | undefined>((resolve) => {
    const menu = Menu.buildFromTemplate(sources.map(({ id, name }) => ({
      label: name,
      click: () => resolve(id),
    })));
    menu.popup({ window, callback: () => resolve(undefined) });
  });
  if (!selected) return;
  const images = await desktopCapturer.getSources({ types: ['window'], thumbnailSize: { width: 1600, height: 1600 } });
  const image = images.find(({ id }) => id === selected)?.thumbnail;
  if (!image || image.isEmpty()) throw new Error('That window is unavailable or does not allow capture.');
  return image;
}
