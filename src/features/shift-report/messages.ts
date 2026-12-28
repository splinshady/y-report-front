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

const monthNamesShort = [
  "янв",
  "фев",
  "мар",
  "апр",
  "май",
  "июн",
  "июл",
  "авг",
  "сен",
  "окт",
  "ноя",
  "дек",
] as const;

function dateLabel(date: Date): string {
  return `${date.getDate()} ${monthNamesGenitive[date.getMonth()]} ${date.getFullYear()}`;
}

function dateDay(date: Date): string {
  return String(date.getDate());
}

function dateMonthShort(date: Date): string {
  return monthNamesShort[date.getMonth()];
}

export const shiftReportMessages = {
  day: "День",
  night: "Ночь",
  mileageStart: "Пробег на начало",
  mileageEnd: "Пробег на конец",
  cashless: "Б/н",
  cash: "Нал",
  discount: "Скидка",
  tip: "Чай",
  wash: "Мойка",
  lineTime: "Время на линии",
  cashStart: "Нал начало",
  cashEnd: "Нал конец",
  fuel: "АЗС",
  cashTips: "Чаевые наличные",
  cashTipsNote: "Видно только вашему аккаунту",
  shiftTotal: "Итого за смену",
  onLine: "На линии",
  yandex: "Яндекс",
  cashSection: "Наличные",
  mileageForShift: "Пробег за смену",
  heatmap: "Итоги смен по дням",
  weekday: ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"],
  reportList: "Список отчётов",
  earningsChart: "Заработок",
  mileageChart: "Пробег",
  chartPeriod: "Период",
  periodWeek: "Неделя",
  periodMonth: "Месяц",
  periodYear: "Год",
  periodAll: "Всё время",
  chartAxis: (value: number) =>
    new Intl.NumberFormat("ru-RU", { maximumFractionDigits: Number.isInteger(value) ? 0 : 1 }).format(value),
  currency: "BYN",
  moneyAmount: (value: number) => new Intl.NumberFormat("ru-RU").format(value),
  moneySlot: new Intl.NumberFormat("ru-RU").format(15000),
  reset: "Сбросить",
  create: "Создать отчёт",
  createForCar: (plate: string) => `Создать отчёт для ${plate}`,
  edit: "Изменить",
  save: "Сохранить",
  cancel: "Отмена",
  remove: "Удалить",
  removeConfirm: "Удалить этот отчёт?",
  removeConfirmAction: "Удалить отчёт",
  editForCar: (plate: string) => `Изменить отчёт для ${plate}`,
  addPhoto: "Загрузить фото",
  removePhoto: (name: string) => `Удалить ${name}`,
  back: "Назад",
  titleForCar: (plate: string) => `Отчёты для ${plate}`,
  open: "Перейти",
  openAria: (date: Date, shift: "day" | "night") =>
    `Перейти: ${dateLabel(date)}, ${shift === "day" ? "День" : "Ночь"}`,
  dayTotalAria: (date: Date, value: number) =>
    `Итого за ${dateLabel(date)}: ${new Intl.NumberFormat("ru-RU").format(value)} BYN`,
  fieldError: {
    required: "Заполните поле",
    number: "Введите число",
    date: "Введите дату",
    image: "Нужно изображение",
  },
  photoMissing: "Добавьте фото",
  formError: {
    shift: "На эту смену нет утверждённой заявки",
    duplicate: "Отчёт на эту смену уже есть",
    save: "Не удалось сохранить отчёт",
  },
  dateLabel,
  dateDay,
  dateMonthShort,
  summary: (date: Date, shift: "day" | "night") =>
    `${dateLabel(date)}, ${shift === "day" ? "День" : "Ночь"}`,
} as const;
