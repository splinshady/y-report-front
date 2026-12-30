import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { alertMessages } from "../../messages/alert";
import { ConfirmAlert } from "./confirm-alert";

afterEach(() => {
  cleanup();
});

describe("ConfirmAlert", () => {
  it("показывает заголовок, текст, отмену и подтверждение", () => {
    const onCancel = vi.fn();
    const onConfirm = vi.fn();

    render(
      <ConfirmAlert
        open
        title="Удалить эту заявку?"
        description="Удалить эту заявку?"
        cancelLabel={alertMessages.cancel}
        confirmLabel="Подтвердить"
        onCancel={onCancel}
        onConfirm={onConfirm}
      />,
    );

    expect(screen.getByRole("alertdialog", { name: "Удалить эту заявку?" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: alertMessages.cancel }));
    expect(onCancel).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole("button", { name: "Подтвердить" }));
    expect(onConfirm).toHaveBeenCalled();
    expect(screen.getByRole("button", { name: "Подтвердить" }).className).toContain("min-h-touch");
  });

  it("не подтверждает действие, если кнопка недоступна", () => {
    const onConfirm = vi.fn();

    render(
      <ConfirmAlert
        open
        title="Удалить эту заявку?"
        description="На эту заявку уже есть отчёт, изменить или удалить её нельзя."
        cancelLabel={alertMessages.cancel}
        confirmLabel="Подтвердить"
        confirmDisabled
        onCancel={() => undefined}
        onConfirm={onConfirm}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Подтвердить" }));
    expect(onConfirm).not.toHaveBeenCalled();
    expect((screen.getByRole("button", { name: "Подтвердить" }) as HTMLButtonElement).disabled).toBe(true);
  });
});
