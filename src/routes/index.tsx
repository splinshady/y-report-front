import {
  createRootRoute,
  createRoute,
  createRouter,
  Link,
  Outlet,
  redirect,
  useNavigate,
  useRouter,
  useRouterState,
} from "@tanstack/react-router";
import { useState } from "react";
import { AppNav } from "../components/app-nav";
import { AppShell } from "../components/app-shell";
import { ThemeSwitch } from "../components/theme-switch";
import { PageLayout, pageGutterClassName } from "../components/page-layout";
import { AccountAvatar } from "../components/ui/avatar";
import { Button } from "../components/ui/button";
import { FieldLabel } from "../components/ui/field-label";
import { Input } from "../components/ui/input";
import { SurfaceCard } from "../components/ui/surface-card";
import { DisplayTitle, PageTitle, textLinkClassName } from "../components/ui/type";
import { carsApi } from "../features/cars/api";
import { CarSettingsPage } from "../features/cars/car-settings-page";
import { CarsScreen } from "../features/cars/cars-screen";
import { carsMessages } from "../features/cars/messages";
import { scheduleApi } from "../features/schedule/api";
import { scheduleMessages } from "../features/schedule/messages";
import { SchedulePage } from "../features/schedule/schedule-page";
import { teamApi } from "../features/team/api";
import { JoinRequestPanel } from "../features/team/join-request";
import { DriversPage } from "../features/team/drivers-page";
import { shiftReportApi } from "../features/shift-report/api";
import { ShiftReportEditPage } from "../features/shift-report/shift-report-edit-page";
import { ShiftReportList } from "../features/shift-report/shift-report-list";
import { ShiftReportPage } from "../features/shift-report/shift-report-page";
import { ShiftReportView } from "../features/shift-report/shift-report-view";
import { authClient, signInWithYandex } from "../lib/auth-client";
import { createTaxiPark, loadTaxiParkMembership } from "../lib/taxi-park";
import { accountMessages } from "../messages/account";
import { reportsMessages } from "../messages/reports";
import { settingsMessages } from "../messages/settings";
import { signInMessages } from "../messages/sign-in";
import { signUpMessages } from "../messages/sign-up";
import { paths } from "./paths";

async function hasSession() {
  const { data } = await authClient.getSession();
  return data != null;
}

function NeedsParkNotice({
  title,
  description,
  toSettings,
}: {
  title: string;
  description: string;
  toSettings: string;
}) {
  return (
    <>
      <PageTitle>{title}</PageTitle>
      <p className="mt-6 font-sans text-body tracking-body text-foreground">{description}</p>
      <Link
        to={paths.settings}
        className={`mt-4 inline-flex min-h-touch items-center ${textLinkClassName}`}
      >
        {toSettings}
      </Link>
    </>
  );
}

function ScheduleRoute() {
  const router = useRouter();
  const { membership } = scheduleRoute.useRouteContext();

  if (membership == null) {
    return (
      <NeedsParkNotice
        title={scheduleMessages.title}
        description={scheduleMessages.needsPark}
        toSettings={scheduleMessages.toSettings}
      />
    );
  }

  return (
    <>
      <PageTitle>{scheduleMessages.title}</PageTitle>
      <div className="mt-6">
        <CarsScreen
          api={carsApi}
          canManage={false}
          selectedId={null}
          onSelect={(carId) => {
            if (!carId) {
              return;
            }

            void router.navigate({ to: paths.carSchedule, params: { carId } });
          }}
        />
      </div>
    </>
  );
}

function CarScheduleRoute() {
  const { carId } = carScheduleRoute.useParams();
  const { membership } = carScheduleRoute.useRouteContext();
  const { data } = authClient.useSession();
  const owner = membership?.role === "owner";

  return (
    <SchedulePage
      today={new Date()}
      api={scheduleApi}
      carsApi={carsApi}
      canApprove={owner}
      currentUserId={data?.user.id ?? ""}
      carId={carId}
    />
  );
}

function SignInPage() {
  return (
    <main
      className={`flex min-h-dvh w-full items-center justify-center ${pageGutterClassName}`}
    >
      <SurfaceCard className="w-full max-w-md text-center">
        <DisplayTitle>{signInMessages.title}</DisplayTitle>
        <Button className="mt-8 w-full" onClick={() => void signInWithYandex()}>
          {signInMessages.submit}
        </Button>
        <Link to={paths.signUp} className={`mt-4 inline-block ${textLinkClassName}`}>
          {signInMessages.createId}
        </Link>
      </SurfaceCard>
    </main>
  );
}

function SignUpPage() {
  return (
    <section className="mx-auto flex w-full max-w-md flex-col">
      <PageTitle>{signUpMessages.title}</PageTitle>
      <Button className="mt-8 w-full" onClick={() => void signInWithYandex()}>
        {signUpMessages.submit}
      </Button>
    </section>
  );
}

