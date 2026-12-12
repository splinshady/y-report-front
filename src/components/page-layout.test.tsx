import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { PageLayout, pageGutterClassName } from "./page-layout";

describe("PageLayout", () => {
  it("держит контент в колонке xl с боковыми отступами по брейкпоинтам", () => {
    render(
      <PageLayout>
        <p>Контент</p>
      </PageLayout>,
    );

    const column = screen.getByText("Контент").closest(".max-w-screen-xl");
    const scroll = screen.getByText("Контент").closest("[data-slot=scroll-area]");

    expect(column?.className).toContain("mx-auto");
    expect(column?.className).toContain("max-w-screen-xl");
    expect(column?.className).toContain("py-4");
    expect(column?.className).toContain(pageGutterClassName);
    expect(scroll?.className).toContain("w-full");
    expect(scroll?.className).toContain("flex-1");
    expect(scroll?.className).toContain("min-h-0");
    expect(scroll?.contains(column ?? null)).toBe(true);
    expect(column?.contains(scroll ?? null)).toBe(false);
  });

  it("может запретить прокрутку страницы", () => {
    render(
      <PageLayout scroll={false}>
        <p>Без прокрутки</p>
      </PageLayout>,
    );

    const shell = screen.getByText("Без прокрутки").parentElement;

    expect(shell?.querySelector("[data-slot=scroll-area]")).toBeNull();
    expect(shell?.className).toContain("w-full");
    expect(shell?.className).toContain("overflow-hidden");
    expect(shell?.className).not.toContain("overflow-y-auto");
    expect(shell?.className).not.toContain("max-w-screen-xl");
  });
});
