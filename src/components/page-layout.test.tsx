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

    const layout = screen.getByText("Контент").parentElement;

    expect(layout?.className).toContain("mx-auto");
    expect(layout?.className).toContain("max-w-screen-xl");
    expect(layout?.className).toContain("flex-1");
    expect(layout?.className).toContain("min-h-0");
    expect(layout?.className).toContain("overflow-y-auto");
    expect(layout?.className).toContain("py-4");
    expect(layout?.className).toContain(pageGutterClassName);
  });

  it("может запретить прокрутку страницы", () => {
    render(
      <PageLayout scroll={false}>
        <p>Без прокрутки</p>
      </PageLayout>,
    );

    const layout = screen.getByText("Без прокрутки").parentElement;

    expect(layout?.className).toContain("overflow-hidden");
    expect(layout?.className).not.toContain("overflow-y-auto");
  });
});