function AccountPage() {
  const { data } = authClient.useSession();
  const name = data?.user.name;
  const email = data?.user.email;
  const image = data?.user.image;
  const userId = data?.user.id;

  return (
    <SurfaceCard>
      <PageTitle>{accountMessages.title}</PageTitle>
      <div className="mt-6">
        <ThemeSwitch />
      </div>
      <JoinRequestPanel api={teamApi} />
      <div className="mt-6 flex items-center gap-4">
        <AccountAvatar name={name} image={image} />
        <div>
          {name ? <p>{name}</p> : null}
          {email ? <p className="text-muted-foreground">{email}</p> : null}
          {userId ? (
            <p className="mt-4 font-sans text-body tracking-body">
              <span className="text-muted-foreground">{accountMessages.userId}</span>
              <span className="mt-1 block text-foreground">{userId}</span>
            </p>
          ) : null}
        </div>
      </div>
    </SurfaceCard>
  );
}

function ReportsPage() {
  const router = useRouter();
  const { membership } = reportsRoute.useRouteContext();

  if (membership == null) {
    return (
      <NeedsParkNotice
        title={reportsMessages.title}
        description={reportsMessages.needsPark}
        toSettings={reportsMessages.toSettings}
      />
    );
  }

  return (
    <>
      <PageTitle>{reportsMessages.title}</PageTitle>
      <div className="mt-6">
        <CarsScreen
          api={carsApi}
          canManage={false}
          selectedId={null}
          onSelect={(carId) => {
            if (!carId) {
              return;
            }

            void router.navigate({ to: paths.carReports, params: { carId } });
          }}
        />
      </div>
    </>
  );
}

function CarReportsRoute() {
  const { carId } = carReportsRoute.useParams();

  return <ShiftReportList carId={carId} api={shiftReportApi} carsApi={carsApi} />;
}

function ShiftReportCreateRoute() {
  const { carId } = shiftReportCreateRoute.useParams();
  const router = useRouter();

  return (
    <ShiftReportPage
      key={carId}
      carId={carId}
      today={new Date()}
      api={shiftReportApi}
      carsApi={carsApi}
      onCreated={(reportId) => {
        void router.navigate({ to: paths.shiftReportView, params: { carId, reportId } });
      }}
    />
  );
}

function ShiftReportViewRoute() {
  const { carId, reportId } = shiftReportViewRoute.useParams();

  return <ShiftReportView carId={carId} reportId={reportId} api={shiftReportApi} carsApi={carsApi} />;
}

function ShiftReportEditRoute() {
  const { carId, reportId } = shiftReportEditRoute.useParams();
  const router = useRouter();

  return (
    <ShiftReportEditPage
      key={`${carId}-${reportId}`}
      carId={carId}
      reportId={reportId}
      api={shiftReportApi}
      carsApi={carsApi}
      onSaved={(savedId) => {
        void router.navigate({ to: paths.shiftReportView, params: { carId, reportId: savedId } });
      }}
    />
  );
}

function CarSettingsRoute() {
  const { carId } = carSettingsRoute.useParams();
  const navigate = useNavigate();

  return (
    <>
      <Link to={paths.settings} className={`inline-flex min-h-touch items-center ${textLinkClassName}`}>
        {carsMessages.backToSettings}
      </Link>
      <div className="mt-4">
        <CarSettingsPage
          carId={carId}
          api={carsApi}
          onDeleted={() => {
            void navigate({ to: paths.settings });
          }}
        />
      </div>
    </>
  );
}

function SettingsPage() {
  const { membership } = settingsRoute.useRouteContext();
  const router = useRouter();
  const [parkName, setParkName] = useState("");

  async function submitPark() {
    const trimmed = parkName.trim();
    if (trimmed.length === 0) {
      return;
    }

    try {
      await createTaxiPark(trimmed);
      await router.invalidate();
    } catch {
      return;
    }
  }

  return (
    <>
      <PageTitle>{settingsMessages.title}</PageTitle>
      {membership == null ? (
        <form
          className="mt-6 flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            void submitPark();
          }}
        >
          <div className="grid gap-1.5">
            <FieldLabel htmlFor="park-name">{settingsMessages.parkName}</FieldLabel>
            <Input
              id="park-name"
              value={parkName}
              onChange={(event) => setParkName(event.target.value)}
            />
          </div>
          <Button type="submit">{settingsMessages.createPark}</Button>
        </form>
      ) : null}
      {membership?.role === "owner" ? (
        <div className="mt-6 flex flex-col gap-4">
          <p className="font-sans text-body tracking-body text-foreground">{membership.name}</p>
          <Button asChild>
            <Link to={paths.drivers}>{settingsMessages.drivers}</Link>
          </Button>
          <CarsScreen api={carsApi} canManage openInSettings />
        </div>
      ) : null}
    </>
  );
}

function DriversRoute() {
  const { data } = authClient.useSession();
  return <DriversPage api={teamApi} actorUserId={data?.user.id} />;
}

