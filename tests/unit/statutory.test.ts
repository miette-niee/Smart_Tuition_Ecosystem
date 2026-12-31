import { describe, expect, it } from "vitest";
import { computeStatutoryContributions } from "@/services/payroll/statutory";

describe("computeStatutoryContributions", () => {
  it("computes EPF off epfWage alone, ignoring anything only present in socsoEisWage", () => {
    const withExtra = computeStatutoryContributions({ epfWage: 3000, socsoEisWage: 3500 });
    const withoutExtra = computeStatutoryContributions({ epfWage: 3000, socsoEisWage: 3000 });
    expect(withExtra.employeeEpf).toBe(withoutExtra.employeeEpf);
    expect(withExtra.employerEpf).toBe(withoutExtra.employerEpf);
    expect(withExtra.employeeEpf).toBeCloseTo(3000 * 0.11, 2);
  });

  it("computes SOCSO/EIS off socsoEisWage, including overtime/allowance that EPF excludes", () => {
    const result = computeStatutoryContributions({ epfWage: 3000, socsoEisWage: 3500 });
    expect(result.employeeSocso).toBeCloseTo(3500 * 0.005, 2);
    expect(result.employerSocso).toBeCloseTo(3500 * 0.0175, 2);
    expect(result.employeeEis).toBeCloseTo(3500 * 0.002, 2);
    expect(result.employerEis).toBeCloseTo(3500 * 0.002, 2);
  });

  it("caps SOCSO/EIS at the RM6,000 wage ceiling without capping EPF", () => {
    const result = computeStatutoryContributions({ epfWage: 7000, socsoEisWage: 7500 });
    expect(result.employeeEpf).toBeCloseTo(7000 * 0.11, 2);
    expect(result.employeeSocso).toBeCloseTo(6000 * 0.005, 2);
    expect(result.employeeEis).toBeCloseTo(6000 * 0.002, 2);
  });

  it("uses the 13% employer EPF rate at/under RM5,000 epfWage, 12% above it", () => {
    const atThreshold = computeStatutoryContributions({ epfWage: 5000, socsoEisWage: 5000 });
    expect(atThreshold.employerEpf).toBeCloseTo(5000 * 0.13, 2);

    const aboveThreshold = computeStatutoryContributions({ epfWage: 5001, socsoEisWage: 5001 });
    expect(aboveThreshold.employerEpf).toBeCloseTo(5001 * 0.12, 2);
  });
});
