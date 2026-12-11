import { Module } from '@nestjs/common';
import { MulterModule } from '@nestjs/platform-express';
import { CourseFilesService } from './course-files.service';
import { TutorFilesController } from './tutor-files.controller';
import { StudentFilesController } from './student-files.controller';
import { StudentCourseFilesController } from './student-course-files.controller';
import { FileStreamController } from './file-stream.controller';
import { MasterFilesController } from './master-files.controller';
import { TutorStudyMaterialsController } from './tutor-study-materials.controller';
import { MasterStudyMaterialsController } from './master-study-materials.controller';
import { StudentStudyMaterialsController } from './student-study-materials.controller';
import { TutorCourseThumbnailController } from './tutor-course-thumbnail.controller';
import { MasterCourseThumbnailController } from './master-course-thumbnail.controller';
import { CoursesModule } from '../courses/courses.module';
import { LessonsModule } from '../lessons/lessons.module';
import { diskUploadOptions, StorageModule } from '../storage/storage.module';
import { AuditLogsModule } from '../audit-logs/audit-logs.module';
import { ProgressModule } from '../progress/progress.module';

@Module({
  imports: [
    CoursesModule,
    // Recording a FileView can complete a lesson, which LessonsService owns.
    LessonsModule,
    StorageModule,
    AuditLogsModule,
    ProgressModule,
    MulterModule.registerAsync(diskUploadOptions),
  ],
  controllers: [
    TutorFilesController,
    StudentFilesController,
    StudentCourseFilesController,
    FileStreamController,
    MasterFilesController,
    TutorStudyMaterialsController,
    MasterStudyMaterialsController,
    StudentStudyMaterialsController,
    TutorCourseThumbnailController,
    MasterCourseThumbnailController,
  ],
  providers: [CourseFilesService],
  exports: [CourseFilesService],
})
export class CourseFilesModule {}
