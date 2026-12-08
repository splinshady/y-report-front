import { useEffect, useState } from "react";
import { Button } from "../../components/ui/button";
import { ScrollArea } from "../../components/ui/scroll-area";
import { FieldLabel } from "../../components/ui/field-label";
import { FileAttachment } from "../../components/ui/file-attachment";
import { Input } from "../../components/ui/input";
import { type Car, type CarsApi } from "./api";
import { CarCard, CarCardLink } from "./car-card";
import { readCarPhotoFile } from "./car-photo";
import { carsMessages } from "./messages";

export function CarsScreen({
  api,
  canManage,
  selectedId,
  onSelect,
  openInSettings = false,
  layout = "card",
}: {
  api: CarsApi;
  canManage: boolean;
  selectedId?: string | null;
  onSelect?: (carId: string | null) => void;
  openInSettings?: boolean;
  layout?: "card" | "header";
}) {
  const [cars, setCars] = useState<Car[]>([]);
  const [draftPlate, setDraftPlate] = useState("");
  const [draftPhoto, setDraftPhoto] = useState<File | null>(null);
  const [draftFileKey, setDraftFileKey] = useState(0);
  const [photoUrls, setPhotoUrls] = useState<Record<string, string>>({});

  useEffect(() => {
    let active = true;
    void api
      .list()
      .then((loaded) => {
        if (active) {
          setCars(loaded);
        }
      })
      .catch(() => undefined);

    return () => {
      active = false;
    };
  }, [api]);

  useEffect(() => {
    let active = true;
    const created: string[] = [];
    void (async () => {
      const next: Record<string, string> = {};
      for (const car of cars) {
        if (!car.hasPhoto) {
          continue;
        }
        const blob = await api.readPhoto(car.id);
        if (!blob) {
          continue;
        }
        const url = URL.createObjectURL(blob);
        if (!active) {
          URL.revokeObjectURL(url);
          continue;
        }
        created.push(url);
        next[car.id] = url;
      }
      if (active) {
        setPhotoUrls(next);
      }
    })();

    return () => {
      active = false;
      for (const url of created) {
        URL.revokeObjectURL(url);
      }
    };
  }, [api, cars]);

  async function submitCreate() {
    const plate = draftPlate.trim();
    if (plate.length === 0) {
      return;
    }

    try {
      const photo = draftPhoto ? await readCarPhotoFile(draftPhoto) : null;
      const created = await api.create({ plate, photo });
      setCars((current) => [...current, created]);
      setDraftPlate("");
      setDraftPhoto(null);
      setDraftFileKey((key) => key + 1);
    } catch {
      return;
    }
  }

  const carCards = cars.map((car) =>
    openInSettings ? (
      <CarCardLink key={car.id} plate={car.plate} photoUrl={photoUrls[car.id]} carId={car.id} />
    ) : (
      <CarCard
        key={car.id}
        plate={car.plate}
        photoUrl={photoUrls[car.id]}
        selected={selectedId === car.id}
        layout={layout}
        aria-pressed={selectedId === car.id}
        onClick={() => onSelect?.(car.id)}
      />
    ),
  );

  return (
    <div className="flex flex-col gap-4">
      {layout === "header" ? (
        <ScrollArea orientation="horizontal" className="w-full">
          <div className="flex w-max gap-2 pb-1">{carCards}</div>
        </ScrollArea>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">{carCards}</div>
      )}
      {canManage ? (
        <form
          aria-label={carsMessages.addCar}
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            void submitCreate();
          }}
        >
          <div className="grid gap-1.5">
            <FieldLabel htmlFor="car-draft-plate">{carsMessages.plate}</FieldLabel>
            <Input
              id="car-draft-plate"
              value={draftPlate}
              onChange={(event) => setDraftPlate(event.target.value)}
            />
          </div>
          <div className="grid gap-1.5">
            <FieldLabel htmlFor="car-draft-photo">{carsMessages.photo}</FieldLabel>
            <FileAttachment
              id="car-draft-photo"
              key={draftFileKey}
              file={draftPhoto}
              accept="image/*"
              emptyTitle={carsMessages.photo}
              onFileChange={setDraftPhoto}
            />
          </div>
          <Button type="submit">{carsMessages.addCar}</Button>
        </form>
      ) : null}
    </div>
  );
}
