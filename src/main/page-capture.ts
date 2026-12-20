import { randomUUID } from 'node:crypto';
import { setTimeout } from 'node:timers/promises';
import type { NativeImage, WebContents } from 'electron';
import type { CapturePreview } from '../shared/assistant';

export type CaptureSource = { contents: WebContents; revision: number };
type Attachment = { conversation: string; id: string; dataUrl: string };

export class PageCapture {
  private revision = 0;
  private scope?: string;
  private attachment?: Attachment;

  constructor(private readonly source: () => CaptureSource | undefined) {}

  async capture(conversation?: string): Promise<CapturePreview> {
    const before = this.source();
    if (!before) return { error: 'Open a website in the active tab before capturing it.' };
    const revision = ++this.revision;
    if (conversation !== undefined) {
      this.scope = conversation;
      this.attachment = undefined;
    }
    const captureImage = before.contents.capturePage().catch(async () => {
      // Chromium can briefly lack a composited frame when a tab becomes active.
      await setTimeout(120);
      const current = this.source();
      return revision === this.revision && current?.contents === before.contents && current.revision === before.revision
        ? before.contents.capturePage().catch(() => undefined) : undefined;
    });
    const image = await Promise.race([captureImage, setTimeout(6000, undefined, { ref: false })]);
    const after = this.source();
    if (revision !== this.revision || after?.contents !== before.contents || after.revision !== before.revision) {
      return { error: 'The page changed before capture finished. Please capture it again.' };
    }
    if (!image || image.isEmpty()) return { error: 'This page could not be captured.' };
    return this.previewImage(image, conversation);
  }

  previewImage(image: NativeImage, conversation?: string): CapturePreview {
    const { width, height } = image.getSize();
    const scaled = Math.max(width, height) <= 1600 ? image : image.resize(
      width > height ? { width: 1600, quality: 'good' } : { height: 1600, quality: 'good' },
    );
    const jpeg = scaled.toJPEG(84);
    if (jpeg.byteLength > 4_000_000) return { error: 'The page image is too large to attach.' };
    const preview = { id: randomUUID(), dataUrl: `data:image/jpeg;base64,${jpeg.toString('base64')}` };
    if (conversation !== undefined) {
      this.scope = conversation;
      this.attachment = { conversation, ...preview };
    }
    return preview;
  }

  discard(conversation: string): void {
    if (this.scope !== conversation) return;
    this.revision++;
    this.scope = undefined;
    this.attachment = undefined;
  }

  read(conversation: string, id: string): string | undefined {
    if (this.attachment?.conversation === conversation && this.attachment.id === id) return this.attachment.dataUrl;
  }
}
