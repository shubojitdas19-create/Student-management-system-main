"use client";

import { usePathname } from "next/navigation";
import { AdminPageTransition } from "@/components/admin/ui";

export default function AdminTemplate({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  return (
    <AdminPageTransition routeKey={pathname} className="min-h-full w-full">
      {children}
    </AdminPageTransition>
  );
}
