export const paths = {
  home: "/",
  schedule: "/schedule",
  carSchedule: "/schedule/$carId",
  reports: "/reports",
  carReports: "/reports/$carId",
  shiftReportCreate: "/reports/$carId/new",
  shiftReportView: "/reports/$carId/$reportId",
  settings: "/settings",
  carSettings: "/settings/$carId",
  account: "/account",
  signIn: "/sign-in",
  signUp: "/sign-up",
} as const;
