import sharp from 'sharp';

/** 画像の向きを補正し、縦横寸法を縮小せずにWebPとして保存する。 */
export async function writeReceiptImage(buffer: Buffer, imagePath: string): Promise<void> {
  await sharp(buffer).rotate().webp({ quality: 75, effort: 6 }).toFile(imagePath);
}
