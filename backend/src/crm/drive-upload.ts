import { randomUUID } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve } from 'node:path';
import { diskStorage } from 'multer';

const uploadDirectory = resolve(tmpdir(), 'sarkisian-crm-uploads');
mkdirSync(uploadDirectory, { recursive: true, mode: 0o700 });

export const driveUploadOptions = {
  storage: diskStorage({
    destination: (_req, _file, callback) => callback(null, uploadDirectory),
    filename: (_req, _file, callback) => callback(null, randomUUID()),
  }),
  limits: { files: 1, fields: 0 },
};
