import { randomUUID } from "node:crypto";
import { expect, expectTicketDetails, test, ticketRow, withOwnedTicket } from "@/tests/e2e/support-tickets/fixtures";

test.describe("support ticket conversation", () => {
  // নির্বাচিত টিকিটের কথোপকথন খোলে এবং Back দিয়ে তালিকায় ফেরা যায় কি না দেখি।
  test("ST-C01 Open a support ticket: show the selected conversation and return to the list with Back", async ({ page, staff }) => {
    await withOwnedTicket(staff, async (ticket) => {
      await page.goto("/tickets");
      await ticketRow(page, ticket.ticket_code).getByRole("link", { name: "View", exact: true }).click();
      await expectTicketDetails(page, ticket);
      expect(await staff.messages(ticket.id)).toHaveLength(0);
      await expect(page.getByText("No messages yet", { exact: true })).toBeVisible();

      await page.getByRole("link", { name: "Tickets", exact: true }).click();
      await expect(page).toHaveURL(/\/tickets$/);
      await expect(page.getByText(ticket.ticket_code, { exact: true })).toBeVisible();
    });
  });

  // স্টাফের একটি উত্তর একবারই সেভ হয় এবং রিলোডের পরও থাকে কি না দেখি।
  test("ST-C02 Reply to a support ticket: save one reply and keep it after reload", async ({ page, staff }) => {
    await withOwnedTicket(staff, async (ticket) => {
      const reply = `E2E reply ${randomUUID()}`;
      await page.goto(`/tickets/view/${ticket.id}`);
      const composer = page.getByPlaceholder("Type your reply here...");
      await composer.fill(reply);
      await page.getByRole("button", { name: "Send Reply", exact: true }).click();

      await expect(composer).toHaveValue("");
      await expect(page.getByText(reply, { exact: true })).toHaveCount(1);
      expect(await staff.messages(ticket.id)).toHaveLength(1);

      const stored = await staff.messages(ticket.id);
      const matches = stored.filter((row) => row.message === reply);
      expect(matches).toHaveLength(1);
      const author = matches[0].staff?.name ?? matches[0].client?.name ?? "—";
      const bubble = page.getByRole("region", { name: "Conversation", exact: true })
        .getByText(reply, { exact: true }).locator("..");
      await expect(bubble.getByText(author, { exact: true })).toBeVisible();
      // The API exposes diffForHumans, so separate reads can differ by one second.
      const recentTime = /\b\d+ (?:seconds?|minutes?) ago\b/;
      expect(matches[0].created_at, "The new persisted reply has a recent relative creation time").toMatch(recentTime);
      await expect(bubble.locator(":scope > span")).toContainText(recentTime);

      await page.reload();
      await expect(page.getByText(reply, { exact: true })).toHaveCount(1);
      await expect(page.getByText(ticket.message, { exact: true })).toBeVisible();
      const reread = await staff.messages(ticket.id);
      expect(reread.filter((row) => row.message === reply)).toHaveLength(1);
    });
  });

  // খালি উত্তর পাঠাতে দেয় না এবং কথোপকথনে নতুন বার্তা যোগ হয় না কি না দেখি।
  test("ST-C03 Empty ticket reply: reject the message without adding to the conversation", async ({ page, staff }) => {
    await withOwnedTicket(staff, async (ticket) => {
      await page.goto(`/tickets/view/${ticket.id}`);
      const composer = page.getByPlaceholder("Type your reply here...");
      await composer.fill("kept draft");
      await composer.fill("");
      await page.getByRole("button", { name: "Send Reply", exact: true }).click();

      await expect(page.getByText("Reply message is required", { exact: true })).toBeVisible();
      await expect(page.getByText("Reply sent successfully")).toHaveCount(0);
      await expect(page.getByText("No messages yet", { exact: true })).toBeVisible();
      await expect(page.getByRole("region", { name: "Conversation" }).getByText(ticket.message, { exact: true })).toBeVisible();
      expect(await staff.messages(ticket.id)).toHaveLength(0);
    });
  });
});
