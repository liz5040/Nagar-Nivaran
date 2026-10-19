export type DepartmentType = 'LSGD' | 'PWD' | 'KSEB' | 'KWA' | 'HEALTH' | 'REVENUE';

export type OfficerRole =
  | 'ae_lsgd'       // Assistant Engineer - Municipal Corporation / LSGD
  | 'ee_pwd'        // Executive Engineer - Kerala PWD Roads Wing
  | 'ae_kseb'       // Assistant Engineer - KSEB Electrical Section
  | 'secretary'     // Municipal Secretary / Super Admin
  | 'ward_officer'; // Ward Councilor / Inspector

export interface OfficerUser {
  id: string;
  name: string;
  designation: string;
  department: DepartmentType;
  departmentName: string;
  localBody: string;
  district: string;
  wardAssigned?: string | number;
  email: string;
  avatarColor: string;
  role: OfficerRole;
  jurisdictionScope: string;
}

export const DEMO_OFFICERS: OfficerUser[] = [
  {
    id: 'off-01',
    name: 'Er. Sreekumar P.',
    designation: 'Assistant Engineer (Civil)',
    department: 'LSGD',
    departmentName: 'Kochi Municipal Corporation (Engineering Wing)',
    localBody: 'Kochi Municipal Corporation',
    district: 'Ernakulam',
    wardAssigned: 'Ward 44 (Elamakkara)',
    email: 'ae.kochi@lsgd.kerala.gov.in',
    avatarColor: '#2563EB',
    role: 'ae_lsgd',
    jurisdictionScope: 'Municipal Roads, Local Drainage, Solid Waste & Ward Infrastructure',
  },
  {
    id: 'off-02',
    name: 'Er. Anjali Menon',
    designation: 'Executive Engineer',
    department: 'PWD',
    departmentName: 'Kerala PWD (Roads & Bridges Division)',
    localBody: 'Ernakulam / Thrissur Highway Division',
    district: 'Ernakulam',
    email: 'ee.roads@pwd.kerala.gov.in',
    avatarColor: '#D97706',
    role: 'ee_pwd',
    jurisdictionScope: 'State Highways (SH 8, SH 22), Major District Roads (MDR) & PWD Corridors',
  },
  {
    id: 'off-03',
    name: 'Er. Rajesh V.',
    designation: 'Assistant Engineer (Electrical)',
    department: 'KSEB',
    departmentName: 'KSEB Electrical Section (Urban Division)',
    localBody: 'Central Urban Circle',
    district: 'Ernakulam',
    email: 'ae.elec@kseb.in',
    avatarColor: '#EAB308',
    role: 'ae_kseb',
    jurisdictionScope: 'Streetlights, Transformers, Overhead Power Lines & Electrical Safety',
  },
  {
    id: 'off-04',
    name: 'Sri. K. Harikumar IAS',
    designation: 'Municipal Secretary',
    department: 'LSGD',
    departmentName: 'Directorate of Urban Affairs / Municipal Administration',
    localBody: 'Kochi & Thrissur Municipal Corporations',
    district: 'Ernakulam',
    email: 'secretary@corporation.gov.in',
    avatarColor: '#7C3AED',
    role: 'secretary',
    jurisdictionScope: 'Apex City-wide Oversight, Inter-departmental Escalations & SLA Compliance',
  },
];
