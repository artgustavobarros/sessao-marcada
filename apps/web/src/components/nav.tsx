import { Link, useLocation } from "@tanstack/react-router";
import { AuthDialog } from "@/components/auth-dialog";
import { Button } from "@/components/ui/button";
import { UserSettingsDialog } from "@/components/user-settings-dialog";
import { useAuth } from "@/lib/auth-context";
import { useDialogState } from "@/lib/use-dialog-state";

export function Nav() {
  const { pathname } = useLocation();
  const { user } = useAuth();
  const isCreateEventPage = pathname === "/events/new";
  const canManageEvents =
    user?.role === "admin" || user?.role === "super_admin";
  const authDialog = useDialogState();
  const settingsDialog = useDialogState();

  return (
    <nav className="sticky top-0 z-100 h-13 border-[#1a1a18] border-b-2 bg-brand">
      <div className="page-shell page-shell-gutters flex h-full items-center justify-between">
        <Link
          className="cursor-pointer border-none bg-transparent font-black font-head text-[#1a1a18] text-[22px] leading-none tracking-tight"
          to="/"
        >
          sessão<span className="max-h-fit text-white italic">marcada</span>
        </Link>
        <div className="flex gap-4">
          {user?.role === "super_admin" && (
            <Button
              asChild
              className="neo-hover-lift rounded-none border-2 border-[#1a1a18] bg-background font-bold font-head text-[#1a1a18] shadow-[2px_2px_0_#1a1a18]"
              size="sm"
              variant="outline"
            >
              <Link to="/admin/users">Gerenciar usuários</Link>
            </Button>
          )}
          {canManageEvents && (
            <Button
              asChild
              className="neo-hover-lift rounded-none border-2 border-[#1a1a18] bg-background font-bold font-head text-[#1a1a18] shadow-[2px_2px_0_#1a1a18]"
              size="sm"
              variant="outline"
            >
              <Link to={isCreateEventPage ? "/events" : "/events/new"}>
                {isCreateEventPage ? "Eventos" : "+ Novo evento"}
              </Link>
            </Button>
          )}
          {user ? (
            <>
              <Button
                className="neo-hover-lift rounded-none border-2 border-[#1a1a18] bg-background font-bold font-head text-[#1a1a18] shadow-[2px_2px_0_#1a1a18]"
                onClick={() => settingsDialog.setOpen(true)}
                size="sm"
                variant="outline"
              >
                {user.name || user.email}
              </Button>
              <UserSettingsDialog
                onOpenChange={settingsDialog.onOpenChange}
                open={settingsDialog.open}
              />
            </>
          ) : (
            <>
              <Button
                className="neo-hover-lift rounded-none border-2 border-[#1a1a18] bg-background font-bold font-head text-[#1a1a18] shadow-[2px_2px_0_#1a1a18]"
                onClick={() => authDialog.setOpen(true)}
                size="sm"
                variant="outline"
              >
                Entrar
              </Button>
              <AuthDialog
                onOpenChange={authDialog.onOpenChange}
                open={authDialog.open}
              />
            </>
          )}
        </div>
      </div>
    </nav>
  );
}