const rootRoute = createRootRoute({
  component: () => (
    <AppShell>
      <Outlet />
    </AppShell>
  ),
});

const navLayoutRoute = createRoute({
  getParentRoute: () => rootRoute,
  id: "nav-layout",
  beforeLoad: async () => {
    if (!(await hasSession())) {
      throw redirect({ to: paths.signIn });
    }

    try {
      return { membership: await loadTaxiParkMembership() };
    } catch {
      return { membership: null };
    }
  },
  component: function NavLayout() {
    const reportList = useRouterState({
      select: (state) => {
        const [section, carId, extra] = state.location.pathname.split("/").filter(Boolean);
        return section === "reports" && carId != null && extra == null;
      },
    });
    return (
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden pt-[env(safe-area-inset-top)] sm:pt-0 sm:pb-[env(safe-area-inset-bottom)]">
        <div className="order-last shrink-0 sm:order-first">
          <AppNav />
        </div>
        <PageLayout scroll={!reportList}>
          <Outlet />
        </PageLayout>
      </div>
    );
  },
});

const indexRoute = createRoute({
  getParentRoute: () => navLayoutRoute,
  path: paths.home,
  beforeLoad: ({ context }) => {
    throw redirect({
      to: context.membership == null ? paths.settings : paths.schedule,
    });
  },
});

const scheduleRoute = createRoute({
  getParentRoute: () => navLayoutRoute,
  path: paths.schedule,
  component: ScheduleRoute,
});

const carScheduleRoute = createRoute({
  getParentRoute: () => navLayoutRoute,
  path: paths.carSchedule,
  beforeLoad: ({ context }) => {
    requireMembership(context);
  },
  component: CarScheduleRoute,
});

const reportsRoute = createRoute({
  getParentRoute: () => navLayoutRoute,
  path: paths.reports,
  component: ReportsPage,
});

function requireMembership(context: { membership: unknown }) {
  if (context.membership == null) {
    throw redirect({ to: paths.settings });
  }
}

const carReportsRoute = createRoute({
  getParentRoute: () => navLayoutRoute,
  path: paths.carReports,
  beforeLoad: ({ context }) => {
    requireMembership(context);
  },
  component: CarReportsRoute,
});

const shiftReportCreateRoute = createRoute({
  getParentRoute: () => navLayoutRoute,
  path: paths.shiftReportCreate,
  beforeLoad: ({ context }) => {
    requireMembership(context);
  },
  component: ShiftReportCreateRoute,
});

const shiftReportViewRoute = createRoute({
  getParentRoute: () => navLayoutRoute,
  path: paths.shiftReportView,
  beforeLoad: ({ context }) => {
    requireMembership(context);
  },
  component: ShiftReportViewRoute,
});

const shiftReportEditRoute = createRoute({
  getParentRoute: () => navLayoutRoute,
  path: paths.shiftReportEdit,
  beforeLoad: ({ context }) => {
    requireMembership(context);
  },
  component: ShiftReportEditRoute,
});

const settingsRoute = createRoute({
  getParentRoute: () => navLayoutRoute,
  path: paths.settings,
  component: SettingsPage,
});

const driversRoute = createRoute({
  getParentRoute: () => navLayoutRoute,
  path: paths.drivers,
  beforeLoad: ({ context }) => {
    if (context.membership?.role !== "owner") {
      throw redirect({ to: paths.settings });
    }
  },
  component: DriversRoute,
});

const carSettingsRoute = createRoute({
  getParentRoute: () => navLayoutRoute,
  path: paths.carSettings,
  beforeLoad: ({ context }) => {
    if (context.membership == null) {
      throw redirect({ to: paths.settings });
    }
    if (context.membership.role !== "owner") {
      throw redirect({ to: paths.settings });
    }
  },
  component: CarSettingsRoute,
});

const accountRoute = createRoute({
  getParentRoute: () => navLayoutRoute,
  path: paths.account,
  component: AccountPage,
});

const signInRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: paths.signIn,
  beforeLoad: async () => {
    if (await hasSession()) {
      throw redirect({ to: paths.account });
    }
  },
  component: SignInPage,
});

const signUpRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: paths.signUp,
  beforeLoad: async () => {
    if (await hasSession()) {
      throw redirect({ to: paths.account });
    }
  },
  component: () => (
    <PageLayout>
      <SignUpPage />
    </PageLayout>
  ),
});

export const routeTree = rootRoute.addChildren([
  navLayoutRoute.addChildren([
    indexRoute,
    scheduleRoute,
    carScheduleRoute,
    reportsRoute,
    carReportsRoute,
    shiftReportCreateRoute,
    shiftReportViewRoute,
    shiftReportEditRoute,
    settingsRoute,
    driversRoute,
    carSettingsRoute,
    accountRoute,
  ]),
  signInRoute,
  signUpRoute,
]);

export const router = createRouter({
  routeTree,
});

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router;
  }
}
