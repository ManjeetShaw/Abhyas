import { describe, test, expect, vi } from "vitest";
import { render, screen, act } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NotificationProvider, useNotify } from "./NotificationContext";

function TestHarness() {
  const notify = useNotify();
  return (
    <button onClick={() => notify("Something happened", { type: "success", icon: "✅" })}>
      Trigger toast
    </button>
  );
}

describe("NotificationContext (toast system)", () => {
  test("useNotify throws a clear error when used outside the provider", () => {
    // Suppress the expected React error-boundary console noise for this
    // deliberate misuse test.
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    function Bare() {
      useNotify();
      return null;
    }
    expect(() => render(<Bare />)).toThrow(/NotificationProvider/);
    spy.mockRestore();
  });

  test("notify() displays a toast with the given message", async () => {
    const user = userEvent.setup();
    render(
      <NotificationProvider>
        <TestHarness />
      </NotificationProvider>
    );

    await user.click(screen.getByText("Trigger toast"));
    expect(screen.getByText("Something happened")).toBeInTheDocument();
  });

  test("clicking a toast dismisses it", async () => {
    const user = userEvent.setup();
    render(
      <NotificationProvider>
        <TestHarness />
      </NotificationProvider>
    );

    await user.click(screen.getByText("Trigger toast"));
    const toast = screen.getByText("Something happened");
    await user.click(toast);
    expect(screen.queryByText("Something happened")).not.toBeInTheDocument();
  });
});
