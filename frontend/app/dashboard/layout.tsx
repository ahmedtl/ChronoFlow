import type * as React from "react";

import { SidebarProvider } from "@/components/ui/sidebar";
import { AppSidebar } from "@/components/app-sidebar";
import { DashboardNavbar } from "@/components/dashboard-navbar";
import { ConfirmDialogProvider } from "@/components/ui/confirm-dialog";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <ConfirmDialogProvider>
      <SidebarProvider>
        <AppSidebar />
        <main className="min-w-0 flex-1">
          <DashboardNavbar />
          {children}
        </main>
      </SidebarProvider>
    </ConfirmDialogProvider>
  );
}
