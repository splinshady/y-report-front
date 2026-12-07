import { useEffect, useState } from "react";
import { Button } from "../../components/ui/button";
import { FieldLabel } from "../../components/ui/field-label";
import { FileAttachment } from "../../components/ui/file-attachment";
import { Input } from "../../components/ui/input";
import { PageTitle } from "../../components/ui/type";
import { type Car, type CarPhotoUpdate, type CarsApi } from "./api";
import { readCarPhotoFile } from "./car-photo";
import { carsMessages } from "./messages";

type PhotoChoice = { state: "keep" } | { state: "remove" } | { state: "replace"; file: File };

function EditCarForm({
  car,
  photoUrl,
  api,
  onUpdated,
  onDeleted,
}: {
  car: Car;
  photoUrl: string | null;
  api: CarsApi;
  onUpdated: (car: Car) => void;
  onDeleted: (carId: string) => void;
}) {
  const [plate, setPlate] = useState(car.plate);
  const [photoChoice, setPhotoChoice] = useState<PhotoChoice>({ state: "keep" });
  const [saving, setSaving] = useState(false);

  async function submitSave() {
    const trimmed = plate.trim();
    if (trimmed.length === 0 || saving) {
      return;
    }

    setSaving(true);
    try {
      const photo: CarPhotoUpdate =
        photoChoice.state === "replace"
          ? { state: "replace", ...(await readCarPhotoFile(photoChoice.file)) }
          : photoChoice.state === "remove"
            ? { state: "remove" }
            : { state: "keep" };
      onUpdated(await api.update(car.id, { plate: trimmed, photo }));
    } catch {
      return;
    } finally {
      setSaving(false);
    }
  }

  async function submitDelete() {
    if (saving) {
      return;
    }

    setSaving(true);
    try {
      await api.remove(car.id);
      onDeleted(car.id);
    } catch {
      return;
    } finally {
      setSaving(false);
    }
  }

  return (
    <form
      aria-label={carsMessages.save}
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        void submitSave();
      }}
    >
      <div className="grid gap-1.5">
        <FieldLabel htmlFor="car-plate">{carsMessages.plate}</FieldLabel>
        <Input id="car-plate" value={plate} onChange={(event) => setPlate(event.target.value)} />
      </div>
      <div className="grid gap-1.5">
        <FieldLabel htmlFor="car-photo">{carsMessages.photo}</FieldLabel>
        <FileAttachment
          id="car-photo"
          file={photoChoice.state === "replace" ? photoChoice.file : null}
          previewUrl={photoChoice.state === "keep" ? photoUrl : null}
          accept="image/*"
          emptyTitle={carsMessages.photo}
          onFileChange={(next) => {
            setPhotoChoice(next ? { state: "replace", file: next } : { state: "remove" });
          }}
        />
      </div>
      <Button type="submit">{carsMessages.save}</Button>
      <Button type="button" onClick={() => void submitDelete()}>
        {carsMessages.deleteCar}
      </Button>
    </form>
  );
}

export function CarSettingsPage({
  carId,
  api,
  onDeleted,
}: {
  carId: string;
  api: CarsApi;
  onDeleted: (carId: string) => void;
}) {
  const [car, setCar] = useState<Car | null>(null);
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    let created: string | null = null;
    void (async () => {
      const cars = await api.list();
      const found = cars.find((item) => item.id === carId) ?? null;
      if (!active) {
        return;
      }
      setCar(found);
      if (!found?.hasPhoto) {
        setPhotoUrl(null);
        return;
      }
      const blob = await api.readPhoto(found.id);
      if (!blob || !active) {
        return;
      }
      created = URL.createObjectURL(blob);
      setPhotoUrl(created);
    })();

    return () => {
      active = false;
      if (created) {
        URL.revokeObjectURL(created);
      }
    };
  }, [api, carId]);

  if (!car) {
    return null;
  }

  return (
    <div className="flex flex-col gap-4">
      <PageTitle>{car.plate}</PageTitle>
      <EditCarForm
        key={`${car.id}:${car.plate}:${car.hasPhoto}`}
        car={car}
        photoUrl={photoUrl}
        api={api}
        onUpdated={(updated) => {
          setCar(updated);
          if (!updated.hasPhoto) {
            setPhotoUrl(null);
          }
        }}
        onDeleted={onDeleted}
      />
    </div>
  );
}
