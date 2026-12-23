import express from 'express';
import multer from 'multer';
import { authMiddleware } from '../middleware/authMiddleware';
import { restoreTenantContextMiddleware, tenantMiddleware } from '../middleware/tenantMiddleware';
import { validate } from '../middleware/validate';
import { deactivateProductClassificationLearningDataSchema, manualReceiptSchema, productClassificationCorrectionSchema, receiptSplitsSchema, updateReceiptSchema, uploadReceiptSchema } from '../schemas/receiptSchema';
import { isReceiptAnalysisMaintenanceMode } from '../config/receiptAnalysisMaintenance';
import { AppError } from '../utils/appError';
import { receiptUploadRateLimit } from '../middleware/rateLimitMiddleware';

import {
  getReceipts,
  getReceiptMonths,
  getReceipt,
  createReceipt,
  updateReceipt,
  deleteReceipt,
  getLatestReceipt,
  updateItemCategory,
  updateItemProductClassification,
  getItemProductClassificationCandidates,
  getProductClassificationReviewItems,
  getMonthlyStats,
  getJobStatus,
  getReceiptJobs,
  discardReceiptJob,
  retryReceiptJob,
  getAdvancedStats,
  commitReceipt,
  getDuplicateCandidates,
  getFamilyMembers,
  updateItemSplits,
  updateReceiptSplits,
  uploadReceipt,
} from '../controllers/receiptController';
import { serveReceiptImage } from '../controllers/uploadController';
import {
  deactivateProductClassificationLearningData,
  getProductClassificationLearningData,
} from '../controllers/productClassificationController';

const router = express.Router();

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
});

function rejectReceiptAnalysisDuringMaintenance(
  _req: express.Request,
  _res: express.Response,
  next: express.NextFunction
) {
  if (isReceiptAnalysisMaintenanceMode()) {
    next(new AppError('解析基盤を更新中です。しばらくしてから再試行してください。', 503));
    return;
  }
  next();
}

router.post(
  '/receipts/upload',
  authMiddleware,
  tenantMiddleware,
  rejectReceiptAnalysisDuringMaintenance,
  receiptUploadRateLimit,
  upload.single('image'),
  restoreTenantContextMiddleware,
  validate(uploadReceiptSchema),
  uploadReceipt
);

router.use(authMiddleware, tenantMiddleware);

router.get('/family-groups/members', getFamilyMembers);
router.get('/uploads/:filename', serveReceiptImage);

router.get('/product-classification/review-items', getProductClassificationReviewItems);
router.get('/product-classification/learning-data', getProductClassificationLearningData);
router.patch('/product-classification/learning-data/:type/:id/deactivate', validate(deactivateProductClassificationLearningDataSchema), deactivateProductClassificationLearningData);

router.get('/receipts', getReceipts);
router.get('/receipts/months', getReceiptMonths);
router.get('/receipts/jobs', getReceiptJobs);
router.delete('/receipts/jobs/:jobId', discardReceiptJob);
router.post('/receipts/jobs/:jobId/retry', retryReceiptJob);
router.get('/receipts/latest', getLatestReceipt);
router.get('/receipts/status/:jobId', getJobStatus);
router.get('/stats/monthly', getMonthlyStats);
router.get('/stats/advanced', getAdvancedStats);
router.post('/receipts', validate(manualReceiptSchema), createReceipt);
router.post('/receipts/duplicate-candidates', getDuplicateCandidates);
router.get('/receipts/:id', getReceipt);
router.delete('/receipts/:id', deleteReceipt);
router.patch('/receipts/:id', validate(updateReceiptSchema), updateReceipt);
router.put('/receipts/:id/splits', validate(receiptSplitsSchema), updateReceiptSplits);
router.patch('/receipts/items/:id', updateItemCategory);
router.patch(
  '/receipts/items/:itemId/product-classification',
  validate(productClassificationCorrectionSchema),
  updateItemProductClassification
);
router.get('/receipts/items/:itemId/product-classification-candidates', getItemProductClassificationCandidates);
router.post('/receipts/items/:itemId/splits', updateItemSplits);
router.post('/receipts/commit', commitReceipt);

export default router;
