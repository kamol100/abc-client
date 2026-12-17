import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { profileDisplayName } from "@/components/profiles/profile-helpers";
import { ResellerProfile } from "@/components/profiles/reseller-profile";
import type { Profile, ProfileReseller } from "@/types/app";

vi.mock("@/lib/auth/staff-sign-out", () => ({
  signOutStaff: vi.fn(),
}));

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

vi.mock("@/context/app-provider", async (original) => ({
  ...(await original<typeof import("@/context/app-provider")>()),
  usePermissions: () => ({ hasPermission: () => false }),
}));

vi.mock("@/components/profiles/change-password-dialog", () => ({
  ChangePasswordDialog: () => null,
}));

vi.mock("@/components/theme-customizer", () => ({
  ThemeSettingsDialog: () => null,
}));

const baseProfile: Profile = {
  id: "user-1",
  name: "Login Name",
  status: 1,
};

describe("profileDisplayName", () => {
  // প্রোফাইলে স্টাফ রেকর্ড থাকলে লগইনের নাম নয়, স্টাফের নাম দেখানো হয় কি না যাচাই করি।
  it("Profile name: shows the staff name when the login has a staff record", () => {
    expect(
      profileDisplayName({ ...baseProfile, staff: { id: "staff-1", name: "Rahim Uddin" } }),
    ).toBe("Rahim Uddin");
  });

  // স্টাফ রেকর্ড না থাকলে বা স্টাফের নাম ফাঁকা হলে লগইনের নাম দেখানো হয় কি না যাচাই করি।
  it("Profile name: falls back to the login name without a staff name", () => {
    expect(profileDisplayName(baseProfile)).toBe("Login Name");
    expect(profileDisplayName({ ...baseProfile, staff: { id: "staff-1", name: "  " } })).toBe("Login Name");
    expect(profileDisplayName(null)).toBe("");
  });
});

describe("ResellerProfile menu button", () => {
  const reseller: ProfileReseller = { uuid: "reseller-1", name: "Speed Net" };

  // রিসেলারের স্টাফ লগইন করলে মেনুতে প্রথম অক্ষর রিসেলারের নয়, স্টাফের নাম থেকে আসে কি না যাচাই করি।
  it("Reseller profile menu: initials come from the staff name, not the reseller name", () => {
    render(
      <ResellerProfile
        profile={{ ...baseProfile, reseller, staff: { id: "staff-1", name: "Karim Mia" } }}
        reseller={reseller}
      />,
    );

    expect(screen.getByText("KM")).toBeInTheDocument();
    expect(screen.queryByText("SN")).not.toBeInTheDocument();
  });
});
