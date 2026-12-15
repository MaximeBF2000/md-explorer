import clsx from "clsx";
import { useTabs } from "@/store/tabs";
import { FileView } from "@/components/viewers/FileView";
import { FindBar } from "@/components/search/FindBar";
import { EmptyEditor } from "./EmptyEditor";

/** All open tabs stay mounted (keeping scroll and undo history); only the active one is shown. */
export function Editors() {
  const tabs = useTabs((s) => s.tabs);
  const active = useTabs((s) => s.active);
  return (
    <div className="relative min-h-0 flex-1">
      <FindBar />
      {tabs.length === 0 && <EmptyEditor />}
      {tabs.map((tab) => (
        <div
          key={tab.path}
          data-tab-path={tab.path}
          className={clsx("absolute inset-0", tab.path === active ? "visible" : "invisible")}
        >
          <FileView path={tab.path} active={tab.path === active} />
        </div>
      ))}
    </div>
  );
}
