import { z } from "zod";
import { strongPassword } from "@/lib/auth/password-policy";

export const ChangePasswordFormSchema = z
  .object({
    current_password: z
      .string({
        required_error: "user_profile.change_password.current_password.errors.required",
        invalid_type_error:
          "user_profile.change_password.current_password.errors.required",
      })
      .min(1, {
        message: "user_profile.change_password.current_password.errors.required",
      }),
    password: strongPassword(),
    password_confirmation: z
      .string({
        required_error:
          "user_profile.change_password.password_confirmation.errors.required",
        invalid_type_error:
          "user_profile.change_password.password_confirmation.errors.required",
      })
      .min(1, {
        message: "user_profile.change_password.password_confirmation.errors.required",
      }),
  })
  .superRefine((data, ctx) => {
    if (data.password !== data.password_confirmation) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "user_profile.change_password.password_confirmation.errors.mismatch",
        path: ["password_confirmation"],
      });
    }
  });

export type ChangePasswordFormInput = z.input<typeof ChangePasswordFormSchema>;
export type ChangePasswordPayload = z.output<typeof ChangePasswordFormSchema>;

export const CHANGE_PASSWORD_DEFAULTS: ChangePasswordFormInput = {
  current_password: "",
  password: "",
  password_confirmation: "",
};

export const ChangeUsernameFormSchema = z.object({
  username: z
    .string({
      required_error:
        "user_profile.account_security.change_username.username.errors.required",
      invalid_type_error:
        "user_profile.account_security.change_username.username.errors.required",
    })
    .trim()
    .min(1, {
      message:
        "user_profile.account_security.change_username.username.errors.required",
    }),
});

export type ChangeUsernameFormInput = z.input<typeof ChangeUsernameFormSchema>;
export type ChangeUsernamePayload = z.output<typeof ChangeUsernameFormSchema>;
