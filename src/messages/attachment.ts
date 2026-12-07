export const attachmentMessages = {
  choose: "Выбрать файл",
  ready: "Готов к загрузке",
  uploading: "Загрузка",
  uploadingProgress: (percent: number) => `Загрузка · ${percent}%`,
  processing: "Обработка документа",
  failed: "Не удалось загрузить. Повторите.",
  uploaded: (size: string) => `Загружено · ${size}`,
  remove: (name: string) => `Удалить ${name}`,
  retry: (name: string) => `Повторить ${name}`,
} as const;
