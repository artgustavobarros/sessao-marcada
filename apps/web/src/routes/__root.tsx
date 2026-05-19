import { createRootRoute, Outlet } from "@tanstack/react-router";
import { Nav } from "@/components/nav";

export const Route = createRootRoute({
  component: () => (
    <div className="min-h-screen bg-background text-foreground">
      <Nav />
      <main>
        <Outlet />
      </main>
    </div>
  ),
});
