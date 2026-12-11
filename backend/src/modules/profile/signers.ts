import { RoleName } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

/**
 * The two signatures a course's certificate needs, or null while one is missing.
 * The director is the admin marked as Managing Director, who also coordinates
 * courses with no tutor.
 */
export async function findSigners(prisma: PrismaService, tutorId: string | null) {
  const director = await prisma.userSignature.findFirst({
    where: {
      isDirector: true,
      user: { isActive: true, userRoles: { some: { role: { name: RoleName.MASTER } } } },
    },
  });
  const coordinator = tutorId
    ? await prisma.userSignature.findFirst({ where: { user: { tutor: { id: tutorId } } } })
    : director;
  return director && coordinator
    ? { coordinatorSignature: coordinator.image, directorSignature: director.image }
    : null;
}
