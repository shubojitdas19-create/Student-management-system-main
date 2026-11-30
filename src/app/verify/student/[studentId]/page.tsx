
import StudentVerification from "@/components/StudentVerification";

export default async function StudentVerificationPage({
  params,
}: {
  params: Promise<{ studentId: string }>;
}) {
  const { studentId } = await params;

  return <StudentVerification studentId={studentId} />;
}
