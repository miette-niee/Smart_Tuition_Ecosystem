import { describe, expect, it, vi, beforeEach } from "vitest";
import { asMock, createPrismaMock, sessionUser } from "../helpers/prismaMock";

vi.mock("@/models/db/prisma", () => ({ prisma: createPrismaMock() }));
vi.mock("@/middleware/auth/auth", () => ({ auth: vi.fn() }));

const { prisma } = await import("@/models/db/prisma");
const { auth } = await import("@/middleware/auth/auth");
const { setLeaveEntitlement, setLeaveEntitlements } = await import(
  "@/services/actions/mc"
);
const { getLeaveLedger, WORKING_DAYS_PER_MONTH } = await import(
  "@/services/queries/payroll"
);
const { getDriverLeaveGaps } = await import("@/services/queries/cover");

const db = asMock(prisma);

function form(fields: Record<string, string>) {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.append(key, value);
  return data;
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("setLeaveEntitlement", () => {
  it("refuses anyone who is not an admin", async () => {
    vi.mocked(auth).mockResolvedValue({ user: sessionUser("TUTOR") } as never);

    const result = await setLeaveEntitlement(
      null,
      form({ userId: "u1", leaveTypeId: "t1", entitled: "20" }),
    );

    expect(result.ok).toBe(false);
    expect(db.leaveBalance.upsert).not.toHaveBeenCalled();
  });

  it("will not set an allowance below the days already approved", async () => {
    vi.mocked(auth).mockResolvedValue({ user: sessionUser("ADMIN") } as never);
    db.leaveBalance.findUnique.mockResolvedValue({ used: 8 });

    const result = await setLeaveEntitlement(
      null,
      form({ userId: "u1", leaveTypeId: "t1", entitled: "5" }),
    );

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain("8");
    expect(db.leaveBalance.upsert).not.toHaveBeenCalled();
  });

  it("saves a raise in allowance", async () => {
    vi.mocked(auth).mockResolvedValue({ user: sessionUser("ADMIN") } as never);
    db.leaveBalance.findUnique.mockResolvedValue({ used: 8 });
    db.leaveBalance.upsert.mockResolvedValue({});

    const result = await setLeaveEntitlement(
      null,
      form({ userId: "u1", leaveTypeId: "t1", entitled: "18" }),
    );

    expect(result.ok).toBe(true);
    expect(db.leaveBalance.upsert.mock.calls[0][0].update).toEqual({
      entitled: 18,
    });
  });

  it("rejects a nonsense number of days", async () => {
    vi.mocked(auth).mockResolvedValue({ user: sessionUser("ADMIN") } as never);

    for (const entitled of ["-1", "400", "abc"]) {
      const result = await setLeaveEntitlement(
        null,
        form({ userId: "u1", leaveTypeId: "t1", entitled }),
      );
      expect(result.ok, `entitled=${entitled}`).toBe(false);
    }
    expect(db.leaveBalance.upsert).not.toHaveBeenCalled();
  });
});

describe("setLeaveEntitlements", () => {
  function multiForm(
    userId: string,
    leaveTypeIds: string[],
    entitled: Record<string, string>,
  ) {
    const data = new FormData();
    data.append("userId", userId);
    for (const id of leaveTypeIds) {
      data.append("leaveTypeId", id);
      data.append(`entitled_${id}`, entitled[id]);
    }
    return data;
  }

  it("refuses anyone who is not an admin", async () => {
    vi.mocked(auth).mockResolvedValue({ user: sessionUser("TUTOR") } as never);

    const result = await setLeaveEntitlements(
      null,
      multiForm("u1", ["t1"], { t1: "20" }),
    );

    expect(result.ok).toBe(false);
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  it("saves every leave type for a person in one transaction", async () => {
    vi.mocked(auth).mockResolvedValue({ user: sessionUser("ADMIN") } as never);
    db.leaveBalance.findMany.mockResolvedValue([
      { leaveTypeId: "t1", used: 2 },
      { leaveTypeId: "t2", used: 0 },
    ]);

    const result = await setLeaveEntitlements(
      null,
      multiForm("u1", ["t1", "t2"], { t1: "14", t2: "10" }),
    );

    expect(result.ok).toBe(true);
    expect(db.$transaction).toHaveBeenCalledOnce();
    expect(db.leaveBalance.upsert).toHaveBeenCalledTimes(2);
  });

  it("will not set any allowance below the days already approved", async () => {
    vi.mocked(auth).mockResolvedValue({ user: sessionUser("ADMIN") } as never);
    db.leaveBalance.findMany.mockResolvedValue([{ leaveTypeId: "t1", used: 8 }]);

    const result = await setLeaveEntitlements(
      null,
      multiForm("u1", ["t1"], { t1: "5" }),
    );

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain("8");
    expect(db.$transaction).not.toHaveBeenCalled();
  });
});

describe("getLeaveLedger", () => {
  it("prices unpaid leave against a day of basic pay", async () => {
    db.user.findMany.mockResolvedValue([
      {
        id: "u1",
        name: "Mei Ling Tan",
        role: "TUTOR",
        employmentProfile: { monthlySalary: 5200 },
      },
    ]);
    db.leaveType.findMany.mockResolvedValue([
      { id: "annual", label: "Annual leave", isPaid: true, sortOrder: 1 },
      { id: "unpaid", label: "Unpaid leave", isPaid: false, sortOrder: 6 },
    ]);
    db.leaveBalance.findMany.mockResolvedValue([
      { userId: "u1", leaveTypeId: "annual", entitled: 14, used: 4 },
    ]);
    db.leaveRequestDetail.groupBy.mockResolvedValue([
      { approvalRequestId: "req-1", _sum: { daysDeducted: 2 } },
    ]);
    db.approvalRequest.findMany.mockResolvedValue([
      { id: "req-1", requesterId: "u1" },
    ]);

    const [row] = await getLeaveLedger();

    expect(row.deduction).toBe(400);
    expect(WORKING_DAYS_PER_MONTH).toBe(26);
    expect(row.totalRemaining).toBe(10);
  });

  it("deducts nothing when no unpaid leave was taken", async () => {
    db.user.findMany.mockResolvedValue([
      {
        id: "u2",
        name: "Kamal Yusof",
        role: "DRIVER",
        employmentProfile: { monthlySalary: 2600 },
      },
    ]);
    db.leaveType.findMany.mockResolvedValue([
      { id: "annual", label: "Annual leave", isPaid: true, sortOrder: 1 },
    ]);
    db.leaveBalance.findMany.mockResolvedValue([
      { userId: "u2", leaveTypeId: "annual", entitled: 14, used: 0 },
    ]);

    const [row] = await getLeaveLedger();

    expect(row.deduction).toBe(0);
    expect(row.unpaidDays).toBe(0);
    expect(db.leaveRequestDetail.groupBy).not.toHaveBeenCalled();
  });

  it("leaves a person with no salary on record at a zero deduction", async () => {
    db.user.findMany.mockResolvedValue([
      {
        id: "u3",
        name: "New Tutor",
        role: "TUTOR",
        employmentProfile: { monthlySalary: null },
      },
    ]);
    db.leaveType.findMany.mockResolvedValue([
      { id: "unpaid", label: "Unpaid leave", isPaid: false, sortOrder: 6 },
    ]);
    db.leaveBalance.findMany.mockResolvedValue([]);
    db.leaveRequestDetail.groupBy.mockResolvedValue([
      { approvalRequestId: "req-3", _sum: { daysDeducted: 3 } },
    ]);
    db.approvalRequest.findMany.mockResolvedValue([
      { id: "req-3", requesterId: "u3" },
    ]);

    const [row] = await getLeaveLedger();

    expect(row.unpaidDays).toBe(3);
    expect(row.deduction).toBe(0);
    expect(row.salary).toBe(0);
  });
});

describe("getDriverLeaveGaps", () => {
  it("only warns about drivers who actually hold a route", async () => {
    db.leaveRequestDetail.findMany.mockResolvedValue([
      {
        approvalRequestId: "mc-1",
        dateFrom: new Date("2026-08-06T00:00:00Z"),
        dateTo: new Date("2026-08-07T00:00:00Z"),
        dayPart: "FULL",
        leaveType: { label: "Emergency leave" },
        approvalRequest: {
          requester: {
            name: "Kamal Yusof",
            driverProfile: {
              routes: [{ id: "r1", name: "Bangsar loop", _count: { reservations: 9 } }],
            },
          },
        },
      },
      {
        approvalRequestId: "mc-2",
        dateFrom: new Date("2026-08-06T00:00:00Z"),
        dateTo: new Date("2026-08-06T00:00:00Z"),
        dayPart: "AM",
        leaveType: { label: "Annual leave" },
        approvalRequest: {
          requester: { name: "Spare Driver", driverProfile: { routes: [] } },
        },
      },
    ]);

    const gaps = await getDriverLeaveGaps();

    expect(gaps).toHaveLength(1);
    expect(gaps[0].driver).toBe("Kamal Yusof");
    expect(gaps[0].routes[0].students).toBe(9);
  });

  it("ignores leave that has already finished", async () => {
    db.leaveRequestDetail.findMany.mockResolvedValue([]);

    await getDriverLeaveGaps();

    const where = db.leaveRequestDetail.findMany.mock.calls[0][0].where;
    expect(where.approvalRequest.status).toBe("APPROVED");
    expect(where.approvalRequest.requesterRole).toBe("DRIVER");
    expect(where.dateTo.gte).toBeInstanceOf(Date);
  });
});
