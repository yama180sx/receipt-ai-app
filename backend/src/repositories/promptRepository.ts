import { Prisma } from '#prisma';
import { prisma } from '../utils/prismaClient';

type PromptDomainHints = Prisma.InputJsonValue | Prisma.NullableJsonNullValueInput;

export async function findPromptTemplatesByFamilyGroup(familyGroupId: number) {
  return prisma.promptTemplate.findMany({
    where: { familyGroupId },
    orderBy: [{ key: 'asc' }, { isActive: 'desc' }, { updatedAt: 'desc' }],
  });
}

export async function findAllPromptTemplatesForSync(familyGroupId: number) {
  return prisma.promptTemplate.findMany({
    where: { familyGroupId },
    orderBy: { id: 'asc' },
  });
}

export async function findActivePromptTemplateByKey(key: string) {
  return prisma.promptTemplate.findFirst({
    where: { key, isActive: true },
    orderBy: { updatedAt: 'desc' },
  });
}

export async function findActivePromptTemplateByKeyForFamilyGroup(
  familyGroupId: number,
  key: string
) {
  return prisma.promptTemplate.findFirst({
    where: { familyGroupId, key, isActive: true },
    orderBy: { updatedAt: 'desc' },
  });
}

export async function deactivatePromptTemplatesByKey(familyGroupId: number, key: string) {
  return prisma.promptTemplate.updateMany({
    where: { key, familyGroupId },
    data: { isActive: false },
  });
}

export async function createPromptTemplateRecord(data: {
  key: string;
  name?: string;
  description?: string;
  systemPrompt: string;
  domainHints?: PromptDomainHints;
  isActive?: boolean;
  version: number;
  familyGroupId: number;
}) {
  return prisma.$transaction(async (tx) => {
    // 同じ世帯・用途の同時更新を直列化し、有効版が複数残ることを防ぐ。
    await tx.$queryRaw`SELECT 1 AS locked FROM pg_advisory_xact_lock(hashtext(${`prompt:${data.familyGroupId}:${data.key}`}))`;
    const previous = await tx.promptTemplate.aggregate({ where: { familyGroupId: data.familyGroupId, key: data.key }, _max: { version: true } });
    if (data.isActive) await tx.promptTemplate.updateMany({ where: { familyGroupId: data.familyGroupId, key: data.key }, data: { isActive: false } });
    return tx.promptTemplate.create({ data: { ...data, version: (previous._max.version ?? 0) + 1 } });
  });
}

export async function findPromptTemplateById(familyGroupId: number, id: number) {
  return prisma.promptTemplate.findFirst({
    where: { id, familyGroupId },
  });
}

export async function updatePromptTemplateRecord(
  id: number,
  familyGroupId: number,
  key: string,
  data: {
    name?: string;
    description?: string;
    systemPrompt?: string;
    domainHints?: PromptDomainHints;
  }
) {
  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT 1 AS locked FROM pg_advisory_xact_lock(hashtext(${`prompt:${familyGroupId}:${key}`}))`;
    const previous = await tx.promptTemplate.aggregate({ where: { familyGroupId, key }, _max: { version: true } });
    return tx.promptTemplate.update({ where: { id, familyGroupId, key }, data: { ...data, version: (previous._max.version ?? 0) + 1 } });
  });
}

export async function activatePromptTemplateInTransaction(
  familyGroupId: number,
  targetId: number,
  key: string
) {
  return prisma.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT 1 AS locked FROM pg_advisory_xact_lock(hashtext(${`prompt:${familyGroupId}:${key}`}))`;
    await tx.promptTemplate.updateMany({
      where: { key, familyGroupId },
      data: { isActive: false },
    });
    return tx.promptTemplate.update({
      where: { id: targetId },
      data: { isActive: true },
    });
  });
}

export async function deletePromptTemplateById(id: number) {
  return prisma.promptTemplate.delete({ where: { id } });
}
