import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  ConfirmDialogProvider,
  useConfirm,
  type ConfirmOptions,
} from "@/components/ui/confirm-dialog";

function Trigger({
  options,
  onResult,
}: {
  options: ConfirmOptions;
  onResult: (confirmed: boolean) => void;
}) {
  const confirm = useConfirm();
  return (
    <button type="button" onClick={async () => onResult(await confirm(options))}>
      Open
    </button>
  );
}

function setup(options: ConfirmOptions) {
  const onResult = jest.fn();
  render(
    <ConfirmDialogProvider>
      <Trigger options={options} onResult={onResult} />
    </ConfirmDialogProvider>
  );
  return { onResult };
}

describe("ConfirmDialog", () => {
  it("shows the title and description and resolves true when confirmed", async () => {
    const user = userEvent.setup();
    const { onResult } = setup({
      title: "Delete project?",
      description: "This removes it for everyone.",
      confirmLabel: "Delete",
    });

    await user.click(screen.getByRole("button", { name: "Open" }));

    expect(screen.getByText("Delete project?")).toBeInTheDocument();
    expect(
      screen.getByText("This removes it for everyone.")
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Delete" }));

    expect(onResult).toHaveBeenCalledWith(true);
  });

  it("resolves false when cancelled", async () => {
    const user = userEvent.setup();
    const { onResult } = setup({ title: "Delete project?" });

    await user.click(screen.getByRole("button", { name: "Open" }));
    await user.click(screen.getByRole("button", { name: "Cancel" }));

    expect(onResult).toHaveBeenCalledWith(false);
  });

  it("styles the confirm button as destructive for delete actions", async () => {
    const user = userEvent.setup();
    setup({ title: "Delete project?", confirmLabel: "Delete", destructive: true });

    await user.click(screen.getByRole("button", { name: "Open" }));

    expect(screen.getByRole("button", { name: "Delete" }).className).toContain(
      "bg-destructive"
    );
  });

  it("uses default labels when none are provided", async () => {
    const user = userEvent.setup();
    setup({ title: "Proceed?" });

    await user.click(screen.getByRole("button", { name: "Open" }));

    expect(screen.getByRole("button", { name: "Confirm" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Cancel" })).toBeInTheDocument();
  });
});
