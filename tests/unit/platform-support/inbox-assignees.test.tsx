import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { InboxAssigneeSelect } from "@/components/platform-support/admin/inbox-assignees";

const selectProps = vi.hoisted(() => ({ last: null as null | { value: unknown; onChange: (value: unknown) => void; options: { label: string; value: string }[] } }));

vi.mock("react-i18next", () => ({ useTranslation: () => ({ t: (key: string) => key }) }));
vi.mock("@/context/app-provider", () => ({ useProfile: () => ({ profile: { id: "staff-1" } }) }));
vi.mock("@/hooks/use-api-query", () => ({
  default: () => ({ data: { data: [{ uuid: "agent-1", name: "Rahim" }] } }),
}));
vi.mock("@/components/platform-support/admin/inbox-model", () => ({
  parseAssignees: (rows: unknown) => rows,
  platformQueryKey: () => ["assignees"],
}));
vi.mock("@/components/controls/select-box", () => ({
  SelectBox: (props: { value: unknown; onChange: (value: unknown) => void; options: { label: string; value: string }[] }) => {
    selectProps.last = props;
    const chosen = props.options.find((option) => option.value === props.value);
    return <div data-testid="chosen">{chosen?.label ?? "placeholder"}</div>;
  },
}));

describe("InboxAssigneeSelect", () => {
  // ফাঁকা মান ("যে কেউ" / "কাউকে দেওয়া হয়নি") ড্রপডাউনে নিজের লেবেল দেখায়, প্লেসহোল্ডার নয়; আর বেছে নিলে বাইরে ফাঁকা মানই যায় কিনা যাচাই করি।
  it("Support assignee select: shows the label of the empty choice and still sends an empty value", () => {
    const filterChange = vi.fn();
    const filter = render(<InboxAssigneeSelect enabled value="" onChange={filterChange} id="f" mode="filter" />);
    expect(screen.getByTestId("chosen")).toHaveTextContent("platform_support.inbox.filters.any_assignee");
    selectProps.last?.onChange(selectProps.last.options[0].value);
    expect(filterChange).toHaveBeenCalledWith("");
    selectProps.last?.onChange("unassigned");
    expect(filterChange).toHaveBeenCalledWith("unassigned");
    filter.unmount();

    const assignChange = vi.fn();
    render(<InboxAssigneeSelect enabled value="" onChange={assignChange} id="a" mode="assign" />);
    expect(screen.getByTestId("chosen")).toHaveTextContent("platform_support.inbox.unassigned_agent");
    selectProps.last?.onChange("agent-1");
    expect(assignChange).toHaveBeenCalledWith("agent-1");
  });
});
