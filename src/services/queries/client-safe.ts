import type { Prisma } from "@prisma/client";
import type { InvoiceRow, EnrolmentRow, UserRow, MCRowFull } from "./admin";
import type { ClassCard, RosterRow } from "./classes";
import type { TutorStudentRow, TutorOfferingRow } from "./tutor";
import type { LeaveLedgerRow } from "./payroll";

type ContainsDecimal<T> = T extends Prisma.Decimal
  ? true
  : T extends Date
    ? false
    : T extends (infer Item)[]
      ? ContainsDecimal<Item>
      : T extends object
        ? true extends { [K in keyof T]-?: ContainsDecimal<T[K]> }[keyof T]
          ? true
          : false
        : false;

type NoDecimal<T extends false> = T;

export type InvoiceRowIsSafe = NoDecimal<ContainsDecimal<InvoiceRow>>;
export type EnrolmentRowIsSafe = NoDecimal<ContainsDecimal<EnrolmentRow>>;
export type UserRowIsSafe = NoDecimal<ContainsDecimal<UserRow>>;
export type MCRowIsSafe = NoDecimal<ContainsDecimal<MCRowFull>>;
export type ClassCardIsSafe = NoDecimal<ContainsDecimal<ClassCard>>;
export type RosterRowIsSafe = NoDecimal<ContainsDecimal<RosterRow>>;
export type TutorStudentRowIsSafe = NoDecimal<ContainsDecimal<TutorStudentRow>>;
export type TutorOfferingRowIsSafe = NoDecimal<ContainsDecimal<TutorOfferingRow>>;
export type LeaveLedgerRowIsSafe = NoDecimal<ContainsDecimal<LeaveLedgerRow>>;
