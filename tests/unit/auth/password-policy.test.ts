import { describe, expect, it } from "vitest";
import { ChangePasswordFormSchema } from "@/components/profiles/change-password-type";
import { StaffFormSchema, StaffResetPasswordSchema } from "@/components/staffs/staff-type";
import {
  PASSWORD_ERRORS,
  passwordError,
  passwordStrength,
} from "@/lib/auth/password-policy";

describe("password policy", () => {
  // API-র Password::defaults() এর মতোই ৮–১২৮ অক্ষর, অন্তত একটি অক্ষর ও একটি সংখ্যা চাওয়া হয় কিনা যাচাই।
  it("Password rule: refuses short, too long, letter-only and number-only passwords and accepts a mixed one", () => {
    expect(passwordError("abc123")).toBe(PASSWORD_ERRORS.min);
    expect(passwordError(`a1${"x".repeat(127)}`)).toBe(PASSWORD_ERRORS.max);
    expect(passwordError("password")).toBe(PASSWORD_ERRORS.number);
    expect(passwordError("12345678")).toBe(PASSWORD_ERRORS.letter);
    expect(passwordError("river42stone")).toBeNull();
    expect(passwordError("পাসওয়ার্ড৪২১")).toBeNull();
  });

  // মিটার: নিয়ম না মানলে ০, সাধারণ পাসওয়ার্ডে "Fair", লম্বা ও মিশ্র পাসওয়ার্ডে বেশি স্কোর, আর 12345678a ধরনের সহজ ক্রম "Fair" এর উপরে ওঠে না।
  it("Password strength: scores rule breakers 0, plain passwords fair, long mixed ones higher and simple runs no higher than fair", () => {
    expect(passwordStrength("")).toBe(0);
    expect(passwordStrength("letters1")).toBe(1);
    expect(passwordStrength("river42stone")).toBe(2);
    expect(passwordStrength("River42stone")).toBe(3);
    expect(passwordStrength("River42-stone!")).toBe(4);
    expect(passwordStrength("abcdefgh12345678XY!")).toBe(1);
    expect(passwordStrength("aaaaaaaa1")).toBe(1);
  });

  // স্টাফ রিসেট, পাসওয়ার্ড পরিবর্তন আর স্টাফ এডিট ফর্ম একই নিয়ম মানে; এডিটে খালি পাসওয়ার্ড চলবে (পুরনোটাই থাকে)।
  it("Password forms: staff reset and change password refuse a weak password, and staff edit accepts an empty one", () => {
    expect(StaffResetPasswordSchema.safeParse({ password: "password" }).success).toBe(false);
    expect(StaffResetPasswordSchema.safeParse({ password: "river42stone" }).success).toBe(true);

    const change = ChangePasswordFormSchema.safeParse({
      current_password: "old",
      password: "12345678",
      password_confirmation: "12345678",
    });
    expect(change.success).toBe(false);

    const staff = { name: "Rahim", phone: "01711111111" };
    expect(StaffFormSchema.safeParse({ ...staff, password: "" }).success).toBe(true);
    expect(StaffFormSchema.safeParse({ ...staff, password: "weak" }).success).toBe(false);
  });
});
