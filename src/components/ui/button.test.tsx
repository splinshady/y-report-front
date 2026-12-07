import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Button } from "./button";

describe("Button", () => {
  it("берёт высоту касания и цвета shadcn primary", () => {
    render(<Button>Дальше</Button>);

    const button = screen.getByRole("button", { name: "Дальше" });

    expect(button.className).toContain("min-h-touch");
    expect(button.className).toContain("rounded-md");
    expect(button.className).toContain("bg-primary");
    expect(button.className).toContain("cursor-pointer");
    expect(button.className).toContain("touch-manipulation");
    expect(button.className).toContain("focus-visible:ring-ring/50");
  });
});
