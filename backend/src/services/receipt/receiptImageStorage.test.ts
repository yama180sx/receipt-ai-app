import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { writeReceiptImage } from './receiptImageStorage';

describe('receipt image storage', () => {
  it('retains a large portrait image’s dimensions in the stored WebP', async () => {
    const dir = await mkdtemp(path.join(tmpdir(), 'receipt-image-test-'));
    try {
      const input = await sharp({ create: { width: 1400, height: 2100, channels: 3, background: '#dddddd' } }).jpeg().toBuffer();
      const destination = path.join(dir, 'image.webp');
      await writeReceiptImage(input, destination);
      const metadata = await sharp(destination).metadata();
      expect(metadata).toMatchObject({ format: 'webp', width: 1400, height: 2100 });
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it('still applies the camera orientation when preserving dimensions', async () => {
    const dir = await mkdtemp(path.join(tmpdir(), 'receipt-image-test-'));
    try {
      const input = await sharp({ create: { width: 1200, height: 1600, channels: 3, background: '#dddddd' } }).jpeg().withMetadata({ orientation: 6 }).toBuffer();
      const destination = path.join(dir, 'image.webp');
      await writeReceiptImage(input, destination);
      expect(await sharp(destination).metadata()).toMatchObject({ width: 1600, height: 1200 });
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});
