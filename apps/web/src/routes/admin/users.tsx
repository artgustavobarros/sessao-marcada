import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, useRouter } from "@tanstack/react-router";
import { useEffect } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { api, type UserResult } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";

export const Route = createFileRoute("/admin/users")({
  component: AdminUsersPage,
});

const ROLE_LABEL: Record<UserResult["role"], string> = {
  super_admin: "Super Admin",
  admin: "Admin",
  guest: "Convidado",
};

function AdminUsersPage() {
  const { user } = useAuth();
  const router = useRouter();
  const queryClient = useQueryClient();

  useEffect(() => {
    if (user === null || (user && user.role !== "super_admin")) {
      router.navigate({ to: "/" });
    }
  }, [user, router]);

  const { data: users = [], isLoading } = useQuery({
    enabled: user?.role === "super_admin",
    queryFn: () => api.getUsers(),
    queryKey: ["admin", "users"],
  });

  const promote = useMutation({
    mutationFn: (userId: string) => api.promoteToAdmin(userId),
    onSuccess: (updated) => {
      queryClient.setQueryData<UserResult[]>(["admin", "users"], (prev) =>
        prev?.map((u) => (u.id === updated.id ? { ...u, role: updated.role } : u))
      );
    },
  });

  if (!user || user.role !== "super_admin") {
    return null;
  }

  return (
    <div className="page-shell page-shell-gutters pt-8 pb-15">
      <h1 className="mb-8 font-extrabold font-head text-[34px] tracking-[-0.04em]">
        Gerenciar usuários
      </h1>

      {isLoading ? (
        <p className="font-body text-[#888]">Carregando...</p>
      ) : (
        <div className="flex flex-col gap-2">
          {users.map((u) => (
            <div
              className="flex items-center justify-between rounded-none border-2 border-[#1a1a18] bg-background px-4 py-3 shadow-[2px_2px_0_#1a1a18]"
              key={u.id}
            >
              <div className="flex flex-col gap-0.5">
                <span className="font-bold font-head text-[#1a1a18]">
                  {u.name || u.email}
                </span>
                <span className="font-body text-[#888] text-sm">{u.email}</span>
              </div>
              <div className="flex items-center gap-3">
                <Badge className="rounded-none border-2 border-[#1a1a18] bg-brand px-2 py-[1px] font-bold font-head text-[#1a1a18] shadow-[2px_2px_0_#1a1a18]">
                  {ROLE_LABEL[u.role]}
                </Badge>
                {u.role === "guest" && (
                  <Button
                    className="neo-hover-lift rounded-none border-2 border-[#1a1a18] bg-background font-bold font-head text-[#1a1a18] shadow-[2px_2px_0_#1a1a18]"
                    disabled={promote.isPending}
                    onClick={() => promote.mutate(u.id)}
                    size="sm"
                    variant="outline"
                  >
                    Promover para admin
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
