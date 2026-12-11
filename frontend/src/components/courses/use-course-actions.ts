import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { masterCoursesApi, tutorCoursesApi } from "@/lib/api/courses.api";
import { apiErrorMessage } from "@/types/api";

const COURSE_ACTIONS = {
  publish: {
    run: tutorCoursesApi.publish,
    success: "Course published. Enrolled students can now open it.",
    error: "Couldn't publish the course. Please try again.",
  },
  unpublish: {
    run: tutorCoursesApi.unpublish,
    success: "Course moved back to draft. Students can no longer open it.",
    error: "Couldn't unpublish the course. Please try again.",
  },
  archive: {
    run: tutorCoursesApi.archive,
    success: "Course archived",
    error: "Couldn't archive the course. Please try again.",
  },
  delete: {
    run: tutorCoursesApi.remove,
    success: "Course deleted",
    error: "Couldn't delete the course. Please try again.",
  },
  // Admin only.
  reactivate: {
    run: masterCoursesApi.reactivate,
    success: "Course reactivated as a draft. Publish it when it is ready.",
    error: "Couldn't reactivate the course. Please try again.",
  },
};

export type CourseAction = keyof typeof COURSE_ACTIONS;

/** Status changes and deletion for one course at a time, with their toasts. */
export function useCourseActions({
  onSuccess,
  onSettled,
}: {
  onSuccess: (action: CourseAction) => void;
  onSettled: () => void;
}) {
  return useMutation({
    mutationFn: ({ action, courseId }: { action: CourseAction; courseId: string }) =>
      COURSE_ACTIONS[action].run(courseId),
    onSuccess: (_, { action }) => {
      toast.success(COURSE_ACTIONS[action].success);
      onSuccess(action);
    },
    onError: (error, { action }) => toast.error(apiErrorMessage(error, COURSE_ACTIONS[action].error)),
    onSettled,
  });
}
