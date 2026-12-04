import 'dotenv/config';
import { randomBytes } from 'node:crypto';
import { Prisma } from '#prisma';
import { loadSecretFiles } from '../src/config/secretFiles';
import { createPrismaClient } from '../src/utils/prismaFactory';

const SOURCE_ID = 1;
const TARGET_ID = 3;
const TARGET_NAME = '山本家検証用';
const CONFIRMATION = 'CLONE ISSUE 170 VERIFICATION FAMILY';
const LOCK_KEY = 170_2026_1204;
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function assertEnvironment(apply: boolean): void {
  if (process.env.ENV_NAME !== 'dev' || process.env.NODE_ENV !== 'development') {
    throw new Error('This operation is restricted to the dev environment.');
  }
  if (apply && process.env.CLONE_ISSUE_170_CONFIRM !== CONFIRMATION) {
    throw new Error('Explicit clone confirmation is required.');
  }
  if (apply && process.env.CLONE_ISSUE_170_BACKUP_REFERENCE !== 'created-by-managed-helper') {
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

function newInviteCode(): string {
  const bytes = randomBytes(24);
  let code = '';
  for (const byte of bytes) code += ALPHABET[byte % ALPHABET.length];
  return `RC-${code.slice(0, 6)}-${code.slice(6, 12)}-${code.slice(12, 18)}-${code.slice(18)}`;
}

async function inventory(prisma: ReturnType<typeof createPrismaClient>, familyGroupId: number) {
  const [
    members, categories, stores, prompts, dictionary, history, receipts, jobs,
    corrections, learningAudits, aiRuns, reclassificationRuns,
  ] = await Promise.all([
    prisma.familyMember.findMany({ where: { familyGroupId }, orderBy: { id: 'asc' }, select: { id: true, role: true, password_hash: true, totpSecret: true, totpKeyVersion: true, totpEnabled: true, totpVerifiedAt: true } }),
    prisma.category.count({ where: { familyGroupId } }),
    prisma.store.count({ where: { familyGroupId } }),
    prisma.promptTemplate.count({ where: { familyGroupId } }),
    prisma.householdProductDictionary.count({ where: { familyGroupId } }),
    prisma.productClassificationHistory.count({ where: { familyGroupId } }),
    prisma.receipt.count({ where: { familyGroupId } }),
    prisma.receiptAnalysisJob.count({ where: { familyGroupId } }),
    prisma.classificationCorrection.count({ where: { familyGroupId } }),
    prisma.productClassificationLearningDataAudit.count({ where: { familyGroupId } }),
    prisma.productClassificationAiRun.count({ where: { familyGroupId } }),
    prisma.productClassificationReclassificationRun.count({ where: { familyGroupId } }),
  ]);
  const roleCounts = {
    ADMIN: members.filter((member) => member.role === 'ADMIN').length,
    USER: members.filter((member) => member.role === 'USER').length,
  };
  return { members, roleCounts, categories, stores, prompts, dictionary, history, receipts, jobs, corrections, learningAudits, aiRuns, reclassificationRuns };
}

function assertSource(source: Awaited<ReturnType<typeof inventory>>): void {
  if (source.members.length !== 3 || source.roleCounts.ADMIN !== 1 || source.roleCounts.USER !== 2 ||
      source.categories !== 11 || source.stores !== 4 || source.prompts !== 8 || source.dictionary !== 2 ||
      source.history !== 0 || source.receipts !== 0 || source.jobs !== 0 || source.corrections !== 0 ||
      source.learningAudits !== 0 || source.aiRuns !== 0 || source.reclassificationRuns !== 0) {
    throw new Error('The curated source inventory differs from the reviewed baseline.');
  }
}

async function main() {
  const args = process.argv.slice(2);
  if (args.length !== 1 || (args[0] !== '--dry-run' && args[0] !== '--apply')) {
    throw new Error('Unsupported option.');
  }
  const apply = args[0] === '--apply';
  loadSecretFiles();
  assertEnvironment(apply);
  const prisma = createPrismaClient();
  try {
    const sourceGroup = await prisma.familyGroup.findUnique({ where: { id: SOURCE_ID }, select: { id: true } });
    if (!sourceGroup) throw new Error('The curated source household is unavailable.');
    const source = await inventory(prisma, SOURCE_ID);
    assertSource(source);

    const targetGroup = await prisma.familyGroup.findUnique({ where: { id: TARGET_ID }, select: { id: true, name: true } });
    if (targetGroup) {
      const target = await inventory(prisma, TARGET_ID);
      const hasCredentials = target.members.some((member) =>
        member.password_hash !== null || member.totpSecret !== null || member.totpKeyVersion !== null ||
        member.totpEnabled || member.totpVerifiedAt !== null);
      const isExpected = targetGroup.name === TARGET_NAME && target.members.length === 3 &&
        target.roleCounts.ADMIN === 1 && target.roleCounts.USER === 2 &&
        target.categories === 11 && target.stores === 4 && target.prompts === 8 &&
        target.dictionary === 2 && target.history === 0 && target.receipts === 0 &&
        target.jobs === 0 && target.corrections === 0 && target.learningAudits === 0 &&
        target.aiRuns === 0 && target.reclassificationRuns === 0 && !hasCredentials;
      if (!isExpected) throw new Error('The target household ID is occupied by unexpected data.');
      console.log(JSON.stringify({ mode: 'already-exists', environment: 'dev', targetFamilyGroupId: TARGET_ID, members: 3, categories: 11, stores: 4, promptTemplates: 8, dictionaryEntries: 2, receipts: 0, credentialsConfigured: 0 }));
      return;
    }

    const report = {
      mode: apply ? 'apply' : 'dry-run',
      environment: 'dev',
      sourceFamilyGroupId: SOURCE_ID,
      targetFamilyGroupId: TARGET_ID,
      source: { members: source.members.length, categories: source.categories, stores: source.stores, promptTemplates: source.prompts, dictionaryEntries: source.dictionary, classificationHistory: source.history, receipts: source.receipts, analysisJobs: source.jobs },
      target: 'available',
      memberCredentials: 'will-be-cleared',
      inviteCode: 'new-and-not-shown',
    };
    console.log(JSON.stringify(report));
    if (!apply) return;

    let createdMemberIds: Array<{ id: number; role: string }> = [];
    await prisma.$transaction(async (tx) => {
      const lock = await tx.$queryRaw<Array<{ locked: boolean }>>`SELECT pg_try_advisory_xact_lock(${LOCK_KEY}) AS locked`;
      if (!lock[0]?.locked) throw new Error('Another verification-household clone is running.');
      const [lockedSource, lockedTarget] = await Promise.all([
        tx.familyGroup.findUnique({ where: { id: SOURCE_ID }, select: { id: true } }),
        tx.familyGroup.findUnique({ where: { id: TARGET_ID }, select: { id: true } }),
      ]);
      if (!lockedSource || lockedTarget) throw new Error('The source or target changed during preparation.');

      const sourceMembers = await tx.familyMember.findMany({
        where: { familyGroupId: SOURCE_ID }, orderBy: { id: 'asc' }, select: { role: true },
      });
      const categories = await tx.category.findMany({
        where: { familyGroupId: SOURCE_ID }, orderBy: { id: 'asc' },
        select: { name: true, color: true, keywords: true, isAdjustment: true },
      });
      const stores = await tx.store.findMany({
        where: { familyGroupId: SOURCE_ID }, orderBy: { id: 'asc' },
        select: { officialName: true, aliases: true },
      });
      const prompts = await tx.promptTemplate.findMany({
        where: { familyGroupId: SOURCE_ID }, orderBy: [{ key: 'asc' }, { version: 'asc' }, { id: 'asc' }],
        select: { key: true, name: true, description: true, systemPrompt: true, domainHints: true, isActive: true, version: true, createdAt: true, updatedAt: true },
      });
      const dictionary = await tx.householdProductDictionary.findMany({
        where: { familyGroupId: SOURCE_ID }, orderBy: { id: 'asc' },
        select: { normalizedName: true, productTypeId: true, isActive: true, createdAt: true, updatedAt: true },
      });
      const histories = await tx.productClassificationHistory.findMany({
        where: { familyGroupId: SOURCE_ID }, orderBy: { id: 'asc' },
        select: { normalizedName: true, productTypeId: true, createdAt: true, updatedAt: true },
      });
      if (sourceMembers.length !== 3 || categories.length !== 11 || stores.length !== 4 ||
          prompts.length !== 8 || dictionary.length !== 2 || histories.length !== 0) {
        throw new Error('The source changed during preparation.');
      }

      await tx.familyGroup.create({ data: { id: TARGET_ID, name: TARGET_NAME, inviteCode: newInviteCode() } });
      const roleInstances: Record<string, number> = { ADMIN: 0, USER: 0 };
      const newMembers = [];
      for (const member of sourceMembers) {
        roleInstances[member.role] = (roleInstances[member.role] ?? 0) + 1;
        const suffix = member.role === 'ADMIN' ? '' : String(roleInstances.USER);
        newMembers.push(await tx.familyMember.create({
          data: {
            name: member.role === 'ADMIN' ? '検証用管理者' : `検証用利用者${suffix}`,
            familyGroupId: TARGET_ID,
            role: member.role,
            password_hash: null,
            authVersion: 1,
            totpSecret: null,
            totpKeyVersion: null,
            totpEnabled: false,
            totpVerifiedAt: null,
          },
          select: { id: true, role: true },
        }));
      }
      createdMemberIds = newMembers;
      await tx.category.createMany({ data: categories.map((category) => ({
        ...category,
        familyGroupId: TARGET_ID,
        keywords: category.keywords as Prisma.InputJsonValue,
      })) });
      await tx.store.createMany({ data: stores.map((store) => ({
        ...store,
        familyGroupId: TARGET_ID,
        aliases: store.aliases as Prisma.InputJsonValue,
      })) });
      await tx.promptTemplate.createMany({ data: prompts.map((prompt) => ({
        ...prompt,
        familyGroupId: TARGET_ID,
        domainHints: prompt.domainHints === null ? Prisma.DbNull : prompt.domainHints as Prisma.InputJsonValue,
      })) });
      await tx.householdProductDictionary.createMany({ data: dictionary.map((entry) => ({
        ...entry, familyGroupId: TARGET_ID,
      })) });
      if (histories.length) {
        await tx.productClassificationHistory.createMany({ data: histories.map((entry) => ({
          ...entry, familyGroupId: TARGET_ID,
        })) });
      }
      await tx.$executeRaw`SELECT setval(pg_get_serial_sequence('"FamilyGroup"', 'id'), (SELECT MAX(id) FROM "FamilyGroup"), true)`;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable, timeout: 120_000 });

    const target = await inventory(prisma, TARGET_ID);
    const credentialsConfigured = target.members.filter((member) =>
      member.password_hash !== null || member.totpSecret !== null || member.totpKeyVersion !== null ||
      member.totpEnabled || member.totpVerifiedAt !== null).length;
    if (target.members.length !== 3 || target.categories !== 11 || target.stores !== 4 ||
        target.prompts !== 8 || target.dictionary !== 2 || target.history !== 0 ||
        target.receipts !== 0 || target.jobs !== 0 || credentialsConfigured !== 0) {
      throw new Error('The cloned verification household failed post-write validation.');
    }
    console.log(JSON.stringify({
      mode: 'completed', environment: 'dev', targetFamilyGroupId: TARGET_ID,
      members: createdMemberIds, categories: target.categories, stores: target.stores,
      promptTemplates: target.prompts, dictionaryEntries: target.dictionary,
      receipts: target.receipts, credentialsConfigured,
    }));
  } finally {
    await prisma.$disconnect();
  }
}

main().catch(() => {
  console.error('Verification-household clone failed without exposing credentials.');
  process.exitCode = 1;
});
