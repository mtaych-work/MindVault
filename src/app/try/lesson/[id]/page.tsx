import LessonPage from "@/app/(app)/lessons/[id]/page";

export default function GuestLessonPage({ params }: { params: { id: string } }) {
  return <LessonPage params={params} guestMode />;
}
