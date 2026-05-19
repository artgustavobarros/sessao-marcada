import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "@tanstack/react-router";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { PasswordInput } from "@/components/ui/password-input";
import { Separator } from "@/components/ui/separator";
import { api } from "@/lib/api";
import { getAuthApiErrorMessage } from "@/lib/api-errors";
import { useAuth } from "@/lib/auth-context";

const profileSchema = z.object({
  nome: z.string().optional(),
  email: z.string().email("E-mail inválido.").optional().or(z.literal("")),
});

const changePasswordSchema = z
  .object({
    senhaAtual: z.string().min(6, "A senha deve ter pelo menos 6 caracteres."),
    novaSenha: z.string().min(6, "A senha deve ter pelo menos 6 caracteres."),
    confirmarSenha: z
      .string()
      .min(6, "A senha deve ter pelo menos 6 caracteres."),
  })
  .refine((data) => data.novaSenha === data.confirmarSenha, {
    message: "As senhas não coincidem.",
    path: ["confirmarSenha"],
  });

type ProfileValues = z.infer<typeof profileSchema>;
type ChangePasswordValues = z.infer<typeof changePasswordSchema>;

interface UserSettingsDialogProps {
  onOpenChange: (open: boolean) => void;
  open: boolean;
}

export function UserSettingsDialog({
  open,
  onOpenChange,
}: UserSettingsDialogProps) {
  const { user, setUser, logout } = useAuth();
  const router = useRouter();
  const [profileError, setProfileError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSuccess, setPasswordSuccess] = useState(false);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const profileForm = useForm<ProfileValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      nome: user?.name ?? "",
      email: user?.email ?? "",
    },
  });

  const passwordForm = useForm<ChangePasswordValues>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: { senhaAtual: "", novaSenha: "", confirmarSenha: "" },
  });

  const profileValues = profileForm.watch();
  const hasProfileChanges = Boolean(
    profileValues.nome?.trim() || profileValues.email?.trim()
  );

  async function onProfileSubmit(data: ProfileValues) {
    setProfileError(null);
    try {
      const payload: { name?: string; email?: string } = {};
      if (data.nome?.trim()) {
        payload.name = data.nome.trim();
      }
      if (data.email?.trim()) {
        payload.email = data.email.trim();
      }

      const res = await api.updateCurrentUser(payload);
      setUser(res);
      onOpenChange(false);
    } catch (err: unknown) {
      const status = (err as { status?: number }).status;
      setProfileError(
        getAuthApiErrorMessage("update-profile", status ?? 0) ??
          "Erro ao atualizar perfil. Tente novamente."
      );
    }
  }

  async function onPasswordSubmit(data: ChangePasswordValues) {
    setPasswordError(null);
    setPasswordSuccess(false);
    try {
      await api.changePassword({
        currentPassword: data.senhaAtual,
        newPassword: data.novaSenha,
        confirmPassword: data.confirmarSenha,
      });
      setPasswordSuccess(true);
      passwordForm.reset();
    } catch (err: unknown) {
      const status = (err as { status?: number }).status;
      if (status === 403) {
        setPasswordError("Senha atual incorreta.");
      } else {
        setPasswordError(
          getAuthApiErrorMessage("update-profile", status ?? 0) ??
            "Erro ao alterar senha. Tente novamente."
        );
      }
    }
  }

  async function handleLogout() {
    setIsLoggingOut(true);
    await logout();
    onOpenChange(false);
    router.navigate({ to: "/" });
  }

  return (
    <Dialog onOpenChange={onOpenChange} open={open}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Configurações</DialogTitle>
        </DialogHeader>

        <form
          className="grid gap-4"
          onSubmit={profileForm.handleSubmit(onProfileSubmit)}
        >
          <FieldGroup className="gap-4">
            <Controller
              control={profileForm.control}
              name="nome"
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor={field.name}>Nome</FieldLabel>
                  <Input
                    {...field}
                    aria-invalid={fieldState.invalid}
                    id={field.name}
                    placeholder="Seu nome"
                  />
                  {fieldState.invalid && (
                    <FieldError errors={[fieldState.error]} />
                  )}
                </Field>
              )}
            />
            <Controller
              control={profileForm.control}
              name="email"
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor={field.name}>E-mail</FieldLabel>
                  <Input
                    {...field}
                    aria-invalid={fieldState.invalid}
                    id={field.name}
                    placeholder="voce@exemplo.com"
                    type="email"
                  />
                  {fieldState.invalid && (
                    <FieldError errors={[fieldState.error]} />
                  )}
                </Field>
              )}
            />
          </FieldGroup>
          {profileError && (
            <p className="text-destructive text-sm">{profileError}</p>
          )}
          <Button
            className="w-full"
            disabled={!hasProfileChanges || profileForm.formState.isSubmitting}
            type="submit"
          >
            {profileForm.formState.isSubmitting ? "Salvando…" : "Salvar"}
          </Button>
        </form>

        <Separator />

        <form
          className="grid gap-4"
          onSubmit={passwordForm.handleSubmit(onPasswordSubmit)}
        >
          <p className="font-medium text-sm">Alterar senha</p>
          <FieldGroup className="gap-4">
            <Controller
              control={passwordForm.control}
              name="senhaAtual"
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor={field.name}>Senha atual</FieldLabel>
                  <PasswordInput
                    {...field}
                    aria-invalid={fieldState.invalid}
                    id={field.name}
                  />
                  {fieldState.invalid && (
                    <FieldError errors={[fieldState.error]} />
                  )}
                </Field>
              )}
            />
            <Controller
              control={passwordForm.control}
              name="novaSenha"
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor={field.name}>Nova senha</FieldLabel>
                  <PasswordInput
                    {...field}
                    aria-invalid={fieldState.invalid}
                    id={field.name}
                    placeholder="Mínimo 6 caracteres"
                  />
                  {fieldState.invalid && (
                    <FieldError errors={[fieldState.error]} />
                  )}
                </Field>
              )}
            />
            <Controller
              control={passwordForm.control}
              name="confirmarSenha"
              render={({ field, fieldState }) => (
                <Field data-invalid={fieldState.invalid}>
                  <FieldLabel htmlFor={field.name}>
                    Confirmar nova senha
                  </FieldLabel>
                  <PasswordInput
                    {...field}
                    aria-invalid={fieldState.invalid}
                    id={field.name}
                    placeholder="Repita a nova senha"
                  />
                  {fieldState.invalid && (
                    <FieldError errors={[fieldState.error]} />
                  )}
                </Field>
              )}
            />
          </FieldGroup>
          {passwordError && (
            <p className="text-destructive text-sm">{passwordError}</p>
          )}
          {passwordSuccess && (
            <p className="text-green-600 text-sm">
              Senha alterada com sucesso.
            </p>
          )}
          <Button
            className="w-full"
            disabled={passwordForm.formState.isSubmitting}
            type="submit"
          >
            {passwordForm.formState.isSubmitting
              ? "Alterando…"
              : "Alterar senha"}
          </Button>
        </form>

        <Separator />

        <Button
          className="w-full"
          disabled={isLoggingOut}
          onClick={handleLogout}
          type="button"
          variant="outline"
        >
          {isLoggingOut ? "Saindo…" : "Sair"}
        </Button>
      </DialogContent>
    </Dialog>
  );
}
