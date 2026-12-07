import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Input } from "./input";

describe("Input", () => {
  it("берёт скругление, границу и высоту касания из токенов", () => {
    render(<Input aria-label="Поле" />);

    const field = screen.getByRole("textbox", { name: "Поле" });
    expect(field.className).toContain("min-h-touch");
    expect(field.className).toContain("rounded-lg");
    expect(field.className).toContain("border-input");
    expect(field.className).toContain("bg-transparent");
  });
});
