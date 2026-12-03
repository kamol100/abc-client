import { render } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import ClientPackageForm from "@/components/client-packages/client-package-form";

const formBuilderProps = vi.fn();

vi.mock("@/context/app-provider", () => ({ useProfile: () => ({ profile: null }) }));
vi.mock("@/components/my-dialog", () => ({
  MyDialog: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));
vi.mock("@/components/form-trigger", () => ({ default: () => null }));
vi.mock("@/components/form-wrapper/form-builder", () => ({
  default: (props: { successMessage?: string }) => {
    formBuilderProps(props);
    return null;
  },
}));

const lastSuccessMessage = () => formBuilderProps.mock.calls.at(-1)?.[0]?.successMessage;

describe("PackageForm success toast", () => {
  beforeEach(() => formBuilderProps.mockClear());

  // প্যাকেজ আপডেট সফল হলে অনুবাদ করা সাকসেস টোস্ট দেখানো হয় কিনা যাচাই করি। প্রত্যাশা: «shows the package updated toast after an edit is saved»।
  it("Package form: shows the package updated toast after an edit is saved", () => {
    render(<ClientPackageForm mode="edit" method="PUT" data={{ id: 1 }} />);

    expect(lastSuccessMessage()).toBe("package.updated");
  });

  // নতুন প্যাকেজ তৈরিতে সার্ভারের মেসেজই টোস্টে থাকে কিনা যাচাই করি। প্রত্যাশা: «leaves the create toast to the server message»।
  it("Package form: leaves the create toast to the server message", () => {
    render(<ClientPackageForm mode="create" />);

    expect(lastSuccessMessage()).toBeUndefined();
  });
});
