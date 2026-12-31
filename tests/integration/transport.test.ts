import { beforeEach, describe, expect, it, vi } from "vitest";
import { asMock, createPrismaMock, sessionUser } from "../helpers/prismaMock";

vi.mock("@/models/db/prisma", () => ({ prisma: createPrismaMock() }));
vi.mock("@/middleware/auth/auth", () => ({ auth: vi.fn() }));

const { prisma } = await import("@/models/db/prisma");
const { auth } = await import("@/middleware/auth/auth");
const {
  createReservation,
  markPickupDrop,
  pingDriverLocation,
  setDutyStatus,
  setDriverAvailability,
} = await import("@/services/actions/transport");

const db = asMock(prisma);

function form(fields: Record<string, string>) {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.append(key, value);
  return data;
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("createReservation", () => {
  const RESERVE = {
    routeId: "route-1",
    pickupAddress: "12 Jalan Kuchai Lama, 58200 KL",
    pickupTime: "15:30",
  };

  beforeEach(() => {
    vi.mocked(auth).mockResolvedValue({ user: sessionUser("STUDENT") } as never);
    db.studentProfile.findUnique.mockResolvedValue({ id: "student-1" });
    db.$transaction.mockImplementation((cb: (tx: unknown) => unknown) => cb(db));
  });

  it("books a seat when the van has room", async () => {
    db.transportRoute.findUnique.mockResolvedValue({
      id: "route-1",
      name: "Route A",
      driver: { id: "driver-1" },
      pickupWindowStart: null,
      pickupWindowEnd: null,
    });
    db.driverVehicleAssignment.findFirst.mockResolvedValue({
      vehicle: { plate: "ABC1", model: "Van", seats: 12 },
    });
    db.transportReservation.findFirst.mockResolvedValue(null);
    db.transportReservation.count.mockResolvedValue(4);
    db.transportReservation.create.mockResolvedValue({});

    const result = await createReservation(null, form(RESERVE));

    expect(result.ok).toBe(true);
    expect(db.transportReservation.create.mock.calls[0][0].data.pickupTime).toBe(930);
  });

  it("refuses when the route is at the driver's seat capacity", async () => {
    db.transportRoute.findUnique.mockResolvedValue({
      id: "route-1",
      name: "Route A",
      driver: { id: "driver-1" },
      pickupWindowStart: null,
      pickupWindowEnd: null,
    });
    db.driverVehicleAssignment.findFirst.mockResolvedValue({
      vehicle: { plate: "ABC1", model: "Van", seats: 12 },
    });
    db.transportReservation.findFirst.mockResolvedValue(null);
    db.transportReservation.count.mockResolvedValue(12);

    const result = await createReservation(null, form(RESERVE));

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain("filled up");
    expect(db.transportReservation.create).not.toHaveBeenCalled();
    expect(db.transportReservation.update).not.toHaveBeenCalled();
  });

  it("refuses a second route while one is already booked", async () => {
    db.transportRoute.findUnique.mockResolvedValue({
      id: "route-1",
      name: "Route A",
      driver: { id: "driver-1" },
      _count: { reservations: 1 },
    });
    db.transportReservation.findFirst.mockResolvedValue({
      id: "existing",
      route: { name: "Route B" },
    });

    const result = await createReservation(null, form(RESERVE));

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain("Route B");
  });

  it("rejects a too-short pickup address", async () => {
    const result = await createReservation(
      null,
      form({ ...RESERVE, pickupAddress: "12" }),
    );

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.fieldErrors?.pickupAddress).toBeTruthy();
  });
});

describe("markPickupDrop", () => {
  beforeEach(() => {
    vi.mocked(auth).mockResolvedValue({ user: sessionUser("DRIVER") } as never);
    db.transportReservation.findUnique.mockResolvedValue({
      id: "res-1",
      routeId: "route-1",
    });
    db.transportRoute.findFirst.mockResolvedValue({ id: "route-1" });
  });

  it("records a pickup", async () => {
    db.pickupDropLog.findMany.mockResolvedValue([]);
    db.pickupDropLog.create.mockResolvedValue({});

    const result = await markPickupDrop(
      null,
      form({ reservationId: "res-1", type: "PICKUP" }),
    );

    expect(result.ok).toBe(true);
    expect(db.pickupDropLog.create.mock.calls[0][0].data.type).toBe("PICKUP");
  });

  it("refuses a duplicate pickup on the same day", async () => {
    db.pickupDropLog.findMany.mockResolvedValue([{ id: "already", type: "PICKUP" }]);

    const result = await markPickupDrop(
      null,
      form({ reservationId: "res-1", type: "PICKUP" }),
    );

    expect(result.ok).toBe(false);
    expect(db.pickupDropLog.create).not.toHaveBeenCalled();
  });

  it("refuses a pickup after a no-show was already logged", async () => {
    db.pickupDropLog.findMany.mockResolvedValue([{ id: "already", type: "NO_SHOW" }]);

    const result = await markPickupDrop(
      null,
      form({ reservationId: "res-1", type: "PICKUP" }),
    );

    expect(result.ok).toBe(false);
    expect(db.pickupDropLog.create).not.toHaveBeenCalled();
  });

  it("refuses a no-show after the student was already picked up", async () => {
    db.pickupDropLog.findMany.mockResolvedValue([{ id: "already", type: "PICKUP" }]);

    const result = await markPickupDrop(
      null,
      form({ reservationId: "res-1", type: "NO_SHOW" }),
    );

    expect(result.ok).toBe(false);
    expect(db.pickupDropLog.create).not.toHaveBeenCalled();
  });

  it("rejects an unknown log type", async () => {
    const result = await markPickupDrop(
      null,
      form({ reservationId: "res-1", type: "TELEPORT" }),
    );

    expect(result.ok).toBe(false);
    expect(db.pickupDropLog.create).not.toHaveBeenCalled();
  });

  it("refuses a route the driver does not own", async () => {
    db.transportRoute.findFirst.mockResolvedValue(null);

    const result = await markPickupDrop(
      null,
      form({ reservationId: "res-1", type: "PICKUP" }),
    );

    expect(result.ok).toBe(false);
    expect(db.pickupDropLog.create).not.toHaveBeenCalled();
  });
});

