import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useState } from "react";

import { BalanceBadge } from "@/components/ui/Money";
import Modal from "@/components/ui/Modal";
import { Segmented } from "@/components/ui/Tabs";
import { ConfirmProvider, useConfirm } from "@/components/providers/ConfirmProvider";
import { paymentTitle, yourPart } from "@/components/expenses/ExpenseList";
import { safeNext } from "@/components/ProtectedRoute";
import type { Expense } from "@/utils/types";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/groups",
}));

describe("BalanceBadge", () => {
  it("says the direction in words and uses the matching colour", () => {
    const { rerender } = render(<BalanceBadge balance={150} />);
    let badge = screen.getByText("You get back ₹150.00");
    expect(badge.className).toContain("text-pos");

    rerender(<BalanceBadge balance={-20} />);
    badge = screen.getByText("You owe ₹20.00");
    expect(badge.className).toContain("text-neg");

    rerender(<BalanceBadge balance={0} />);
    badge = screen.getByText("You are settled up");
    expect(badge.className).toContain("text-muted");
  });

  it("short form next to a name", () => {
    render(<BalanceBadge balance={-5} short />);
    expect(screen.getByText("owes ₹5.00")).toBeInTheDocument();
  });
});

describe("Modal", () => {
  function Harness({ onClose }: { onClose: () => void }) {
    const [open, setOpen] = useState(true);
    return (
      <Modal
        open={open}
        onClose={() => {
          onClose();
          setOpen(false);
        }}
        title="Add an expense"
      >
        <input aria-label="Description" />
      </Modal>
    );
  }

  it("is an accessible dialog that closes on Escape", async () => {
    const onClose = vi.fn();
    render(<Harness onClose={onClose} />);
    const dialog = await screen.findByRole("dialog", { name: "Add an expense" });
    expect(dialog).toHaveAttribute("aria-modal", "true");

    fireEvent.keyDown(screen.getByLabelText("Description"), { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("closes from the close button", async () => {
    const onClose = vi.fn();
    render(<Harness onClose={onClose} />);
    fireEvent.click(await screen.findByRole("button", { name: "Close" }));
    expect(onClose).toHaveBeenCalled();
  });
});

describe("Segmented", () => {
  it("works as a radio group with arrow keys", () => {
    function Harness() {
      const [v, setV] = useState<"all" | "personal" | "groups">("all");
      return (
        <Segmented
          layoutId="t"
          label="Show"
          value={v}
          onChange={setV}
          items={[
            { id: "all", label: "All" },
            { id: "personal", label: "Personal" },
            { id: "groups", label: "Groups" },
          ]}
        />
      );
    }
    render(<Harness />);
    expect(screen.getByRole("radio", { name: "All" })).toHaveAttribute("aria-checked", "true");
    fireEvent.click(screen.getByRole("radio", { name: "Groups" }));
    expect(screen.getByRole("radio", { name: "Groups" })).toHaveAttribute("aria-checked", "true");
    fireEvent.keyDown(screen.getByRole("radiogroup"), { key: "ArrowRight" });
    expect(screen.getByRole("radio", { name: "All" })).toHaveAttribute("aria-checked", "true");
  });
});

describe("ConfirmProvider", () => {
  it("resolves true on confirm and false on cancel", async () => {
    const results: boolean[] = [];
    function Asker() {
      const confirm = useConfirm();
      return (
        <button onClick={async () => results.push(await confirm({ title: "Leave group?", confirmLabel: "Leave" }))}>
          ask
        </button>
      );
    }
    render(
      <ConfirmProvider>
        <Asker />
      </ConfirmProvider>
    );

    fireEvent.click(screen.getByText("ask"));
    fireEvent.click(await screen.findByRole("button", { name: "Leave" }));
    await waitFor(() => expect(results).toEqual([true]));

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    fireEvent.click(screen.getByText("ask"));
    fireEvent.click(await screen.findByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(results).toEqual([true, false]));
  });
});

describe("expense wording", () => {
  const me = "me";
  const base: Expense = {
    id: "e1",
    description: "Dinner",
    amount: 300,
    createdAt: new Date().toISOString(),
    groupId: "g1",
    paidById: me,
    paidBy: { id: me, name: "Riya" },
    expenseShare: [
      { id: "s1", userId: me, amount: 100 },
      { id: "s2", userId: "b", amount: 100, user: { name: "Bo" } },
      { id: "s3", userId: "c", amount: 100, user: { name: "Cy" } },
    ],
  };

  it("shows what you lent, borrowed, or that you were not involved", () => {
    expect(yourPart(base, me)).toEqual({ text: "you lent ₹200.00", value: 200 });
    expect(yourPart({ ...base, paidById: "b", paidBy: { id: "b", name: "Bo" } }, me)).toEqual({
      text: "you borrowed ₹100.00",
      value: -100,
    });
    expect(
      yourPart({ ...base, paidById: "b", paidBy: { id: "b" }, expenseShare: base.expenseShare!.slice(1) }, me).text
    ).toBe("not involved");
    expect(yourPart({ ...base, groupId: null }, me).text).toBe("personal");
  });

  it("describes payments from your point of view", () => {
    const payment: Expense = {
      ...base,
      isPayment: true,
      amount: 50,
      paidById: "b",
      paidBy: { id: "b", name: "Bo" },
      expenseShare: [{ id: "p", userId: me, amount: 50, user: { name: "Riya" } }],
    };
    expect(paymentTitle(payment, me)).toBe("Bo paid you");
    expect(yourPart(payment, me).text).toBe("you received");
    expect(paymentTitle({ ...payment, paidById: me, paidBy: { id: me }, expenseShare: [{ id: "p", userId: "b", amount: 50, user: { name: "Bo" } }] }, me)).toBe(
      "You paid Bo"
    );
  });
});

describe("safeNext", () => {
  it("only allows paths on this site", () => {
    expect(safeNext("/group/abc")).toBe("/group/abc");
    expect(safeNext("https://evil.example")).toBe("/groups");
    expect(safeNext("//evil.example")).toBe("/groups");
    expect(safeNext("/\\evil.example")).toBe("/groups");
    expect(safeNext(null)).toBe("/groups");
  });
});

