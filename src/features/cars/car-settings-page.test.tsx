import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { attachmentMessages } from "../../messages/attachment";
import { type Car, type CarPhotoUpdate, type CarsApi } from "./api";
import { CarSettingsPage } from "./car-settings-page";
import { carsMessages } from "./messages";

const firstPlate = "А111АА11";

function createMemoryCars(initial: Car[] = []): {
  api: CarsApi;
  updates: Array<{ carId: string; plate: string; photo: CarPhotoUpdate }>;
} {
  let cars = initial.map((car) => ({ ...car }));
  const updates: Array<{ carId: string; plate: string; photo: CarPhotoUpdate }> = [];

  const api: CarsApi = {
    list: async () => cars.map((car) => ({ ...car })),
    create: async () => {
      throw new Error("create");
    },
    update: async (carId, input) => {
      updates.push({ carId, plate: input.plate, photo: input.photo });
      const car = cars.find((item) => item.id === carId);
      if (!car) {
        throw new Error("missing");
      }
      car.plate = input.plate;
      if (input.photo.state === "replace") {
        car.hasPhoto = true;
      }
      if (input.photo.state === "remove") {
        car.hasPhoto = false;
      }
      return { ...car };
    },
    remove: async (carId) => {
      cars = cars.filter((item) => item.id !== carId);
    },
    readPhoto: async (carId) => {
      const car = cars.find((item) => item.id === carId);
      if (!car?.hasPhoto) {
        return null;
      }
      return new Blob([Uint8Array.from([1, 2, 3])], { type: "image/png" });
    },
  };

  return { api, updates };
}

async function settle() {
  await act(async () => {
    for (let step = 0; step < 8; step += 1) {
      await Promise.resolve();
    }
  });
}

describe("CarSettingsPage", () => {
  afterEach(() => {
    cleanup();
  });

  it("сохраняет номер, фото остаётся, заменяется или снимается очисткой", async () => {
    const memory = createMemoryCars([{ id: "car-1", plate: firstPlate, hasPhoto: true }]);
    const originalCreate = URL.createObjectURL;
    const originalRevoke = URL.revokeObjectURL;
    URL.createObjectURL = () => "blob:car-photo";
    URL.revokeObjectURL = () => undefined;
    const deleted: string[] = [];

    try {
      render(<CarSettingsPage carId="car-1" api={memory.api} onDeleted={(carId) => deleted.push(carId)} />);
      await settle();

      const editForm = screen.getByRole("form", { name: carsMessages.save });
      expect(editForm.querySelector("img")?.getAttribute("src")).toBe("blob:car-photo");
      fireEvent.click(within(editForm).getByRole("button", { name: carsMessages.save }));
      await settle();
      expect(memory.updates.at(-1)?.photo).toEqual({ state: "keep" });
      expect(screen.getByRole("heading", { name: firstPlate })).toBeTruthy();

      const file = new File(["photo"], "car.png", { type: "image/png" });
      const editAfterKeep = screen.getByRole("form", { name: carsMessages.save });
      const photoInput = within(editAfterKeep).getByLabelText(carsMessages.photo);
      Object.defineProperty(photoInput, "files", { configurable: true, value: [file] });
      fireEvent.change(photoInput);
      const plateInput = within(editAfterKeep).getByRole("textbox", { name: carsMessages.plate });
      fireEvent.change(plateInput, { target: { value: "  В456  " } });
      fireEvent.click(within(editAfterKeep).getByRole("button", { name: carsMessages.save }));
      await settle();

      const replaced = memory.updates.at(-1);
      expect(replaced?.plate).toBe("В456");
      expect(replaced?.photo.state).toBe("replace");
      if (replaced?.photo.state === "replace") {
        expect(replaced.photo.contentType).toBe("image/png");
        expect(replaced.photo.data.length).toBeGreaterThan(0);
      }
      expect(screen.getByRole("heading", { name: "В456" })).toBeTruthy();

      const editAfterReplace = screen.getByRole("form", { name: carsMessages.save });
      fireEvent.click(
        within(editAfterReplace).getByRole("button", { name: attachmentMessages.remove(carsMessages.photo) }),
      );
      fireEvent.click(within(editAfterReplace).getByRole("button", { name: carsMessages.save }));
      await settle();
      expect(memory.updates.at(-1)?.photo).toEqual({ state: "remove" });
      expect(screen.getByRole("form", { name: carsMessages.save }).querySelector("img")).toBeNull();
      expect(deleted).toEqual([]);
    } finally {
      URL.createObjectURL = originalCreate;
      URL.revokeObjectURL = originalRevoke;
    }
  });

  it("удаление машины вызывает onDeleted", async () => {
    const memory = createMemoryCars([{ id: "car-1", plate: firstPlate, hasPhoto: false }]);
    const deleted: string[] = [];
    render(<CarSettingsPage carId="car-1" api={memory.api} onDeleted={(carId) => deleted.push(carId)} />);
    await settle();

    fireEvent.click(screen.getByRole("button", { name: carsMessages.deleteCar }));
    await settle();
    expect(deleted).toEqual(["car-1"]);
  });
});
