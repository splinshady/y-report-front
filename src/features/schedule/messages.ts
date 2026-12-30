const monthNames = [
  "январь",
  "февраль",
  "март",
  "апрель",
  "май",
  "июнь",
  "июль",
  "август",
  "сентябрь",
  "октябрь",
  "ноябрь",
  "декабрь",
] as const;

const monthNamesGenitive = [
  "января",
  "февраля",
  "марта",
  "апреля",
  "мая",
  "июня",
  "июля",
  "августа",
  "сентября",
  "октября",
  "ноября",
  "декабря",
] as const;

type ScheduleShift = "day" | "night";

export const scheduleMessages = {
  title: "Расписание",
  titleForCar: (plate: string) => `Расписание для ${plate}`,
  back: "Назад",
  open: "К расписанию",
  needsPark: "Чтобы открыть этот раздел, нужен таксопарк. Создайте его в настройках.",
  toSettings: "К настройкам",
  day: "День",
  night: "Ночь",
  period: "Период",
  people: "Люди",
  allPeople: "Все",
  pendingTab: "Неутверждённые",
  approvedTab: "Утверждённые",
  createRequest: "Создать запрос на расписание",
  createRequestShort: "Создать запрос",
  confirm: "Подтвердить",
  reject: "Отклонить",
  remove: "Удалить",
  edit: "Изменить",
  save: "Сохранить",
  cancel: "Отмена",
  deleteConfirm: "Удалить эту заявку?",
  saveConfirm: "Сохранить изменения заявки?",
  reportBlocksChange: "На эту заявку уже есть отчёт, изменить или удалить её нельзя.",
  rejectedBy: "Отклонил",
  requests: "Запросы",
  createdBy: "Создал",
  approvedBy: "Утвердил",
  previousMonth: "Предыдущий месяц",
  nextMonth: "Следующий месяц",
  weekdays: ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"],
  monthLabel: (year: number, monthIndex: number) => `${monthNames[monthIndex]} ${year}`,
  dayLabel: (date: Date) =>
    `${date.getDate()} ${monthNamesGenitive[date.getMonth()]} ${date.getFullYear()}`,
  dayAndMonth: (date: Date) => `${date.getDate()} ${monthNamesGenitive[date.getMonth()]}`,
  requestLine(date: Date, shift: ScheduleShift) {
    const shiftLabel = shift === "day" ? scheduleMessages.day : scheduleMessages.night;
    return `${scheduleMessages.dayLabel(date)}, ${shiftLabel}`;
  },
  periodLine(start: Date, end: Date, shift: ScheduleShift) {
    const shiftLabel = shift === "day" ? scheduleMessages.day : scheduleMessages.night;
    const sameYear = start.getFullYear() === end.getFullYear();
    const startLabel = sameYear ? scheduleMessages.dayAndMonth(start) : scheduleMessages.dayLabel(start);
    const endLabel = sameYear ? scheduleMessages.dayAndMonth(end) : scheduleMessages.dayLabel(end);
    return `${startLabel} - ${endLabel}, ${shiftLabel}`;
  },
  peopleLine(createdByName: string, approvedByName: string | null, rejectedByName: string | null = null) {
    const parts = [`${scheduleMessages.createdBy}: ${createdByName}`];
    if (approvedByName) {
      parts.push(`${scheduleMessages.approvedBy}: ${approvedByName}`);
    }
    if (rejectedByName) {
      parts.push(`${scheduleMessages.rejectedBy}: ${rejectedByName}`);
    }

    return parts.join(". ");
  },
} as const;
