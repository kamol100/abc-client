import { z } from "zod";
import { optionalDateOnly } from "@/lib/validations/date-fields";
import { requiredBdMobile } from "@/lib/phone";

/** A time of day, "HH:mm". */
const DUTY_TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

const RoleRefSchema = z.object({
  id: z.coerce.number(),
  name: z.string(),
});

const ZoneRefSchema = z.object({
  id: z.coerce.number(),
  name: z.string(),
});

const UserRefSchema = z.object({
  uuid: z.string().optional(),
  username: z.string().optional(),
});

export type RoleRef = z.infer<typeof RoleRefSchema>;
export type UserRef = z.infer<typeof UserRefSchema>;

const SalaryItemSchema = z.object({
  items_label: z.string().min(1, { message: "salary.items_label.errors.required" }),
  items_value: z.coerce.number().min(1, { message: "salary.items_value.errors.required" }),
});

const SalaryDeductionSchema = z.object({
  deductions_label: z.string().min(1, { message: "salary.items_label.errors.required" }),
  deductions_value: z.coerce.number().min(1, { message: "salary.items_value.errors.required" }),
});

export type SalaryItem = z.infer<typeof SalaryItemSchema>;
export type SalaryDeduction = z.infer<typeof SalaryDeductionSchema>;

export const StaffRowSchema = z.object({
  id: z.coerce.number(),
  staffId: z.string().nullable().optional(),
  name: z.string(),
  designation: z.string().nullable().optional(),
  phone: z.string().nullable().optional(),
  email: z.string().nullable().optional(),
  date_of_birth: optionalDateOnly.nullable().optional(),
  join_date: optionalDateOnly.nullable().optional(),
  gender: z.string().nullable().optional(),
  marital_status: z.string().nullable().optional(),
  blood_group: z.string().nullable().optional(),
  photo: z.string().nullable().optional(),
  nid_front: z.string().nullable().optional(),
  nid_back: z.string().nullable().optional(),
  father_name: z.string().nullable().optional(),
  mother_name: z.string().nullable().optional(),
  present_address: z.string().nullable().optional(),
  permanent_address: z.string().nullable().optional(),
  job_experience: z.string().nullable().optional(),
  social_media_address: z.string().nullable().optional(),
  status: z.coerce.string().default("active"),
  location_tracking: z.boolean().nullable().optional(),
  duty_start_time: z.string().nullable().optional(),
  duty_end_time: z.string().nullable().optional(),
  salary_day: z.string().nullable().optional(),
  salary_generation_type: z.string().nullable().optional(),
  roles: z.array(RoleRefSchema).nullable().optional(),
  zones: z.array(ZoneRefSchema).nullable().optional(),
  user: UserRefSchema.nullable().optional(),
  salary_items: z.array(SalaryItemSchema).nullable().optional(),
  salary_deductions: z.array(SalaryDeductionSchema).nullable().optional(),
}).passthrough();

export type StaffRow = z.infer<typeof StaffRowSchema>;

export const StaffFormSchema = z.object({
  name: z.string({
    required_error: "staff.name.errors.required",
    invalid_type_error: "staff.name.errors.required",
  }).min(2, { message: "staff.name.errors.min" }),
  username: z.string().nullable().optional(),
  password: z.string().nullable().optional(),
  roles_id: z.array(z.coerce.number()).default([]),
  zone_ids: z.array(z.coerce.number()).default([]),
  designation: z.string().nullable().optional().default(""),
  phone: requiredBdMobile("common.phone_required"),
  email: z.string().nullable().optional().default(""),
  date_of_birth: optionalDateOnly.nullable().optional(),
  join_date: optionalDateOnly.nullable().optional(),
  salary_day: z.string().default("07"),
  salary_generation_type: z.string().default("auto"),
  father_name: z.string().nullable().optional().default(""),
  mother_name: z.string().nullable().optional().default(""),
  photo: z.string().nullable().optional(),
  nid_front: z.string().nullable().optional(),
  nid_back: z.string().nullable().optional(),
  marital_status: z.string().nullable().optional().default("unmarred"),
  gender: z.string().min(1, { message: "staff.gender.errors.required" }).default("male"),
  status: z.coerce.string().default("active"),
  location_tracking: z.boolean().optional().default(false),
  // Duty hours, "HH:mm" on the ISP's clock. An end at or before the start is on the next day.
  duty_start_time: z.string().regex(DUTY_TIME, { message: "staff.duty_hours.errors.invalid" }).default("07:00"),
  duty_end_time: z.string().regex(DUTY_TIME, { message: "staff.duty_hours.errors.invalid" }).default("00:00"),
  present_address: z.string().nullable().optional().default(""),
  permanent_address: z.string().nullable().optional().default(""),
  job_experience: z.string().nullable().optional().default(""),
  social_media_address: z.string().nullable().optional().default(""),
  salary_items: z.array(SalaryItemSchema).nullable().optional(),
  salary_deductions: z.array(SalaryDeductionSchema).nullable().optional(),
});

export type StaffFormInput = z.input<typeof StaffFormSchema>;
export type StaffPayload = z.output<typeof StaffFormSchema>;

export const StaffResetPasswordSchema = z.object({
  password: z
    .string({
      required_error: "staff.reset_password.password.errors.required",
      invalid_type_error: "staff.reset_password.password.errors.required",
    })
    .min(8, { message: "staff.reset_password.password.errors.min" }),
});

export type StaffResetPasswordInput = z.input<typeof StaffResetPasswordSchema>;

export const STAFF_RESET_PASSWORD_DEFAULTS: StaffResetPasswordInput = {
  password: "",
};
