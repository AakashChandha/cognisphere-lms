import { Module } from '@nestjs/common';
import { ProfileService } from './profile.service';
import { SignatureController } from './signature.controller';
import { MasterProfileController } from './master-profile.controller';

@Module({
  controllers: [MasterProfileController, SignatureController],
  providers: [ProfileService],
  exports: [ProfileService],
})
export class ProfileModule {}
