export interface ProfileInfoValues {
  name: string;
  icNumber: string;
  email: string;
  phone: string;
  addressLine1: string;
  addressLine2: string;
  city: string;
  state: string;
  postcode: string;
  school: string;
  previousSchool: string;
  gradeLevelLabel: string;
  guardians: ProfileGuardian[];
  guardianRelationship: string;
  guardianAddressLine1: string;
  guardianAddressLine2: string;
  guardianCity: string;
  guardianState: string;
  guardianPostcode: string;
  medicalNotes: string;
  allergies: string;
  insuranceCompanyName: string;
  hospitalPhone: string;
  tutorNotesForStudent: { tutorName: string; note: string }[];
  bio: string;
  specialty: string;
  qualification: string;
  bankBeneficiaryName: string;
  bankName: string;
  bankAccountNumber: string;
  epfNumber: string;
  socsoNumber: string;
  tinNumber: string;
  jobTitle: string;
  department: string;
  employmentTypeCode: string;
  hourlyRate: string;
  monthlySalary: string;
  licenseNumber: string;
  licenseExpiry: string;
}

export interface ProfileGuardian {
  id: string;
  name: string;
  relationship: string;
  phone: string;
  email: string;
  isEmergencyContact: boolean;
}

export interface ProfileEmergencyContact {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  addressLine1: string | null;
  addressLine2: string | null;
  city: string | null;
  state: string | null;
  postcode: string | null;
}
