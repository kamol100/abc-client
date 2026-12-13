import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import SubscriptionPlanForm from "@/components/subscription/subscription-plan-form";
import { inputById, mockApi, renderWithClient, stubBrowserApis, writeRequests } from "../form/builder/harness";

vi.mock("@/app/actions", () => ({ useFetch: vi.fn() }));
vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: "en" } }),
}));
vi.mock("react-toastify", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("@/context/app-provider", () => ({
  usePermissions: () => ({ hasPermission: () => true }),
}));
vi.mock("@/components/subscription/plan-feature-matrix", () => ({ default: () => null }));

const plan = {
  id: "plan-1",
  name: "Basic",
  audience: "company",
  visibility: "public" as const,
  description: "",
  highlights: ["Clients, packages, zones", "Support tickets"],
  price: 1000,
  billing_interval: "month",
  yearly_mode: "ten_months" as const,
  trial_days: 14,
  tax_percent: 0,
  grace_days: 3,
  sort_order: 1,
  is_active: true,
  is_default: false,
  slabs: [
    { position: 1, min_clients: 0, max_clients: 500, monthly_price: 1000, yearly_price: 10000, yearly_price_set: null },
    { position: 2, min_clients: 501, max_clients: null, monthly_price: 1500, yearly_price: 15000, yearly_price_set: null },
  ],
  limits: { staff: null, routers: null, olts: null },
  audience_subscribers: [],
  features: [{ id: "f-1", key: "clients", name: "Clients", expired_mode: "read_only" }],
};

function openEditor() {
  return renderWithClient(
    <SubscriptionPlanForm mode="edit" data={plan} api="/subscription-plans" method="PUT" open onOpenChange={() => {}} />
  );
}

describe("subscription plan editor", () => {
  beforeEach(() => {
    stubBrowserApis();
    mockApi();
  });

  // এডিটর খুললে চারটি অংশ, প্ল্যানের ফিচার, আর ধাপের "থেকে" ঘর উপরের ধাপ থেকে নিজে ভরা দেখায় কিনা যাচাই করি।
  it("Plan editor: shows the four sections, the plan's features, and each slab starting one client after the slab above", async () => {
    openEditor();

    expect(await screen.findByText("subscription.plan.editor.slab.title")).toBeInTheDocument();
    expect(screen.getByText("subscription.plan.editor.limits.title")).toBeInTheDocument();
    expect(screen.getByText("subscription.plan.editor.features.title")).toBeInTheDocument();
    expect(screen.getByText("Clients")).toBeInTheDocument();
    expect(screen.getByText("subscription.mode.read_only")).toBeInTheDocument();
    expect(inputById("slabs.0.min_clients").value).toBe("0");
    expect(inputById("slabs.1.min_clients").value).toBe("501");
    // The last slab has no upper limit: nothing to type there.
    expect(inputById("slabs.1.max_clients").readOnly).toBe(true);
    expect(inputById("slabs.1.max_clients").value).toBe("subscription.plan.editor.after_last.unlimited");
    // An empty yearly price shows what the yearly rule comes to.
    expect(inputById("slabs.0.yearly_price").placeholder).toBe("10000");
    expect(inputById("highlights").value).toBe("Clients, packages, zones\nSupport tickets");
  });

  // উপরের ধাপের সীমা বদলালে পরের ধাপের "থেকে" ঘর সাথে সাথে বদলায় কিনা যাচাই করি।
  it("Plan editor: typing another limit on a slab moves where the next slab starts", async () => {
    const user = userEvent.setup();
    openEditor();

    const limit = await waitFor(() => inputById("slabs.0.max_clients"));
    await user.clear(limit);
    await user.type(limit, "800");

    await waitFor(() => expect(inputById("slabs.1.min_clients").value).toBe("801"));
  });

  // সেভ করলে ধাপ, মূল সুবিধা ও অবস্থা API যেভাবে চায় সেভাবে যায় কিনা যাচাই করি।
  it("Plan editor: saving sends the slabs, the highlight lines and the status as the plan API takes them", async () => {
    const user = userEvent.setup();
    openEditor();

    await screen.findByText("subscription.plan.editor.slab.title");
    await user.click(screen.getByRole("button", { name: "common.save" }));

    await waitFor(() => expect(writeRequests()).toHaveLength(1));
    const request = writeRequests()[0];
    expect(request.url).toBe("/subscription-plans/plan-1");
    expect(request.data).toMatchObject({
      name: "Basic",
      audience: "company",
      is_active: true,
      highlights: ["Clients, packages, zones", "Support tickets"],
      slabs: [
        { max_clients: 500, monthly_price: 1000, yearly_price: null },
        { max_clients: null, monthly_price: 1500, yearly_price: null },
      ],
      limits: { staff: null, routers: null, olts: null },
    });
  });
});
