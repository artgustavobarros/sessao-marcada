import { zodResolver } from "@hookform/resolvers/zod";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { api } from "@/lib/api";
import { getAuthApiErrorMessage } from "@/lib/api-errors";
import { useAuth } from "@/lib/auth-context";

const signUpSchema = z
  .object({
    email: z.string().email("E-mail inválido."),
    senha: z.string().min(6, "A senha deve ter pelo menos 6 caracteres."),
    confirmarSenha: z
      .string()
      .min(6, "A senha deve ter pelo menos 6 caracteres."),
  })
  .refine((data) => data.senha === data.confirmarSenha, {
    message: "As senhas não coincidem.",
    path: ["confirmarSenha"],
  });

const loginSchema = z.object({
  email: z.string().email("E-mail inválido."),
  senha: z.string().min(1, "Senha obrigatória."),
});

type SignUpValues = z.infer<typeof signUpSchema>;
type LoginValues = z.infer<typeof loginSchema>;

interface AuthDialogProps {
  defaultTab?: "cadastrar" | "login";
  onOpenChange: (open: boolean) => void;
  open: boolean;
}

function SignUpForm({ onSuccess }: { onSuccess: () => void }) {
  const { setUser } = useAuth();
  const [serverError, setServerError] = useState<string | null>(null);

  const form = useForm<SignUpValues>({
    resolver: zodResolver(signUpSchema),
    defaultValues: { email: "", senha: "", confirmarSenha: "" },
  });

  async function onSubmit(values: SignUpValues) {
    setServerError(null);
    try {
      const res = await api.signUp({
        email: values.email,
        password: values.senha,
        confirmationPassword: values.confirmarSenha,
      });
      setUser(res.user);
      onSuccess();
    } catch (err: unknown) {
      const status = (err as { status?: number }).status;
      setServerError(
        getAuthApiErrorMessage("signup", status ?? 0) ??
          "Erro ao criar conta. Tente novamente."
      );
    }
  }

  return (
    <form className="grid gap-4" onSubmit={form.handleSubmit(onSubmit)}>
      <FieldGroup className="gap-4">
        <Controller
          control={form.control}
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
              {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
            </Field>
          )}
        />
        <Controller
          control={form.control}
          name="senha"
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor={field.name}>Senha</FieldLabel>
              <PasswordInput
                {...field}
                aria-invalid={fieldState.invalid}
                id={field.name}
                placeholder="Mínimo 6 caracteres"
              />
              {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
            </Field>
          )}
        />
        <Controller
          control={form.control}
          name="confirmarSenha"
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor={field.name}>Confirmar senha</FieldLabel>
              <PasswordInput
                {...field}
                aria-invalid={fieldState.invalid}
                id={field.name}
                placeholder="Repita a senha"
              />
              {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
            </Field>
          )}
        />
      </FieldGroup>
      {serverError && <p className="text-destructive text-sm">{serverError}</p>}
      <Button
        className="w-full"
        disabled={form.formState.isSubmitting}
        type="submit"
      >
        {form.formState.isSubmitting ? "Criando conta…" : "Criar conta"}
      </Button>
    </form>
  );
}

function LoginForm({ onSuccess }: { onSuccess: () => void }) {
  const { setUser } = useAuth();
  const [serverError, setServerError] = useState<string | null>(null);

  const form = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", senha: "" },
  });

  async function onSubmit(values: LoginValues) {
    setServerError(null);
    try {
      const res = await api.login(values.email, values.senha);
      setUser(res.user);
      onSuccess();
    } catch (err: unknown) {
      const status = (err as { status?: number }).status;
      setServerError(
        getAuthApiErrorMessage("login", status ?? 0) ??
          "Erro ao entrar. Tente novamente."
      );
    }
  }

  return (
    <form className="grid gap-4" onSubmit={form.handleSubmit(onSubmit)}>
      <FieldGroup className="gap-4">
        <Controller
          control={form.control}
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
              {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
            </Field>
          )}
        />
        <Controller
          control={form.control}
          name="senha"
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor={field.name}>Senha</FieldLabel>
              <PasswordInput
                {...field}
                aria-invalid={fieldState.invalid}
                id={field.name}
              />
              {fieldState.invalid && <FieldError errors={[fieldState.error]} />}
            </Field>
          )}
        />
      </FieldGroup>
      {serverError && <p className="text-destructive text-sm">{serverError}</p>}
      <Button
        className="w-full"
        disabled={form.formState.isSubmitting}
        type="submit"
      >
        {form.formState.isSubmitting ? "Entrando…" : "Entrar"}
      </Button>
    </form>
  );
}

export function AuthDialog({
  defaultTab = "login",
  open,
  onOpenChange,
}: AuthDialogProps) {
  return (
    <Dialog onOpenChange={onOpenChange} open={open}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Conta</DialogTitle>
        </DialogHeader>
        <Tabs defaultValue={defaultTab} key={defaultTab}>
          <TabsList className="w-full">
            <TabsTrigger className="flex-1" value="cadastrar">
              Cadastrar
            </TabsTrigger>
            <TabsTrigger className="flex-1" value="login">
              Entrar
            </TabsTrigger>
          </TabsList>
          <TabsContent className="mt-4" value="cadastrar">
            <SignUpForm onSuccess={() => onOpenChange(false)} />
          </TabsContent>
          <TabsContent className="mt-4" value="login">
            <LoginForm onSuccess={() => onOpenChange(false)} />
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  );
}
