import 'dotenv/config';
import fs from 'node:fs/promises';
import path from 'node:path';
import { loadSecretFiles } from '../src/config/secretFiles';
import { createPrismaClient } from '../src/utils/prismaFactory';
import { receiptQueue } from '../src/queues/receiptQueue';

const LOCK_KEY = 166_2026;
const CONFIRMATION = 'RESET_DEV_RECEIPTS';
const PRESERVED_MODELS = [
  'familyGroup', 'familyMember', 'category', 'store', 'promptTemplate',
  'standardCategory', 'productType', 'standardProductClassificationRule',
  'standardProductClassificationRuleAudit', 'householdProductDictionary',
  'productClassificationHistory', 'productClassificationLearningDataAudit',
  'apiUsageLog', 'productClassificationAiRun', 'settlementTransfer',
  'productClassificationReclassificationRun',
] as const;

function assertEnvironment(apply: boolean): void {
  if (process.env.ENV_NAME !== 'dev' || process.env.NODE_ENV !== 'development') {
    throw new Error('This operation is restricted to the dev environment.');
  }
  if (apply && process.env.RESET_DEV_RECEIPTS_CONFIRM !== CONFIRMATION) {
    throw new Error('Explicit reset confirmation is required.');
  }
  if (apply && process.env.RESET_DEV_RECEIPTS_BACKUP_REFERENCE !== 'created-by-managed-helper') {
    throw new Error('A fresh managed backup is required.');
  }
  let database: URL;
  try {
    database = new URL(process.env.DATABASE_URL ?? '');
  } catch {
    throw new Error('The dev database connection is unavailable.');
  }
  if (database.hostname !== 'db' || database.pathname !== '/receipt_db' || (database.port && database.port !== '5432')) {
    throw new Error('The database target is outside the expected dev Compose database.');
  }
}

function receiptImageFilename(value: string | null): string | null {
  if (!value) return null;
  const uploadsDirectory = path.resolve(process.cwd(), 'uploads');
  const resolved = path.resolve(uploadsDirectory, value);
  if (!resolved.startsWith(`${uploadsDirectory}${path.sep}`)) return null;
  const filename = path.basename(resolved);
  return /^receipt-[A-Za-z0-9._-]+$/.test(filename) ? filename : null;
}

async function countPreserved(prisma: ReturnType<typeof createPrismaClient>) {
  const result: Record<string, number> = {};
  for (const modelName of PRESERVED_MODELS) {
    const model = prisma[modelName] as unknown as { count: () => Promise<number> };
    result[modelName] = await model.count();
  }
  return result;
}

async function main() {
  const options = process.argv.slice(2);
  if (options.length > 1 || options.some((arg) => arg !== '--apply' && arg !== '--dry-run')) {
    throw new Error('Unsupported option.');
  }
  const apply = options[0] === '--apply';
  loadSecretFiles();
  assertEnvironment(apply);
  const prisma = createPrismaClient();
  try {
    const [receiptCount, itemCount, analysisJobCount, preservedBefore, jobCounts] = await Promise.all([
      prisma.receipt.count(), prisma.item.count(), prisma.receiptAnalysisJob.count(),
      countPreserved(prisma), receiptQueue.getJobCounts('waiting', 'active', 'delayed', 'paused', 'completed', 'failed'),
    ]);
    const uploadsDirectory = path.resolve(process.cwd(), 'uploads');
    const uploadEntries = await fs.readdir(uploadsDirectory, { withFileTypes: true });
    const imageFiles = uploadEntries.filter((entry) => entry.isFile() && receiptImageFilename(entry.name) !== null).map((entry) => entry.name);
    const dbImages = await prisma.receipt.findMany({ select: { imagePath: true } });
    const pendingImages = await prisma.receiptAnalysisJob.findMany({ select: { imagePath: true } });
    const referencedImages = [...dbImages, ...pendingImages].map((entry) => receiptImageFilename(entry.imagePath)).filter((value): value is string => value !== null);
    const filesToRemove = [...new Set([...imageFiles, ...referencedImages])];

    const report = {
      mode: apply ? 'apply' : 'dry-run', environment: 'dev',
      delete: { receipts: receiptCount, items: itemCount, receiptAnalysisJobs: analysisJobCount, bullmqJobs: jobCounts, receiptImages: filesToRemove.length },
      preserveBefore: preservedBefore,
    };
    console.log(JSON.stringify(report));
    if (!apply) return;
    if (Number(jobCounts.active ?? 0) > 0) throw new Error('Active receipt-analysis jobs remain; reset was stopped.');

    await prisma.$transaction(async (tx) => {
      const lock = await tx.$queryRaw<Array<{ locked: boolean }>>`SELECT pg_try_advisory_xact_lock(${LOCK_KEY}) AS locked`;
      if (!lock[0]?.locked) throw new Error('Another dev receipt reset is running.');
      await tx.receiptAnalysisJob.deleteMany();
      await tx.receipt.deleteMany();
    }, { timeout: 120_000 });

    const preservedAfter = await countPreserved(prisma);
    if (JSON.stringify(preservedBefore) !== JSON.stringify(preservedAfter)) {
      throw new Error('A preserved record count changed unexpectedly.');
    }
    // Backend and frontend intake are stopped by the fixed root helper before --apply.
    // Do not force-delete active jobs: if any worker remained, fail and preserve uploads.
    await receiptQueue.obliterate({ force: false });
    for (const filename of filesToRemove) {
      await fs.unlink(path.join(uploadsDirectory, filename)).catch((error: NodeJS.ErrnoException) => {
        if (error.code !== 'ENOENT') throw error;
      });
    }
    console.log(JSON.stringify({ mode: 'completed', environment: 'dev', deleted: report.delete, preserveAfter: preservedAfter }));
  } finally {
    await receiptQueue.close();
    await prisma.$disconnect();
  }
}

main().catch(() => {
  console.error('Dev receipt reset failed. Check the managed backup, environment and service state.');
  process.exitCode = 1;
});
