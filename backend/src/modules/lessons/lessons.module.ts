import { Module } from '@nestjs/common';
import { LessonsService } from './lessons.service';
import { TutorLessonsController } from './tutor-lessons.controller';
import { StudentLessonsController } from './student-lessons.controller';
import { StudentCourseLessonsController } from './student-course-lessons.controller';
import { MasterLessonsController } from './master-lessons.controller';
import { CoursesModule } from '../courses/courses.module';
import { AuditLogsModule } from '../audit-logs/audit-logs.module';
import { ProgressModule } from '../progress/progress.module';

@Module({
  imports: [CoursesModule, AuditLogsModule, ProgressModule],
  controllers: [
    TutorLessonsController,
    StudentLessonsController,
    StudentCourseLessonsController,
    MasterLessonsController,
  ],
  providers: [LessonsService],
  exports: [LessonsService],
})
export class LessonsModule {}
