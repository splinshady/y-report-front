import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { CarCard } from "./car-card";

afterEach(() => {
  cleanup();
});

describe("CarCard", () => {
  it("показывает номер и фото", () => {
    render(<CarCard plate="А001АА77" photoUrl="blob:car" />);

    const card = screen.getByRole("button", { name: "А001АА77" });
    expect(card.className).toContain("rounded-2xl");
    expect(card.querySelector("img")?.getAttribute("src")).toBe("blob:car");
    expect(card.getAttribute("data-selected")).toBe("false");
  });

  it("отмечает выбранную карточку", () => {
    render(<CarCard plate="А001АА77" selected />);

    const card = screen.getByRole("button", { name: "А001АА77" });
    expect(card.getAttribute("data-selected")).toBe("true");
    expect(card.className).toContain("ring-2");
  });
});
