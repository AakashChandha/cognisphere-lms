import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { MulterModuleAsyncOptions } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import { AppConfigService } from '../../config/app-config.service';
import { LocalStorageService } from './local-storage.service';
import { StreamTokenService } from './stream-token.service';
import { STORAGE_SERVICE } from './storage.interface';

/**
 * Binds the `STORAGE_SERVICE` token to the active driver. Swapping to S3 in
 * the future is a one-line change here (`useClass: S3StorageService`).
 */
@Module({
  // Signs the short-lived stream tokens; the secret is chosen per call.
  imports: [JwtModule.register({})],
  providers: [
    LocalStorageService,
    StreamTokenService,
    {
      provide: STORAGE_SERVICE,
      useExisting: LocalStorageService,
    },
  ],
  exports: [STORAGE_SERVICE, LocalStorageService, StreamTokenService],
})
export class StorageModule {}

/**
 * Multer streams every upload straight to disk inside the storage volume and
 * rejects anything over the configured size before it is fully received, so
 * large files never sit in memory.
 */
export const diskUploadOptions: MulterModuleAsyncOptions = {
  imports: [StorageModule],
  inject: [AppConfigService, LocalStorageService],
  useFactory: (config: AppConfigService, localStorage: LocalStorageService) => ({
    storage: diskStorage({ destination: localStorage.tempDir }),
    limits: { fileSize: config.storage.maxFileSizeBytes, files: 1 },
  }),
};