describe("driver location — 6.2.6", () => {
  beforeEach(() => {
    vi.mocked(auth).mockResolvedValue({ user: sessionUser("DRIVER") } as never);
  });

  it("refuses to store a ping while off duty", async () => {
    db.driverProfile.findUnique.mockResolvedValue({ id: "d1", onDuty: false });

    const result = await pingDriverLocation(3.08, 101.68);

    expect(result.ok).toBe(false);
    expect(db.driverLocationPing.create).not.toHaveBeenCalled();
  });

  it("stores a ping on duty and purges anything older than 24h", async () => {
    db.driverProfile.findUnique.mockResolvedValue({ id: "d1", onDuty: true });
    db.driverLocationPing.create.mockResolvedValue({});
    db.driverLocationPing.deleteMany.mockResolvedValue({ count: 2 });

    const result = await pingDriverLocation(3.08, 101.68);

    expect(result.ok).toBe(true);
    const purge = db.driverLocationPing.deleteMany.mock.calls[0][0].where;
    const cutoff = purge.timestamp.lt as Date;
    const hoursAgo = (Date.now() - cutoff.getTime()) / 3_600_000;
    expect(Math.round(hoursAgo)).toBe(24);
  });

  it("rejects coordinates outside the valid range", async () => {
    db.driverProfile.findUnique.mockResolvedValue({ id: "d1", onDuty: true });

    const result = await pingDriverLocation(999, 101.68);

    expect(result.ok).toBe(false);
    expect(db.driverLocationPing.create).not.toHaveBeenCalled();
  });

  it("clears the shared location when going off duty", async () => {
    db.driverProfile.findUnique.mockResolvedValue({ id: "d1", onDuty: true });
    db.driverProfile.update.mockResolvedValue({});
    db.driverLocationPing.deleteMany.mockResolvedValue({ count: 5 });

    const result = await setDutyStatus(false);

    expect(result.ok).toBe(true);
    expect(db.driverLocationPing.deleteMany).toHaveBeenCalledOnce();
    expect(
      db.driverLocationPing.deleteMany.mock.calls[0][0].where.driverId,
    ).toBe("d1");
  });

  it("keeps history intact when going on duty", async () => {
    db.driverProfile.findUnique.mockResolvedValue({ id: "d1", onDuty: false });
    db.driverProfile.update.mockResolvedValue({});

    const result = await setDutyStatus(true);

    expect(result.ok).toBe(true);
    expect(db.driverLocationPing.deleteMany).not.toHaveBeenCalled();
    if (result.ok) expect(result.message).toContain("tab");
  });
});

describe("setDriverAvailability", () => {
  beforeEach(() => {
    vi.mocked(auth).mockResolvedValue({ user: sessionUser("DRIVER") } as never);
    db.driverProfile.findUnique.mockResolvedValue({ id: "d1" });
  });

  it("refuses a slot overlapping one already set for that day", async () => {
    db.driverAvailability.findFirst.mockResolvedValue({ id: "slot-1" });

    const result = await setDriverAvailability(
      null,
      form({ dayOfWeek: "1", startTime: "14:00", endTime: "20:00" }),
    );

    expect(result.ok).toBe(false);
    expect(db.driverAvailability.create).not.toHaveBeenCalled();
  });

  it("adds a non-overlapping slot", async () => {
    db.driverAvailability.findFirst.mockResolvedValue(null);
    db.driverAvailability.create.mockResolvedValue({});

    const result = await setDriverAvailability(
      null,
      form({ dayOfWeek: "1", startTime: "14:00", endTime: "20:00" }),
    );

    expect(result.ok).toBe(true);
    const data = db.driverAvailability.create.mock.calls[0][0].data;
    expect(data.startTime).toBe(840);
    expect(data.endTime).toBe(1200);
  });
});
