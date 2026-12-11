import { Module } from '@nestjs/common';
import { MulterModule } from '@nestjs/platform-express';
import { CoursesModule } from '../courses/courses.module';
import { diskUploadOptions, StorageModule } from '../storage/storage.module';
import { AuditLogsModule } from '../audit-logs/audit-logs.module';
import { ProgressModule } from '../progress/progress.module';
import { AssessmentsService } from './assessments.service';
import { TutorAssessmentsController } from './tutor-assessments.controller';
import { MasterAssessmentsController } from './master-assessments.controller';
import { StudentAssessmentsController } from './student-assessments.controller';

@Module({
  imports: [
    CoursesModule,
    StorageModule,
    AuditLogsModule,
    ProgressModule,
    MulterModule.registerAsync(diskUploadOptions),
  ],
  controllers: [
    TutorAssessmentsController,
    MasterAssessmentsController,
    StudentAssessmentsController,
  ],
  providers: [AssessmentsService],
  exports: [AssessmentsService],
})
export class AssessmentsModule {}
