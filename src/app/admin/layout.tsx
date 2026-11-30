import "./admin-tokens.css";
import "./admin.css";
import AdminShell from "../../components/AdminShell";
import {
  AdminFeedbackProvider,
  AdminMotionProvider,
  AdminThemeProvider,
} from "../../components/admin/ui";

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <AdminMotionProvider>
      <AdminThemeProvider>
        <AdminFeedbackProvider>
          <AdminShell>{children}</AdminShell>
        </AdminFeedbackProvider>
      </AdminThemeProvider>
    </AdminMotionProvider>
  );
}
