import { useWorkspace } from "@/store/workspace";
import { useUi } from "@/store/ui";
import { Sidebar } from "./Sidebar";
import { TabBar } from "@/components/tabs/TabBar";
import { StatusBar } from "./StatusBar";
import { Editors } from "./Editors";
import { Welcome } from "./Welcome";

export function AppShell() {
  const root = useWorkspace((s) => s.root);
  const sidebarVisible = useUi((s) => s.sidebarVisible);
  if (!root) return <Welcome />;
  return (
    <div className="flex h-full">
      {sidebarVisible && <Sidebar />}
      <main className="flex min-w-0 flex-1 flex-col">
        <TabBar />
        <Editors />
        <StatusBar />
      </main>
    </div>
  );
}
