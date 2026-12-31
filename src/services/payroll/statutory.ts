export interface StatutoryContribution {
  employeeEpf: number;
  employerEpf: number;
  employeeSocso: number;
  employerSocso: number;
  employeeEis: number;
  employerEis: number;
}

const EPF_EMPLOYEE_RATE = 0.11;
const EPF_EMPLOYER_RATE_LOW = 0.13;
const EPF_EMPLOYER_RATE_HIGH = 0.12;
const EPF_EMPLOYER_THRESHOLD = 5000;

const SOCSO_EMPLOYEE_RATE = 0.005;
const SOCSO_EMPLOYER_RATE = 0.0175;
const SOCSO_WAGE_CEILING = 6000;

const EIS_RATE = 0.002;
const EIS_WAGE_CEILING = 6000;

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

export function computeStatutoryContributions(wages: {
  epfWage: number;
  socsoEisWage: number;
}): StatutoryContribution {
  const { epfWage, socsoEisWage } = wages;
  const epfEmployerRate = epfWage <= EPF_EMPLOYER_THRESHOLD ? EPF_EMPLOYER_RATE_LOW : EPF_EMPLOYER_RATE_HIGH;
  const socsoWage = Math.min(socsoEisWage, SOCSO_WAGE_CEILING);
  const eisWage = Math.min(socsoEisWage, EIS_WAGE_CEILING);

  return {
    employeeEpf: round2(epfWage * EPF_EMPLOYEE_RATE),
    employerEpf: round2(epfWage * epfEmployerRate),
    employeeSocso: round2(socsoWage * SOCSO_EMPLOYEE_RATE),
    employerSocso: round2(socsoWage * SOCSO_EMPLOYER_RATE),
    employeeEis: round2(eisWage * EIS_RATE),
    employerEis: round2(eisWage * EIS_RATE),
  };
}
