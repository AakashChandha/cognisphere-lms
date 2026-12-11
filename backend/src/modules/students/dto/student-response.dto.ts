import { ApiProperty } from '@nestjs/swagger';
import { Prisma } from '@prisma/client';

export class StudentResponseDto {
  @ApiProperty() id: string;
  @ApiProperty() userId: string;
  @ApiProperty() firstName: string;
  @ApiProperty() lastName: string;
  @ApiProperty() email: string;
  @ApiProperty({ nullable: true }) phone: string | null;
  @ApiProperty({ nullable: true }) avatarUrl: string | null;
  @ApiProperty() isActive: boolean;
  @ApiProperty() enrolledCoursesCount: number;
  @ApiProperty() createdAt: Date;
}

export function toStudentResponseDto(
  student: Prisma.StudentGetPayload<{ include: { user: true; _count: { select: { enrollments: true } } } }>,
): StudentResponseDto {
  return {
    id: student.id,
    userId: student.userId,
    firstName: student.user.firstName,
    lastName: student.user.lastName,
    email: student.user.email,
    phone: student.phone,
    avatarUrl: student.user.avatarUrl,
    isActive: student.user.isActive,
    enrolledCoursesCount: student._count.enrollments,
    createdAt: student.createdAt,
  };
}
