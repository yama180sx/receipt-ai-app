import { createPrismaClient } from '../src/utils/prismaFactory';
import { loadSecretFiles } from '../src/config/secretFiles';
import { loadInitialData } from './initialData';

// Read-only inventory for planning a controlled environment rebuild.
// Never select names, prompt bodies, credentials, receipt contents, or file paths.
loadSecretFiles();
const prisma = createPrismaClient();

async function main() {
  const familyGroups = await prisma.familyGroup.findMany({
    select: { id: true },
    orderBy: { id: 'asc' },
  });

  const households = await Promise.all(familyGroups.map(async ({ id }) => {
    const [
      members,
      memberRoles,
      membersWithPassword,
      membersWithTotpEnabled,
      categories,
      stores,
      promptTemplates,
      dictionaryActive,
      dictionaryInactive,
      classificationHistory,
      classificationCorrections,
      learningAudits,
      reclassificationRuns,
      reclassificationItemAudits,
      classificationAiRuns,
      receipts,
      receiptImages,
      items,
      analysisJobs,
      settlementTransfers,
    ] = await Promise.all([
      prisma.familyMember.count({ where: { familyGroupId: id } }),
      prisma.familyMember.groupBy({ by: ['role'], where: { familyGroupId: id }, _count: { _all: true } }),
      prisma.familyMember.count({ where: { familyGroupId: id, password_hash: { not: null } } }),
      prisma.familyMember.count({ where: { familyGroupId: id, totpEnabled: true } }),
      prisma.category.count({ where: { familyGroupId: id } }),
      prisma.store.count({ where: { familyGroupId: id } }),
      prisma.promptTemplate.groupBy({
        by: ['key', 'isActive', 'version'],
        where: { familyGroupId: id },
        _count: { _all: true },
      }),
      prisma.householdProductDictionary.count({ where: { familyGroupId: id, isActive: true } }),
      prisma.householdProductDictionary.count({ where: { familyGroupId: id, isActive: false } }),
      prisma.productClassificationHistory.count({ where: { familyGroupId: id } }),
      prisma.classificationCorrection.count({ where: { familyGroupId: id } }),
      prisma.productClassificationLearningDataAudit.count({ where: { familyGroupId: id } }),
      prisma.productClassificationReclassificationRun.count({ where: { familyGroupId: id } }),
      prisma.productClassificationReclassificationItemAudit.count({ where: { run: { familyGroupId: id } } }),
      prisma.productClassificationAiRun.count({ where: { familyGroupId: id } }),
      prisma.receipt.count({ where: { familyGroupId: id } }),
      prisma.receipt.count({ where: { familyGroupId: id, imagePath: { not: null } } }),
      prisma.item.count({ where: { receipt: { familyGroupId: id } } }),
      prisma.receiptAnalysisJob.groupBy({
        by: ['status'],
        where: { familyGroupId: id },
        _count: { _all: true },
      }),
      prisma.settlementTransfer.count({ where: { familyGroupId: id } }),
    ]);

    return {
      familyGroupId: id,
      members: {
        total: members,
        byRole: memberRoles.map(({ role, _count }) => ({ role, count: _count._all })),
        withPasswordConfigured: membersWithPassword,
        withTotpEnabled: membersWithTotpEnabled,
      },
      categories,
      stores,
      promptTemplates: promptTemplates.map(({ key, isActive, version, _count }) => ({ key, isActive, version, count: _count._all })),
      productLearning: {
        dictionaryActive,
        dictionaryInactive,
        classificationHistory,
        classificationCorrections,
        learningAudits,
        reclassificationRuns,
        reclassificationItemAudits,
        classificationAiRuns,
      },
      receiptData: {
        receipts,
        receiptsWithImages: receiptImages,
        items,
        analysisJobs: analysisJobs.map(({ status, _count }) => ({ status, count: _count._all })),
      },
      settlementTransfers,
    };
  }));

  const baseline = loadInitialData().standard;
  const [standardCategoryRows, productTypeRows, standardRuleRows, standardRuleAudits, apiUsageLogs,
    budgetManagers, budgetSettings, budgetAudits, budgetReservations, pricingRevisions,
    notificationDeliveries] = await Promise.all([
    prisma.standardCategory.findMany({ select: { code: true, isActive: true } }),
    prisma.productType.findMany({ select: { code: true, isActive: true } }),
    prisma.standardProductClassificationRule.findMany({
      select: { normalizedKeyword: true, productType: { select: { code: true } }, isActive: true },
    }),
    prisma.standardProductClassificationRuleAudit.count(),
    prisma.apiUsageLog.count(),
    prisma.globalAiBudgetManager.count(),
    prisma.globalAiBudgetSetting.count(),
    prisma.globalAiBudgetAudit.count(),
    prisma.aiBudgetReservation.groupBy({ by: ['status'], _count: { _all: true } }),
    prisma.aiPricingRevision.count(),
    prisma.aiBudgetNotificationDelivery.groupBy({ by: ['status'], _count: { _all: true } }),
  ]);

  const expectedCategoryCodes = new Set(baseline.standardCategories.map(({ code }) => code));
  const expectedProductTypeCodes = new Set(baseline.productTypes.map(({ code }) => code));
  const expectedRuleKeys = new Set(baseline.standardProductClassificationRules.map(({ normalizedKeyword, productTypeCode }) => `${normalizedKeyword}\u0000${productTypeCode}`));
  const actualRuleKeys = new Set(standardRuleRows.map(({ normalizedKeyword, productType }) => `${normalizedKeyword}\u0000${productType.code}`));
  const standardMaster = {
    standardCategories: {
      total: standardCategoryRows.length,
      active: standardCategoryRows.filter(({ isActive }) => isActive).length,
      expectedInRepository: expectedCategoryCodes.size,
      missingFromRepositoryBaseline: [...expectedCategoryCodes].filter((code) => !standardCategoryRows.some((row) => row.code === code && row.isActive)).length,
      activeOutsideRepositoryBaseline: standardCategoryRows.filter((row) => row.isActive && !expectedCategoryCodes.has(row.code)).length,
    },
    productTypes: {
      total: productTypeRows.length,
      active: productTypeRows.filter(({ isActive }) => isActive).length,
      expectedInRepository: expectedProductTypeCodes.size,
      missingFromRepositoryBaseline: [...expectedProductTypeCodes].filter((code) => !productTypeRows.some((row) => row.code === code && row.isActive)).length,
      activeOutsideRepositoryBaseline: productTypeRows.filter((row) => row.isActive && !expectedProductTypeCodes.has(row.code)).length,
    },
    standardRules: {
      total: standardRuleRows.length,
      active: standardRuleRows.filter(({ isActive }) => isActive).length,
      expectedInRepository: expectedRuleKeys.size,
      missingFromRepositoryBaseline: [...expectedRuleKeys].filter((key) => !standardRuleRows.some((row) => row.isActive && `${row.normalizedKeyword}\u0000${row.productType.code}` === key)).length,
      activeOutsideRepositoryBaseline: standardRuleRows.filter((row) => row.isActive && !expectedRuleKeys.has(`${row.normalizedKeyword}\u0000${row.productType.code}`)).length,
      inactiveMatchingRepositoryBaseline: standardRuleRows.filter((row) => !row.isActive && expectedRuleKeys.has(`${row.normalizedKeyword}\u0000${row.productType.code}`)).length,
    },
  };

  console.log(JSON.stringify({
    environment: ['dev', 'stable', 'kagoya'].includes(process.env.INVENTORY_ENV ?? '') ? process.env.INVENTORY_ENV : 'unspecified',
    households,
    globalMaster: {
      ...standardMaster,
      standardRuleAudits,
    },
    operationalData: {
      apiUsageLogs,
      budgetManagers,
      budgetSettings,
      budgetAudits,
      budgetReservations: budgetReservations.map(({ status, _count }) => ({ status, count: _count._all })),
      pricingRevisions,
      notificationDeliveries: notificationDeliveries.map(({ status, _count }) => ({ status, count: _count._all })),
    },
  }, null, 2));
}

main()
  .catch(() => {
    console.error('Environment inventory failed. No database values were printed.');
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
