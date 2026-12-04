import { Router } from 'express';
import multer from 'multer';
import { AppError } from '@server/http/errors';
import { analyzeCardImage } from '@server/services/vision';

const allowedTypes = new Set(['image/jpeg', 'image/png', 'image/webp']);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 8 * 1024 * 1024,
    files: 1,
  },
  fileFilter: (_request, file, callback) => {
    if (!allowedTypes.has(file.mimetype)) {
      callback(
        new AppError(
          415,
          'IMAGE_TYPE',
          'Bitte ein JPEG-, PNG- oder WebP-Bild verwenden. HEIC wird im Browser vor dem Upload umgewandelt.',
        ),
      );
      return;
    }
    callback(null, true);
  },
});

export const identifyRouter = Router();

identifyRouter.post('/', upload.single('image'), async (request, response) => {
  if (!request.file) {
    throw new AppError(400, 'IMAGE_MISSING', 'Es wurde kein Bild übermittelt.');
  }

  if (request.file.size < 1_000) {
    throw new AppError(400, 'IMAGE_INVALID', 'Das Bild ist leer oder beschädigt.');
  }

  const startedAt = Date.now();
  const result = await analyzeCardImage(request.file.buffer, request.file.mimetype);

  console.info(
    `[identify] ${Math.round(request.file.size / 1024)} KB, ${request.file.mimetype}, ${Date.now() - startedAt} ms, provider=${result.provider}`,
  );

  response.setHeader('Cache-Control', 'no-store');
  response.json({ result });
});
