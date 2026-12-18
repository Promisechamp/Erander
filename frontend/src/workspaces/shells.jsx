
import { useState } from "react";
import BusinessLayout, {
  BUSINESS_RAIL_KEY,
  readBusinessRail,
  useIsDesktop,
} from "@/components/layout/BusinessLayout";
import DashboardLayout from "@/components/layout/DashboardLayout";
import BackButton from "@/components/BackButton";

export function PersonalShell({ children, title }) {
  return (
    <DashboardLayout title={title}>
      <div className="px-4 pb-10 pt-4 sm:px-6 lg:px-8 lg:pt-6">
        <div className="mb-5">
          <BackButton />
        </div>
        {children}
      </div>
    </DashboardLayout>
  );
}

export function BusinessShell({ children }) {
  const [rail, setRail] = useState(readBusinessRail);
  const desktop = useIsDesktop();
  const width = rail ? 76 : 264;

  const toggleRail = () => {
    setRail((current) => {
      const next = !current;

      try {
        window.localStorage.setItem(
          BUSINESS_RAIL_KEY,
          next ? "1" : "0"
        );
      } catch {
        // Keep the updated state in memory.
      }

      return next;
    });
  };

  return (
    <>
      <BusinessLayout
        rail={rail}
        onToggleRail={toggleRail}
        desktop={desktop}
        width={width}
      />

      <main
        id="business-workspace-main"
        className="min-w-0 flex-1 pt-16 transition-[margin-left] duration-300"
        style={{
          marginLeft: desktop ? `${width}px` : 0,
        }}
      >
        <div className="px-4 pb-10 pt-4 sm:px-6 lg:px-8 lg:pt-6">
          <div className="mb-5">
            <BackButton />
          </div>

          {children}
        </div>
      </main>
    </>
  );
}
