import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { attachmentMessages } from "../../messages/attachment";
import { FileAttachment } from "./file-attachment";

afterEach(() => {
  cleanup();
});

describe("FileAttachment", () => {
  it("пустой слот предлагает выбрать файл", () => {
    render(<FileAttachment id="photo-1" file={null} emptyTitle="Фото 1" onFileChange={() => undefined} />);

    expect(screen.getByText("Фото 1")).toBeTruthy();
    expect(screen.getByText(attachmentMessages.choose)).toBeTruthy();
    expect(document.querySelector('[data-slot="attachment"]')?.getAttribute("data-state")).toBe("idle");
    expect(document.querySelector('input[type="file"]')).toBeTruthy();
  });

  it("выбранный файл показывает имя и готовность", () => {
    const file = new File(["img"], "dash.png", { type: "image/png" });
    render(<FileAttachment id="photo-1" file={file} emptyTitle="Фото 1" onFileChange={() => undefined} />);

    expect(screen.getByText("dash.png")).toBeTruthy();
    expect(screen.getByText(attachmentMessages.ready)).toBeTruthy();
    expect(screen.getByRole("button", { name: attachmentMessages.remove("dash.png") })).toBeTruthy();
  });

  it("ошибка показывает причину и повтор", () => {
    render(
      <FileAttachment
        id="photo-1"
        file={null}
        invalid
        errorText="Добавьте фото"
        emptyTitle="Фото 1"
        onFileChange={() => undefined}
      />,
    );

    expect(document.querySelector('[data-slot="attachment"]')?.getAttribute("data-state")).toBe("error");
    expect(screen.getByText("Добавьте фото")).toBeTruthy();
    expect(screen.getByRole("button", { name: attachmentMessages.retry("Фото 1") })).toBeTruthy();
  });

  it("очистка снимает файл", () => {
    const chosen: Array<File | null> = [];
    const file = new File(["img"], "dash.png", { type: "image/png" });
    render(<FileAttachment id="photo-1" file={file} emptyTitle="Фото 1" onFileChange={(next) => chosen.push(next)} />);

    fireEvent.click(screen.getByRole("button", { name: attachmentMessages.remove("dash.png") }));
    expect(chosen).toEqual([null]);
  });
});
