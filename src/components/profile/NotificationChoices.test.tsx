import { renderToStaticMarkup as html } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("@/app/(app)/profile/push-actions", () => ({ saveNotificationSettingsAction: vi.fn() }));
const { NotificationChoices } = await import("./NotificationChoices");

describe("what to be notified about (T59)", () => {
  const markup = html(<NotificationChoices initial={{ newInvites: true, replies: false, reminder: "day" }} />);

  it("has a switch for New invites and Replies that says whether it is on, at least 44 px", () => {
    expect([...markup.matchAll(/role="switch" aria-checked="(true|false)"[^>]*min-h-12.*?font-semibold">([^<]+)</g)].map((m) => [m[2], m[1]])).toEqual([
      ["New invites", "true"],
      ["Replies", "false"],
    ]);
  });
  it("has the three reminder choices under their name, with the chosen one pressed", () => {
    expect(markup).toContain('role="group" aria-labelledby="reminder-label"');
    expect([...markup.matchAll(/aria-pressed="(true|false)"[^>]*>([^<]+)</g)].map((m) => [m[2], m[1]])).toEqual([
      ["Off", "false"],
      ["1 hour", "false"],
      ["1 day", "true"],
    ]);
    expect(markup).not.toContain("bg-accent");
  });
});
