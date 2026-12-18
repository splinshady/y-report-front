export const accountMessages = {
  title: "Аккаунт",
  avatar: (name: string) => `Аватар, ${name}`,
  avatarFallback: "Аватар",
  userId: "ID",
  joinRequest: (taxiParkName: string) => `Запрос в таксопарк «${taxiParkName}»`,
  confirmJoin: "Подтвердить",
} as const;
