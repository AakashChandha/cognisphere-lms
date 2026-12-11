import { Module } from '@nestjs/common';
import { ProfileService } from './profile.service';
import { SignatureController } from './signature.controller';
import { ProfileController, StudentProfileController, TutorProfileController } from './profile.controller';

@Module({
  controllers: [ProfileController, TutorProfileController, StudentProfileController, SignatureController],
  providers: [ProfileService],
  exports: [ProfileService],
})
export class ProfileModule {}
