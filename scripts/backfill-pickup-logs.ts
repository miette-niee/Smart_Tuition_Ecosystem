import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

const startOfToday = () => {
  const date = new Date();
  date.setHours(0, 0, 0, 0);
  return date;
};

const addDays = (date: Date, days: number) =>
  new Date(date.getTime() + days * 24 * 60 * 60 * 1000);

async function main() {
  const reservations = await prisma.transportReservation.findMany({
    where: { status: "ACTIVE" },
    include: {
      route: { include: { driver: true } },
      _count: { select: { logs: true } },
    },
  });

  const TODAY = startOfToday();
  const rows: {
    reservationId: string;
    type: "PICKUP" | "DROP";
    timestamp: Date;
    markedById: string;
  }[] = [];

  let filled = 0;
  for (const [index, reservation] of reservations.entries()) {
    if (reservation._count.logs > 0) continue;
    const driverUserId = reservation.route.driver?.userId;
    if (!driverUserId) continue;

    const at = (day: number, minutes: number) => {
      const date = addDays(TODAY, -day);
      date.setHours(Math.floor(minutes / 60), minutes % 60, 0, 0);
      return date;
    };

    for (let day = 1; day <= 14; day++) {
      if (addDays(TODAY, -day).getDay() === 0) continue;
      if ((day + index) % 7 === 3) continue;

      rows.push({
        reservationId: reservation.id,
        type: "PICKUP",
        timestamp: at(day, reservation.pickupTime + ((index * 3) % 10) - 4),
        markedById: driverUserId,
      });
      rows.push({
        reservationId: reservation.id,
        type: "DROP",
        timestamp: at(day, reservation.pickupTime + 25 + ((index * 5) % 12) - 5),
        markedById: driverUserId,
      });
    }

    if (index % 3 !== 0) {
      rows.push({
        reservationId: reservation.id,
        type: "PICKUP",
        timestamp: at(0, reservation.pickupTime + ((index * 3) % 10) - 4),
        markedById: driverUserId,
      });
    }
    filled++;
  }

  if (rows.length === 0) {
    console.log("Nothing to backfill — every reservation already has history.");
    return;
  }

  for (let i = 0; i < rows.length; i += 1000) {
    await prisma.pickupDropLog.createMany({ data: rows.slice(i, i + 1000) });
  }
  console.log(
    `Added ${rows.length} pickup/drop logs across ${filled} reservations ` +
      `(${reservations.length - filled} already had history).`,
  );
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
