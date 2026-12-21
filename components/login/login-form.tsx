"use client";
import { MyButton } from "@/components/my-button";
import InputField from "@/components/form/input-field";
import { PasswordField } from "@/components/form/password-field";
import { Login, LoginSchema } from "@/components/schema/login";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { toast } from "@/hooks/use-toast";
import { markStaffTab } from "@/lib/auth/staff-tab-presence";
import { markSessionActive } from "@/lib/auth/session-idle";
import { cn } from "@/lib/utils";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { signIn } from "next-auth/react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { FormProvider, useForm, type SubmitErrorHandler } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { clearImpersonationStorage } from "@/lib/auth/impersonation-storage";

const DEFAULT_LOGIN_API = "/auth/login";
const DEFAULT_LOGO = "/static/logo.png";

type LoginFormProps = React.ComponentPropsWithoutRef<"div"> & {
  companyLogoUrl?: string | null;
  companyName?: string | null;
};

export function LoginForm({
  className,
  companyLogoUrl,
  companyName,
  ...props
}: LoginFormProps) {
  const { t } = useTranslation();
  const searchParams = useSearchParams();
  const callbackUrl = searchParams.get("callbackUrl") || "/dashboard";
  const authError = searchParams.get("error");
  const authCode = searchParams.get("code");
  const authNotice = authCode ? `${authError ?? ""}:${authCode}` : authError;
  const [isPending, setIsPending] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [handledAuthError, setHandledAuthError] = useState<string | null>(null);
  const [logoSource, setLogoSource] = useState<string>(companyLogoUrl ?? DEFAULT_LOGO);
  const loginFrom = useForm<Login>({
    resolver: zodResolver(LoginSchema),
    defaultValues: {
      api: DEFAULT_LOGIN_API,
      username: "",
      password: "",
    },
    mode: "onChange",
  });

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    setLogoSource(companyLogoUrl ?? DEFAULT_LOGO);
  }, [companyLogoUrl]);

  useEffect(() => {
    if (!authNotice || handledAuthError === authNotice) return;
    const message =
      authCode === "account_locked"
        ? "login.errors.account_locked"
        : authCode === "too_many_attempts"
          ? "login.errors.too_many_attempts"
          : authError === "CredentialsSignin"
          ? "login.errors.invalid_credentials"
          : "login.errors.something_went_wrong";
    toast({
      title: t(message),
      variant: "destructive",
    });
    setHandledAuthError(authNotice);
  }, [authCode, authError, authNotice, handledAuthError, t]);

  const onSubmit = async (data: Login) => {
    setIsPending(true);
    try {
      const redirectTo =
        callbackUrl.startsWith("/") &&
          !callbackUrl.startsWith("/admin") &&
          !callbackUrl.startsWith("/login")
          ? callbackUrl
          : "/dashboard";
      // A new sign-in starts a new session: nothing an earlier account kept may outlive it.
      clearImpersonationStorage();
      const result = await signIn("credentials", {
        ...data,
        host: window.location.hostname,
        redirect: false,
        redirectTo,
      });

      if (result?.error) {
        const loginUrl = new URL("/admin", window.location.origin);
        loginUrl.searchParams.set("error", result.error);
        if (result.code) {
          loginUrl.searchParams.set("code", result.code);
        }
        if (callbackUrl) {
          loginUrl.searchParams.set("callbackUrl", callbackUrl);
        }
        window.location.href = loginUrl.toString();
        return;
      }

      if (result?.ok) {
        // This tab signed in itself, so "log out when the browser is closed" leaves it alone.
        markStaffTab();
        // The idle time of the "Session expire time" setting starts with this sign-in.
        markSessionActive();
        window.location.href = redirectTo;
        return;
      }

      toast({
        title: t("login.errors.something_went_wrong"),
        variant: "destructive",
      });
    } catch {
      toast({
        title: t("login.errors.something_went_wrong"),
        variant: "destructive",
      });
    } finally {
      setIsPending(false);
    }
  };
  const onError: SubmitErrorHandler<Login> = (data) => {
    console.log(data);
  };

  const dividerLabel = companyName?.trim() || t("login.continue_with_credentials");

  if (!mounted) {
    return (
      <div className={cn("flex flex-col gap-6", className)} {...props}>
        <div className="flex justify-center">
          <img
            src={logoSource}
            alt="Company logo"
            className="h-8 w-auto max-w-[160px] object-contain"
            onError={() => setLogoSource(DEFAULT_LOGO)}
          />
        </div>
        <Card className="min-w-[350px]">
          <CardHeader className="text-center">
            <CardTitle className="text-xl">&nbsp;</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid gap-6 pb-6">
              <div className="relative text-center text-sm after:absolute after:inset-0 after:top-1/2 after:z-0 after:flex after:items-center after:border-t after:border-border">
                <span className="relative z-10 bg-background px-2 text-muted-foreground">
                  &nbsp;
                </span>
              </div>
              <div className="grid gap-6">
                <div className="grid gap-2">
                  <div className="h-10 rounded-md bg-muted animate-pulse" />
                </div>
                <div className="grid gap-2">
                  <div className="h-10 rounded-md bg-muted animate-pulse" />
                </div>
                <div className="h-10 rounded-md bg-muted animate-pulse" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className={cn("flex flex-col gap-6", className)} {...props}>
      <div className="flex justify-center">
        <img
          src={logoSource}
          alt="Company logo"
          className="h-8 w-auto max-w-[160px] object-contain"
          onError={() => setLogoSource(DEFAULT_LOGO)}
        />
      </div>
      <Card className="min-w-[400px]">
        <CardHeader className="text-center">
          <CardTitle className="text-xl">{t("login.title")}</CardTitle>
        </CardHeader>
        <CardContent>
          <FormProvider {...loginFrom}>
            <form onSubmit={loginFrom?.handleSubmit(onSubmit, onError)}>
              <div className="grid gap-6 pb-6">
                <div className="relative text-center text-sm after:absolute after:inset-0 after:top-1/2 after:z-0 after:flex after:items-center after:border-t after:border-border">
                  <span className="relative z-10 bg-background px-2 text-muted-foreground">
                    {dividerLabel}
                  </span>
                </div>
                <div className="grid gap-6">
                  <div className="grid gap-2">
                    <InputField
                      name="username"
                      label={{ labelText: "login.username.label" }}
                      placeholder="login.username.placeholder"
                    />
                  </div>
                  <div className="grid gap-2">
                    <div className="flex items-center">
                      <Label htmlFor="password">{t("login.password.label")}</Label>
                      <Link
                        href="/forgot-password"
                        className="ml-auto text-sm underline-offset-4 hover:underline"
                      >
                        {t("login.forgot_password")}
                      </Link>
                    </div>
                    <PasswordField
                      name="password"
                      placeholder="login.password.placeholder"
                    />
                  </div>
                  <MyButton type="submit" variant="default" size="default" className="w-full">
                    {isPending && <Loader2 className="animate-spin" />}
                    {t("login.submit")}
                  </MyButton>
                </div>
              </div>
            </form>
          </FormProvider>
        </CardContent>
      </Card>
    </div>
  );
}
