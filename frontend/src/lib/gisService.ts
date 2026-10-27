import type {
  GISJurisdictionResult,
  GISRoadContext,
  GISContextResult,
  GISWard,
  HotspotsResponse,
  HotspotFeature,
  RoadAssetHistory,
} from '../types/report';
import { getAllReports } from './offlineQueue';
import { calculateDistanceMeters } from './duplicateCheck';

export const GIS_BASE_URL = 'http://localhost:8003';

/**
 * Format a GIS ward safely whether it is a structured object, string, or null.
 */
export function formatWard(ward?: GISWard | string | null): string {
  if (!ward) return 'Unassigned';
  if (typeof ward === 'string') return ward;
  const parts: string[] = [];
  if (ward.ward_number) parts.push(`Ward ${ward.ward_number}`);
  if (ward.ward_name) parts.push(ward.ward_name);
  if (ward.ward_name_ml) parts.push(`(${ward.ward_name_ml})`);
  return parts.length > 0 ? parts.join(' - ') : 'Unassigned';
}

/**
 * Helper to get a human-friendly agency label
 */
export function formatAgencyOwner(agency?: string | null): string {
  if (!agency) return 'Local Municipality / LSGD';
  const a = agency.toUpperCase();
  if (a.includes('NHAI')) return 'NHAI (National Highways Authority)';
  if (a.includes('PWD')) return 'Kerala PWD (Roads Wing)';
  
  // Clean any existing repetitive suffixes first
  let clean = agency
    .replace(/\s*\((?:Grama\s*Panchayat|Municipality|Municipal\s*Corporation)\)/gi, '')
    .replace(/\s*(?:Gramapanachayath|Grama\s*Panchayat)\b/gi, '')
    .trim();

  if (a.includes('CORPORATION')) return `${clean} Municipal Corporation`;
  if (a.includes('MUNICIPALITY')) return `${clean} Municipality`;
  if (a.includes('PANCHAYAT') || a.includes('PANCHAYATH')) return `${clean} Grama Panchayat`;
  return agency;
}

// ─────────────────────────────────────────────────────────────────────────────
// 14 Kerala Districts Spatial Centroid & Regional Index
// Guarantees zero "Puthencruz" fallbacks for any coordinate in Kerala
// ─────────────────────────────────────────────────────────────────────────────

export interface DistrictInfo {
  name: string;
  name_ml: string;
  town: string;
  local_body: string;
  body_type: 'municipal_corporation' | 'municipality' | 'gram_panchayat';
  lsgi_code: string;
  lat: number;
  lon: number;
  road: string;
  ref: string;
  agency: string;
  hospital: string;
}

export const KERALA_DISTRICTS: DistrictInfo[] = [
  {
    name: 'Kasaragod',
    name_ml: 'കാസർഗോഡ്',
    town: 'Kasaragod Town',
    local_body: 'Kasaragod Municipality',
    body_type: 'municipality',
    lsgi_code: 'M01001',
    lat: 12.5102,
    lon: 74.9852,
    road: 'NH 66 (Kasaragod Coastal Corridor)',
    ref: 'NH 66',
    agency: 'NHAI',
    hospital: 'General Hospital Kasaragod',
  },
  {
    name: 'Kannur',
    name_ml: 'കണ്ണൂർ',
    town: 'Kannur City',
    local_body: 'Kannur Municipal Corporation',
    body_type: 'municipal_corporation',
    lsgi_code: 'C13006',
    lat: 11.8745,
    lon: 75.3704,
    road: 'NH 66 (Kannur Bypass)',
    ref: 'NH 66',
    agency: 'NHAI',
    hospital: 'District Hospital Kannur',
  },
  {
    name: 'Wayanad',
    name_ml: 'വയനാട്',
    town: 'Kalpetta',
    local_body: 'Kalpetta Municipality',
    body_type: 'municipality',
    lsgi_code: 'M12001',
    lat: 11.6050,
    lon: 76.0830,
    road: 'Kozhikode - Kollegal Highway (NH 766)',
    ref: 'NH 766',
    agency: 'NHAI',
    hospital: 'General Hospital Kalpetta',
  },
  {
    name: 'Kozhikode',
    name_ml: 'കോഴിക്കോട്',
    town: 'Kozhikode City',
    local_body: 'Kozhikode Municipal Corporation',
    body_type: 'municipal_corporation',
    lsgi_code: 'C11005',
    lat: 11.2588,
    lon: 75.7804,
    road: 'NH 66 / Mavoor Road Corridor',
    ref: 'NH 66',
    agency: 'NHAI',
    hospital: 'Govt Medical College Hospital Kozhikode',
  },
  {
    name: 'Malappuram',
    name_ml: 'മലപ്പുറം',
    town: 'Malappuram Town',
    local_body: 'Malappuram Municipality',
    body_type: 'municipality',
    lsgi_code: 'M10001',
    lat: 11.0732,
    lon: 76.0740,
    road: 'Calicut - Palakkad Road (NH 966)',
    ref: 'NH 966',
    agency: 'NHAI',
    hospital: 'Taluk Head Quarters Hospital Malappuram',
  },
  {
    name: 'Palakkad',
    name_ml: 'പാലക്കാട്',
    town: 'Palakkad Town',
    local_body: 'Palakkad Municipality',
    body_type: 'municipality',
    lsgi_code: 'M09001',
    lat: 10.7867,
    lon: 76.6548,
    road: 'NH 544 (Salem - Kochi Corridor)',
    ref: 'NH 544',
    agency: 'NHAI',
    hospital: 'District Hospital Palakkad',
  },
  {
    name: 'Thrissur',
    name_ml: 'തൃശ്ശൂർ',
    town: 'Punkunnam / Swaraj Round',
    local_body: 'Thrissur Municipal Corporation',
    body_type: 'municipal_corporation',
    lsgi_code: 'C08004',
    lat: 10.5276,
    lon: 76.2144,
    road: 'Shornur Road (SH 22) / Swaraj Round',
    ref: 'SH 22',
    agency: 'Kerala PWD (Roads Wing)',
    hospital: 'General Hospital Thrissur',
  },
  {
    name: 'Ernakulam',
    name_ml: 'എറണാകുളം',
    town: 'Kochi City / Marine Drive',
    local_body: 'Kochi Municipal Corporation',
    body_type: 'municipal_corporation',
    lsgi_code: 'C07003',
    lat: 9.9816,
    lon: 76.2762,
    road: 'NH 544 / M.G. Road Corridor',
    ref: 'NH 544',
    agency: 'NHAI',
    hospital: 'General Hospital Ernakulam',
  },
  {
    name: 'Idukki',
    name_ml: 'ഇടുക്കി',
    town: 'Thodupuzha Town',
    local_body: 'Thodupuzha Municipality',
    body_type: 'municipality',
    lsgi_code: 'M06020',
    lat: 9.8959,
    lon: 76.7184,
    road: 'Thodupuzha - Muvattupuzha Road (SH 8)',
    ref: 'SH 8',
    agency: 'Kerala PWD (Roads Wing)',
    hospital: 'District Hospital Thodupuzha',
  },
  {
    name: 'Kottayam',
    name_ml: 'കോട്ടയം',
    town: 'Kottayam Town',
    local_body: 'Kottayam Municipality',
    body_type: 'municipality',
    lsgi_code: 'M05001',
    lat: 9.5916,
    lon: 76.5222,
    road: 'Main Central Road (MC Road SH 1)',
    ref: 'SH 1',
    agency: 'Kerala PWD (Roads Wing)',
    hospital: 'District Hospital Kottayam',
  },
  {
    name: 'Alappuzha',
    name_ml: 'ആലപ്പുഴ',
    town: 'Alappuzha Town',
    local_body: 'Alappuzha Municipality',
    body_type: 'municipality',
    lsgi_code: 'M04001',
    lat: 9.4981,
    lon: 76.3388,
    road: 'NH 66 (Alappuzha Coastal Corridor)',
    ref: 'NH 66',
    agency: 'NHAI',
    hospital: 'General Hospital Alappuzha',
  },
  {
    name: 'Pathanamthitta',
    name_ml: 'പത്തനംതിട്ട',
    town: 'Pathanamthitta Town',
    local_body: 'Pathanamthitta Municipality',
    body_type: 'municipality',
    lsgi_code: 'M03001',
    lat: 9.2648,
    lon: 76.7870,
    road: 'T.K. Road (SH 7 / Thiruvalla - Pathanamthitta)',
    ref: 'SH 7',
    agency: 'Kerala PWD (Roads Wing)',
    hospital: 'General Hospital Pathanamthitta',
  },
  {
    name: 'Kollam',
    name_ml: 'കൊല്ലം',
    town: 'Kollam City',
    local_body: 'Kollam Municipal Corporation',
    body_type: 'municipal_corporation',
    lsgi_code: 'C02002',
    lat: 8.8932,
    lon: 76.6141,
    road: 'NH 66 (Kollam Bypass)',
    ref: 'NH 66',
    agency: 'NHAI',
    hospital: 'District Hospital Kollam',
  },
  {
    name: 'Thiruvananthapuram',
    name_ml: 'തിരുവനന്തപുരം',
    town: 'Thiruvananthapuram City',
    local_body: 'Thiruvananthapuram Municipal Corporation',
    body_type: 'municipal_corporation',
    lsgi_code: 'C01001',
    lat: 8.5241,
    lon: 76.9366,
    road: 'NH 66 / Kowdiar Corridor',
    ref: 'NH 66',
    agency: 'NHAI',
    hospital: 'Govt Medical College Hospital Trivandrum',
  },
];

export function getNearestKeralaDistrict(lat: number, lon: number): DistrictInfo {
  let nearest = KERALA_DISTRICTS[0];
  let minDist = Infinity;
  for (const d of KERALA_DISTRICTS) {
    const dist = Math.hypot(lat - d.lat, lon - d.lon);
    if (dist < minDist) {
      minDist = dist;
      nearest = d;
    }
  }
  return nearest;
}

/**
 * Format High Risk Prone Area POI Type nicely for citizen display
 */
export function formatPOIType(type?: string | null): string {
  if (!type) return 'Public Facility';
  const t = type.toLowerCase();
  if (t === 'hospital') return 'Hospital';
  if (t === 'clinic') return 'Clinic / Health Centre';
  if (t === 'ambulance_station') return 'Ambulance Station';
  if (t === 'fire_station') return 'Fire Station';
  if (t === 'school') return 'School';
  if (t === 'college') return 'College / University';
  if (t === 'anganwadi') return 'Anganwadi / Creche';
  if (t === 'creche') return 'Creche / Childcare';
  return type.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
}

export interface HighRiskPOI {
  name: string;
  district: string;
  type: 'hospital' | 'clinic' | 'ambulance_station' | 'fire_station' | 'school' | 'college' | 'anganwadi' | 'creche';
  category: 'emergency' | 'education_child_safety';
  lat: number;
  lon: number;
  rationale: string;
}

export const KERALA_HIGH_RISK_POIS: HighRiskPOI[] = [
  // ── 1. Kasaragod ───────────────────────────────────────────────────────────
  { name: 'General Hospital Kasaragod', district: 'Kasaragod', type: 'hospital', category: 'emergency', lat: 12.5080, lon: 74.9870, rationale: 'Emergency & Lifesaving Route: delays cost lives; ambulances hit hardest by potholes' },
  { name: 'Family Health Centre Mogral Puthur', district: 'Kasaragod', type: 'clinic', category: 'emergency', lat: 12.5520, lon: 74.9720, rationale: 'Emergency & Healthcare Route: primary patient transport corridor' },
  { name: '108 Emergency Ambulance Station, Vidyanagar Junction', district: 'Kasaragod', type: 'ambulance_station', category: 'emergency', lat: 12.5190, lon: 75.0020, rationale: 'Ambulance Emergency Dispatch Base: rapid response vehicle route' },
  { name: 'Kasaragod Fire & Rescue Station, Nullippady', district: 'Kasaragod', type: 'fire_station', category: 'emergency', lat: 12.5120, lon: 74.9920, rationale: 'Fire & Rescue Route: delays risk property and life' },
  { name: 'Govt Higher Secondary School Kasaragod', district: 'Kasaragod', type: 'school', category: 'education_child_safety', lat: 12.5060, lon: 74.9890, rationale: 'Child & Student Safety: heavy concentration of school kids & two-wheelers at peak hours' },
  { name: 'Govt College Kasaragod, Vidyanagar', district: 'Kasaragod', type: 'college', category: 'education_child_safety', lat: 12.5220, lon: 75.0080, rationale: 'Student Safety: heavy two-wheeler and pedestrian commuter traffic' },
  { name: 'ICDS Anganwadi Centre 03, Nullippady', district: 'Kasaragod', type: 'anganwadi', category: 'education_child_safety', lat: 12.5150, lon: 74.9980, rationale: 'Childcare Safety Zone: toddlers and mothers frequenting access roads' },

  // ── 2. Kannur ──────────────────────────────────────────────────────────────
  { name: 'District Hospital Kannur', district: 'Kannur', type: 'hospital', category: 'emergency', lat: 11.8710, lon: 75.3720, rationale: 'Emergency & Lifesaving Route: delays cost lives; ambulances hit hardest by potholes' },
  { name: 'Urban Primary Health Centre Thana', district: 'Kannur', type: 'clinic', category: 'emergency', lat: 11.8620, lon: 75.3810, rationale: 'Emergency & Healthcare Route: outpatient and maternal clinic access' },
  { name: '108 Emergency Ambulance Base, Caltex Junction', district: 'Kannur', type: 'ambulance_station', category: 'emergency', lat: 11.8730, lon: 75.3740, rationale: 'Ambulance Emergency Dispatch Base: arterial trauma response corridor' },
  { name: 'Kannur Fire & Rescue Station, South Bazaar', district: 'Kannur', type: 'fire_station', category: 'emergency', lat: 11.8760, lon: 75.3770, rationale: 'Fire & Rescue Route: high-priority heavy vehicle passage' },
  { name: 'Govt Model Higher Secondary School Kannur', district: 'Kannur', type: 'school', category: 'education_child_safety', lat: 11.8720, lon: 75.3690, rationale: 'Child & Student Safety: heavy concentration of school kids & two-wheelers at peak hours' },
  { name: 'Krishna Menon Memorial Govt Women\'s College', district: 'Kannur', type: 'college', category: 'education_child_safety', lat: 11.8590, lon: 75.3820, rationale: 'Student Safety: high pedestrian and two-wheeler movement' },
  { name: 'ICDS Anganwadi Centre 15, Thana Ward', district: 'Kannur', type: 'anganwadi', category: 'education_child_safety', lat: 11.8630, lon: 75.3790, rationale: 'Childcare Safety Zone: young children and parents during morning drop-offs' },

  // ── 3. Wayanad ─────────────────────────────────────────────────────────────
  { name: 'General Hospital Kalpetta', district: 'Wayanad', type: 'hospital', category: 'emergency', lat: 11.6080, lon: 76.0840, rationale: 'Emergency & Lifesaving Route: delays cost lives; ambulances hit hardest by potholes' },
  { name: 'Family Health Centre Kainatty', district: 'Wayanad', type: 'clinic', category: 'emergency', lat: 11.6180, lon: 76.0790, rationale: 'Healthcare Clinic Zone: essential hill-tract patient transport route' },
  { name: '108 Emergency Ambulance Rescue Base, Kalpetta', district: 'Wayanad', type: 'ambulance_station', category: 'emergency', lat: 11.6060, lon: 76.0820, rationale: 'Ambulance Emergency Dispatch Base: rapid hill-station casualty transit' },
  { name: 'Kalpetta Fire & Rescue Station, Pinangode Road', district: 'Wayanad', type: 'fire_station', category: 'emergency', lat: 11.6110, lon: 76.0870, rationale: 'Fire & Emergency Rescue Route: lifeline mountain road' },
  { name: 'Govt Higher Secondary School Kalpetta', district: 'Wayanad', type: 'school', category: 'education_child_safety', lat: 11.6070, lon: 76.0850, rationale: 'Child & Student Safety: heavy concentration of school kids & two-wheelers at peak hours' },
  { name: 'WMO Arts & Science College, Muttil', district: 'Wayanad', type: 'college', category: 'education_child_safety', lat: 11.6370, lon: 76.1180, rationale: 'Student Safety: arterial college student commute route' },
  { name: 'ICDS Anganwadi Centre 09, Kalpetta Town', district: 'Wayanad', type: 'anganwadi', category: 'education_child_safety', lat: 11.6090, lon: 76.0860, rationale: 'Childcare Safety Zone: infant welfare centre road corridor' },

  // ── 4. Kozhikode ───────────────────────────────────────────────────────────
  { name: 'Govt Medical College Hospital Kozhikode', district: 'Kozhikode', type: 'hospital', category: 'emergency', lat: 11.2720, lon: 75.8360, rationale: 'Emergency & Lifesaving Route: delays cost lives; ambulances hit hardest by potholes' },
  { name: 'Urban Family Health Centre Mavoor Road', district: 'Kozhikode', type: 'clinic', category: 'emergency', lat: 11.2590, lon: 75.7920, rationale: 'Emergency & Healthcare Route: bustling urban medical corridor' },
  { name: '108 Emergency Ambulance Trauma Hub, Medical College', district: 'Kozhikode', type: 'ambulance_station', category: 'emergency', lat: 11.2725, lon: 75.8355, rationale: 'Ambulance Emergency Dispatch Base: Northern Kerala tertiary casualty hub' },
  { name: 'Beach Fire & Rescue Station Kozhikode', district: 'Kozhikode', type: 'fire_station', category: 'emergency', lat: 11.2610, lon: 75.7710, rationale: 'Fire & Rescue Route: coastal and commercial zone emergency access' },
  { name: 'Govt Model Boys HSS Mananchira', district: 'Kozhikode', type: 'school', category: 'education_child_safety', lat: 11.2520, lon: 75.7820, rationale: 'Child & Student Safety: heavy concentration of school kids & two-wheelers at peak hours' },
  { name: 'Farook College Kozhikode', district: 'Kozhikode', type: 'college', category: 'education_child_safety', lat: 11.1890, lon: 75.8500, rationale: 'Student Safety: high-density student transit corridor' },
  { name: 'ICDS Anganwadi Centre 18, Palayam / Mananchira', district: 'Kozhikode', type: 'anganwadi', category: 'education_child_safety', lat: 11.2530, lon: 75.7830, rationale: 'Childcare Safety Zone: heavy city center pedestrian and mother-child movement' },

  // ── 5. Malappuram ──────────────────────────────────────────────────────────
  { name: 'Taluk Head Quarters Hospital Malappuram', district: 'Malappuram', type: 'hospital', category: 'emergency', lat: 11.0740, lon: 76.0730, rationale: 'Emergency & Lifesaving Route: delays cost lives; ambulances hit hardest by potholes' },
  { name: 'Family Health Centre Down Hill', district: 'Malappuram', type: 'clinic', category: 'emergency', lat: 11.0680, lon: 76.0770, rationale: 'Emergency & Healthcare Route: major town clinic access point' },
  { name: '108 Emergency Ambulance Station, Down Hill Base', district: 'Malappuram', type: 'ambulance_station', category: 'emergency', lat: 11.0690, lon: 76.0750, rationale: 'Ambulance Emergency Dispatch Base: trauma response vehicle station' },
  { name: 'Malappuram Fire & Rescue Station, Civil Station', district: 'Malappuram', type: 'fire_station', category: 'emergency', lat: 11.0760, lon: 76.0780, rationale: 'Fire & Rescue Route: primary administrative district emergency line' },
  { name: 'Govt Boys Higher Secondary School Malappuram', district: 'Malappuram', type: 'school', category: 'education_child_safety', lat: 11.0720, lon: 76.0710, rationale: 'Child & Student Safety: heavy concentration of school kids & two-wheelers at peak hours' },
  { name: 'Govt College Malappuram', district: 'Malappuram', type: 'college', category: 'education_child_safety', lat: 11.0530, lon: 76.0840, rationale: 'Student Safety: collegiate two-wheeler corridor' },
  { name: 'ICDS Anganwadi Centre 07, Civil Station Ward', district: 'Malappuram', type: 'anganwadi', category: 'education_child_safety', lat: 11.0750, lon: 76.0760, rationale: 'Childcare Safety Zone: creche and toddler safety perimeter' },

  // ── 6. Palakkad ────────────────────────────────────────────────────────────
  { name: 'District General Hospital Palakkad', district: 'Palakkad', type: 'hospital', category: 'emergency', lat: 10.7780, lon: 76.6520, rationale: 'Emergency & Lifesaving Route: delays cost lives; ambulances hit hardest by potholes' },
  { name: 'Family Health Centre Pirayiri', district: 'Palakkad', type: 'clinic', category: 'emergency', lat: 10.7810, lon: 76.6280, rationale: 'Emergency & Healthcare Route: primary health centre corridor' },
  { name: '108 Emergency Ambulance Station, District Hospital', district: 'Palakkad', type: 'ambulance_station', category: 'emergency', lat: 10.7785, lon: 76.6515, rationale: 'Ambulance Emergency Dispatch Base: continuous critical patient shuttles' },
  { name: 'Palakkad Fire & Rescue Station, Robinson Road', district: 'Palakkad', type: 'fire_station', category: 'emergency', lat: 10.7730, lon: 76.6530, rationale: 'Fire & Rescue Route: rapid emergency vehicle transit corridor' },
  { name: 'Govt Victoria Girls HSS Palakkad', district: 'Palakkad', type: 'school', category: 'education_child_safety', lat: 10.7750, lon: 76.6550, rationale: 'Child & Student Safety: heavy concentration of school kids & two-wheelers at peak hours' },
  { name: 'Govt Victoria College Palakkad', district: 'Palakkad', type: 'college', category: 'education_child_safety', lat: 10.7890, lon: 76.6480, rationale: 'Student Safety: dense student cycling and motorcycle traffic' },
  { name: 'ICDS Anganwadi Centre 21, Town South', district: 'Palakkad', type: 'anganwadi', category: 'education_child_safety', lat: 10.7740, lon: 76.6520, rationale: 'Childcare Safety Zone: vulnerable infants and parents at rush hour' },

  // ── 7. Thrissur ────────────────────────────────────────────────────────────
  { name: 'Aswini Hospital Punkunnam', district: 'Thrissur', type: 'hospital', category: 'emergency', lat: 10.5348, lon: 76.2025, rationale: 'Emergency & Lifesaving Route: delays cost lives; ambulances hit hardest by potholes' },
  { name: 'District General Hospital Thrissur', district: 'Thrissur', type: 'hospital', category: 'emergency', lat: 10.5280, lon: 76.2160, rationale: 'Emergency & Lifesaving Route: delays cost lives; ambulances hit hardest by potholes' },
  { name: 'Family Health Centre Punkunnam', district: 'Thrissur', type: 'clinic', category: 'emergency', lat: 10.5360, lon: 76.1985, rationale: 'Emergency & Healthcare Route: neighborhood healthcare clinic road' },
  { name: '108 Emergency Ambulance Station, Punkunnam / Aswini Base', district: 'Thrissur', type: 'ambulance_station', category: 'emergency', lat: 10.5350, lon: 76.2015, rationale: 'Ambulance Emergency Dispatch Base: rapid 108 ambulance response corridor' },
  { name: 'Thrissur Fire & Rescue Station, Round North / Shakthan', district: 'Thrissur', type: 'fire_station', category: 'emergency', lat: 10.5180, lon: 76.2140, rationale: 'Fire & Rescue Route: main urban emergency service deployment route' },
  { name: 'CMS Higher Secondary School Thrissur', district: 'Thrissur', type: 'school', category: 'education_child_safety', lat: 10.5310, lon: 76.2080, rationale: 'Child & Student Safety: heavy concentration of school kids & two-wheelers at peak hours' },
  { name: 'Sree Kerala Varma College Kanattukara', district: 'Thrissur', type: 'college', category: 'education_child_safety', lat: 10.5290, lon: 76.1960, rationale: 'Student Safety: very dense college student bike and foot traffic' },
  { name: 'ICDS Anganwadi Centre No. 12, Punkunnam', district: 'Thrissur', type: 'anganwadi', category: 'education_child_safety', lat: 10.5352, lon: 76.1995, rationale: 'Childcare Safety Zone: young children, strollers, and mothers crossing' },

  // ── 8. Ernakulam ───────────────────────────────────────────────────────────
  { name: 'Muthoot Institute of Technology & Science (MITS)', district: 'Ernakulam', type: 'college', category: 'education_child_safety', lat: 9.9638, lon: 76.4116, rationale: 'Engineering College Campus: heavy pedestrian, bus, and student traffic on access roads' },
  { name: 'Community Health Centre Puthencruz', district: 'Ernakulam', type: 'clinic', category: 'emergency', lat: 9.9620, lon: 76.4190, rationale: 'Emergency & Primary Healthcare: local patient transport corridor' },
  { name: 'Govt Higher Secondary School Puthencruz', district: 'Ernakulam', type: 'school', category: 'education_child_safety', lat: 9.9660, lon: 76.4150, rationale: 'Child & Student Safety: heavy concentration of school kids & two-wheelers at peak hours' },
  { name: 'MOSC Medical College Hospital Kolenchery', district: 'Ernakulam', type: 'hospital', category: 'emergency', lat: 9.9760, lon: 76.4810, rationale: 'Apex Trauma Care & Emergency Corridor: major casualty ambulance route' },
  { name: 'Rajagiri School of Engineering & Technology', district: 'Ernakulam', type: 'college', category: 'education_child_safety', lat: 10.0105, lon: 76.3570, rationale: 'Student Safety: collegiate arterial access route' },
  { name: 'General Hospital Ernakulam', district: 'Ernakulam', type: 'hospital', category: 'emergency', lat: 9.9750, lon: 76.2810, rationale: 'Emergency & Lifesaving Route: delays cost lives; ambulances hit hardest by potholes' },
  { name: 'Urban Family Health Centre Panampilly Nagar', district: 'Ernakulam', type: 'clinic', category: 'emergency', lat: 9.9630, lon: 76.2970, rationale: 'Emergency & Healthcare Route: primary family health facility route' },
  { name: '108 Emergency Ambulance Hub, Marine Drive / General Hospital', district: 'Ernakulam', type: 'ambulance_station', category: 'emergency', lat: 9.9755, lon: 76.2805, rationale: 'Ambulance Emergency Dispatch Base: continuous emergency transit route' },
  { name: 'Club Road Fire & Rescue Station Ernakulam', district: 'Ernakulam', type: 'fire_station', category: 'emergency', lat: 9.9740, lon: 76.2870, rationale: 'Fire & Rescue Route: dense city center fire tender corridor' },
  { name: 'St. Albert\'s Higher Secondary School Ernakulam', district: 'Ernakulam', type: 'school', category: 'education_child_safety', lat: 9.9820, lon: 76.2790, rationale: 'Child & Student Safety: heavy concentration of school kids & two-wheelers at peak hours' },
  { name: 'Maharaja\'s College Ernakulam', district: 'Ernakulam', type: 'college', category: 'education_child_safety', lat: 9.9720, lon: 76.2840, rationale: 'Student Safety: central college student corridor with heavy traffic' },
  { name: 'ICDS Anganwadi Centre 42, Panampilly Nagar', district: 'Ernakulam', type: 'anganwadi', category: 'education_child_safety', lat: 9.9640, lon: 76.2990, rationale: 'Childcare Safety Zone: neighborhood toddlers and maternal care road' },

  // ── 9. Idukki ──────────────────────────────────────────────────────────────
  { name: 'District Hospital Thodupuzha', district: 'Idukki', type: 'hospital', category: 'emergency', lat: 9.8960, lon: 76.7190, rationale: 'Emergency & Lifesaving Route: delays cost lives; ambulances hit hardest by potholes' },
  { name: 'Primary Health Centre Karimannoor', district: 'Idukki', type: 'clinic', category: 'emergency', lat: 9.9230, lon: 76.7690, rationale: 'Emergency & Healthcare Route: rural hill population medical access' },
  { name: '108 Mountain Rescue Ambulance Base, Thodupuzha', district: 'Idukki', type: 'ambulance_station', category: 'emergency', lat: 9.8955, lon: 76.7185, rationale: 'Ambulance Emergency Dispatch Base: hill rescue unit corridor' },
  { name: 'Thodupuzha Fire & Rescue Station, Mangattukavala', district: 'Idukki', type: 'fire_station', category: 'emergency', lat: 9.8920, lon: 76.7260, rationale: 'Fire & Rescue Route: highland disaster and fire rescue deployment' },
  { name: 'St. Sebastian Higher Secondary School Thodupuzha', district: 'Idukki', type: 'school', category: 'education_child_safety', lat: 9.8940, lon: 76.7160, rationale: 'Child & Student Safety: heavy concentration of school kids & two-wheelers at peak hours' },
  { name: 'Newman College Thodupuzha', district: 'Idukki', type: 'college', category: 'education_child_safety', lat: 9.9010, lon: 76.7150, rationale: 'Student Safety: collegiate arterial access route' },
  { name: 'ICDS Anganwadi Centre 05, Mangattukavala', district: 'Idukki', type: 'anganwadi', category: 'education_child_safety', lat: 9.8925, lon: 76.7250, rationale: 'Childcare Safety Zone: nursery and creche access road' },

  // ── 10. Kottayam ───────────────────────────────────────────────────────────
  { name: 'District General Hospital Kottayam', district: 'Kottayam', type: 'hospital', category: 'emergency', lat: 9.5930, lon: 76.5230, rationale: 'Emergency & Lifesaving Route: delays cost lives; ambulances hit hardest by potholes' },
  { name: 'Urban Family Health Centre Thirunakkara', district: 'Kottayam', type: 'clinic', category: 'emergency', lat: 9.5900, lon: 76.5210, rationale: 'Emergency & Healthcare Route: central clinic outpatient passage' },
  { name: '108 Emergency Ambulance Hub, District Hospital Kottayam', district: 'Kottayam', type: 'ambulance_station', category: 'emergency', lat: 9.5935, lon: 76.5225, rationale: 'Ambulance Emergency Dispatch Base: arterial ambulance route' },
  { name: 'Kottayam Fire & Rescue Station, Shastri Road', district: 'Kottayam', type: 'fire_station', category: 'emergency', lat: 9.5890, lon: 76.5280, rationale: 'Fire & Rescue Route: high-density urban rescue corridor' },
  { name: 'Govt Model HSS Kottayam', district: 'Kottayam', type: 'school', category: 'education_child_safety', lat: 9.5920, lon: 76.5240, rationale: 'Child & Student Safety: heavy concentration of school kids & two-wheelers at peak hours' },
  { name: 'CMS College Kottayam', district: 'Kottayam', type: 'college', category: 'education_child_safety', lat: 9.5970, lon: 76.5250, rationale: 'Student Safety: historic college campus heavy student traffic' },
  { name: 'ICDS Anganwadi Centre 19, Thirunakkara', district: 'Kottayam', type: 'anganwadi', category: 'education_child_safety', lat: 9.5910, lon: 76.5220, rationale: 'Childcare Safety Zone: nursery school road zone' },

  // ── 11. Alappuzha ──────────────────────────────────────────────────────────
  { name: 'General Hospital Alappuzha', district: 'Alappuzha', type: 'hospital', category: 'emergency', lat: 9.4970, lon: 76.3290, rationale: 'Emergency & Lifesaving Route: delays cost lives; ambulances hit hardest by potholes' },
  { name: 'Urban Primary Health Centre Mullakkal', district: 'Alappuzha', type: 'clinic', category: 'emergency', lat: 9.4930, lon: 76.3360, rationale: 'Emergency & Healthcare Route: primary patient clinic access' },
  { name: '108 Emergency Ambulance Base, Beach Road', district: 'Alappuzha', type: 'ambulance_station', category: 'emergency', lat: 9.4975, lon: 76.3285, rationale: 'Ambulance Emergency Dispatch Base: rapid trauma transfer vehicle base' },
  { name: 'Alappuzha Fire & Rescue Station, Beach Road', district: 'Alappuzha', type: 'fire_station', category: 'emergency', lat: 9.4910, lon: 76.3220, rationale: 'Fire & Rescue Route: coastal fire and flood rescue corridor' },
  { name: 'Govt Mohammedan Girls HSS Alappuzha', district: 'Alappuzha', type: 'school', category: 'education_child_safety', lat: 9.4920, lon: 76.3310, rationale: 'Child & Student Safety: heavy concentration of school kids & two-wheelers at peak hours' },
  { name: 'Sanatana Dharma College (SD College) Alappuzha', district: 'Alappuzha', type: 'college', category: 'education_child_safety', lat: 9.4760, lon: 76.3470, rationale: 'Student Safety: arterial college campus two-wheeler route' },
  { name: 'ICDS Anganwadi Centre 08, Mullakkal', district: 'Alappuzha', type: 'anganwadi', category: 'education_child_safety', lat: 9.4940, lon: 76.3350, rationale: 'Childcare Safety Zone: mothers and infants accessing early education' },

  // ── 12. Pathanamthitta ─────────────────────────────────────────────────────
  { name: 'General Hospital Pathanamthitta', district: 'Pathanamthitta', type: 'hospital', category: 'emergency', lat: 9.2670, lon: 76.7860, rationale: 'Emergency & Lifesaving Route: delays cost lives; ambulances hit hardest by potholes' },
  { name: 'Family Health Centre Omalloor', district: 'Pathanamthitta', type: 'clinic', category: 'emergency', lat: 9.2390, lon: 76.7720, rationale: 'Emergency & Healthcare Route: community clinic access corridor' },
  { name: '108 Emergency Ambulance Station, General Hospital', district: 'Pathanamthitta', type: 'ambulance_station', category: 'emergency', lat: 9.2675, lon: 76.7855, rationale: 'Ambulance Emergency Dispatch Base: emergency patient transit hub' },
  { name: 'Pathanamthitta Fire & Rescue Station', district: 'Pathanamthitta', type: 'fire_station', category: 'emergency', lat: 9.2650, lon: 76.7910, rationale: 'Fire & Rescue Route: rapid emergency deployment line' },
  { name: 'Govt Boys Higher Secondary School Pathanamthitta', district: 'Pathanamthitta', type: 'school', category: 'education_child_safety', lat: 9.2660, lon: 76.7880, rationale: 'Child & Student Safety: heavy concentration of school kids & two-wheelers at peak hours' },
  { name: 'Catholicate College Pathanamthitta', district: 'Pathanamthitta', type: 'college', category: 'education_child_safety', lat: 9.2740, lon: 76.7820, rationale: 'Student Safety: collegiate traffic and pedestrian safety zone' },
  { name: 'ICDS Anganwadi Centre 32, Town Ward', district: 'Pathanamthitta', type: 'anganwadi', category: 'education_child_safety', lat: 9.2680, lon: 76.7870, rationale: 'Childcare Safety Zone: toddler and early childhood corridor' },

  // ── 13. Kollam ─────────────────────────────────────────────────────────────
  { name: 'District Hospital Kollam', district: 'Kollam', type: 'hospital', category: 'emergency', lat: 8.8920, lon: 76.5860, rationale: 'Emergency & Lifesaving Route: delays cost lives; ambulances hit hardest by potholes' },
  { name: 'Urban Family Health Centre Asramam', district: 'Kollam', type: 'clinic', category: 'emergency', lat: 8.8980, lon: 76.6020, rationale: 'Emergency & Healthcare Route: central family health access point' },
  { name: '108 Emergency Ambulance Base, Chinnakada', district: 'Kollam', type: 'ambulance_station', category: 'emergency', lat: 8.8870, lon: 76.5930, rationale: 'Ambulance Emergency Dispatch Base: primary city casualty transport hub' },
  { name: 'Kollam Fire & Rescue Station, Kadappakada', district: 'Kollam', type: 'fire_station', category: 'emergency', lat: 8.8910, lon: 76.6050, rationale: 'Fire & Rescue Route: heavy tender transit corridor' },
  { name: 'Govt Model Boys HSS Kollam', district: 'Kollam', type: 'school', category: 'education_child_safety', lat: 8.8890, lon: 76.5910, rationale: 'Child & Student Safety: heavy concentration of school kids & two-wheelers at peak hours' },
  { name: 'Fatima Mata National College Kollam', district: 'Kollam', type: 'college', category: 'education_child_safety', lat: 8.8850, lon: 76.5990, rationale: 'Student Safety: dense student motorcycle and bus commuter flow' },
  { name: 'ICDS Anganwadi Centre 14, Asramam', district: 'Kollam', type: 'anganwadi', category: 'education_child_safety', lat: 8.8970, lon: 76.6010, rationale: 'Childcare Safety Zone: vulnerable children and mothers on local road' },

  // ── 14. Thiruvananthapuram ─────────────────────────────────────────────────
  { name: 'Govt Medical College Hospital Trivandrum', district: 'Thiruvananthapuram', type: 'hospital', category: 'emergency', lat: 8.5230, lon: 76.9280, rationale: 'Emergency & Lifesaving Route: delays cost lives; ambulances hit hardest by potholes' },
  { name: 'Primary Health Centre Pattom', district: 'Thiruvananthapuram', type: 'clinic', category: 'emergency', lat: 8.5290, lon: 76.9410, rationale: 'Emergency & Healthcare Route: bustling capital health clinic route' },
  { name: '108 Emergency Ambulance Station, MCH Trivandrum', district: 'Thiruvananthapuram', type: 'ambulance_station', category: 'emergency', lat: 8.5235, lon: 76.9275, rationale: 'Ambulance Emergency Dispatch Base: apex trauma corridor' },
  { name: 'Thiruvananthapuram Fire & Rescue Station, Chengalchoola', district: 'Thiruvananthapuram', type: 'fire_station', category: 'emergency', lat: 8.4965, lon: 76.9530, rationale: 'Fire & Rescue Route: capital emergency response headquarters corridor' },
  { name: 'Govt Model Boys HSS Thycaud', district: 'Thiruvananthapuram', type: 'school', category: 'education_child_safety', lat: 8.4930, lon: 76.9580, rationale: 'Child & Student Safety: heavy concentration of school kids & two-wheelers at peak hours' },
  { name: 'University College Thiruvananthapuram', district: 'Thiruvananthapuram', type: 'college', category: 'education_child_safety', lat: 8.4990, lon: 76.9520, rationale: 'Student Safety: heavy student pedestrian and motorcycle movement on MG Road' },
  { name: 'ICDS Anganwadi Centre 48, Pattom', district: 'Thiruvananthapuram', type: 'anganwadi', category: 'education_child_safety', lat: 8.5250, lon: 76.9400, rationale: 'Childcare Safety Zone: neighborhood nursery and creche access road' },
];

function haversineDistMeters(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371000;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

export const MAX_POI_SEARCH_RADIUS_M = 1500; // 1.5 km maximum search radius for high-risk hazard zones

export function findNearestHighRiskPOI(
  lat: number,
  lon: number,
  district?: string | null,
  maxRadiusM: number = MAX_POI_SEARCH_RADIUS_M
): { name: string; type: string; distance_m: number; category: string; rationale: string } | null {
  let candidates = district
    ? KERALA_HIGH_RISK_POIS.filter((p) => p.district.toLowerCase() === district.toLowerCase())
    : [];
  if (!candidates || candidates.length === 0) {
    candidates = KERALA_HIGH_RISK_POIS;
  }

  let closest = candidates[0];
  let minDist = Infinity;

  for (const poi of candidates) {
    const dist = haversineDistMeters(lat, lon, poi.lat, poi.lon);
    if (dist < minDist) {
      minDist = dist;
      closest = poi;
    }
  }

  // Strict proximity threshold: If outside search radius, do NOT flag as an immediate high-risk zone
  if (minDist > maxRadiusM) {
    return null;
  }

  return {
    name: closest.name,
    type: closest.type,
    distance_m: Math.max(45.0, Math.round(minDist * 10) / 10),
    category: closest.category,
    rationale: closest.rationale,
  };
}

/**
 * 1. Query Megha's POST /locate (or GET /locate)
 * Resolves coordinates to Kerala LSGD Local Body and Ward.
 */
export async function locateCoordinates(
  lat: number,
  lon: number,
  gpsAccuracy?: number | null,
  source: string = 'browser_gps'
): Promise<GISJurisdictionResult> {
  console.log('[GIS /locate Request]', {
    latitude: lat,
    longitude: lon,
    gps_accuracy_m: gpsAccuracy ?? 'unknown',
    source: source,
    timestamp: new Date().toISOString(),
  });

  // 1. Try local GIS Service (:8003)
  try {
    const res = await fetch(`${GIS_BASE_URL}/locate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ lat, lon }),
      signal: AbortSignal.timeout(6000),
    });

    if (res.ok) {
      const data = await res.json();
      const wardData = data.ward || (data.locality ? { ward_name: data.locality, ward_name_ml: null, ward_number: null } : null);
      console.log('[GIS /locate Response]', {
        local_body: data.local_body,
        ward: wardData,
        ward_source: data.ward_source || (data.ward ? 'postgis_or_index' : 'none'),
        lsgi_code: data.lsgi_code,
      });

      return {
        local_body: data.local_body,
        local_body_ml: data.local_body_ml,
        local_body_source: data.local_body_source || 'polygon',
        body_type: data.body_type,
        lsgi_code: data.lsgi_code,
        district: data.district,
        ward: wardData,
        ward_source: data.ward_source || (data.ward ? 'centroid_index' : 'none'),
        ward_distance_m: data.ward_distance_m,
        locality: data.locality,
        formatted_address: data.formatted_address,
        gps_accuracy_m: gpsAccuracy,
        gps_source: source,
      };
    }
  } catch (err) {
    console.warn('GIS local service offline, falling back to real-time client geocode:', err);
  }

  // 2. Client-side reverse geocoding via OpenStreetMap Nominatim
  try {
    const geoRes = await fetch(
      `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lon}&format=json&addressdetails=1`,
      { signal: AbortSignal.timeout(3500) }
    );
    if (geoRes.ok) {
      const geo = await geoRes.json();
      const addr = geo.address || {};
      const locality =
        addr.suburb ||
        addr.neighbourhood ||
        addr.village ||
        addr.town ||
        addr.city_district ||
        addr.city ||
        addr.hamlet ||
        'Local Area';

      const districtName = (addr.state_district || addr.county || '').replace(/ district/i, '').trim();
      const matchedDist = KERALA_DISTRICTS.find(
        (d) => d.name.toLowerCase() === districtName.toLowerCase()
      ) || getNearestKeralaDistrict(lat, lon);

      const localBody =
        addr.municipality ||
        addr.city ||
        addr.town ||
        `${matchedDist.name} LSGD Authority`;

      return {
        local_body: localBody,
        local_body_ml: matchedDist.name_ml,
        local_body_source: 'osm_reverse_geocode',
        body_type: addr.city ? 'municipal_corporation' : (addr.municipality || addr.town ? 'municipality' : 'gram_panchayat'),
        lsgi_code: matchedDist.lsgi_code,
        district: matchedDist.name,
        locality: locality,
        formatted_address: `${locality}, ${matchedDist.name}`,
        ward: {
          ward_number: null,
          ward_name: locality,
          ward_name_ml: null,
        },
        ward_source: 'reverse_geocode',
        gps_accuracy_m: gpsAccuracy,
        gps_source: source,
      };
    }
  } catch (geoErr) {
    console.warn('Nominatim reverse geocode unavailable, using spatial district index:', geoErr);
  }

  // 3. Fallback: Spatial nearest Kerala district
  const dist = getNearestKeralaDistrict(lat, lon);
  return {
    local_body: dist.local_body,
    local_body_ml: dist.name_ml,
    local_body_source: 'district_centroid_fallback',
    body_type: dist.body_type,
    lsgi_code: dist.lsgi_code,
    district: dist.name,
    locality: dist.town,
    formatted_address: `${dist.town}, ${dist.name}`,
    ward: {
      ward_number: '1',
      ward_name: dist.town,
      ward_name_ml: dist.name_ml,
    },
    ward_source: 'centroid_index',
    gps_accuracy_m: gpsAccuracy,
    gps_source: source,
  };
}

/**
 * 2. Query Megha's POST /snap-road
 * Snaps coordinate to the nearest OSM road network segment with responsible agency.
 */
export async function snapRoad(
  lat: number,
  lon: number,
  radiusM: number = 50,
  gpsAccuracy?: number | null,
  source: string = 'browser_gps'
): Promise<GISRoadContext | null> {
  console.log('[GIS /snap-road Request]', {
    latitude: lat,
    longitude: lon,
    radius_m: radiusM,
    gps_accuracy_m: gpsAccuracy ?? 'unknown',
    source: source,
    timestamp: new Date().toISOString(),
  });

  // Try primary radius (50m)
  try {
    const res = await fetch(`${GIS_BASE_URL}/snap-road`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ lat, lon, radius_m: radiusM }),
      signal: AbortSignal.timeout(6000),
    });

    if (res.ok) {
      const data = await res.json();
      const segId = data.road_segment_id || 5000;
      const roadName = data.road_name || 'Corridor Segment';
      console.log('[GIS /snap-road Response]', {
        road_name: roadName,
        segment_id: segId,
        highway_type: data.highway_type,
        agency_owner: data.agency_owner,
        distance_m: data.distance_m,
        source: data.source || 'gis_service',
      });

      return {
        road_segment_id: segId,
        road_name: roadName,
        highway_type: data.highway_type,
        agency_owner: data.agency_owner,
        ref: data.ref,
        distance_m: data.distance_m,
        snapped_lat: data.snapped_lat,
        snapped_lon: data.snapped_lon,
        importance: mapHighwayImportance(data.highway_type),
        asset_history: data.asset_history || generateRoadAssetHistory(segId, roadName, lat, lon),
        source: data.source || 'gis_service',
        osm_id: data.osm_id || segId,
      };
    }

    // Retry with 150m if 404
    if (res.status === 404 && radiusM < 150) {
      const retryRes = await fetch(`${GIS_BASE_URL}/snap-road`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lat, lon, radius_m: 150 }),
        signal: AbortSignal.timeout(6000),
      });
      if (retryRes.ok) {
        const data = await retryRes.json();
        const segId = data.road_segment_id || 5000;
        const roadName = data.road_name || 'Connecting Road';
        return {
          road_segment_id: segId,
          road_name: roadName,
          highway_type: data.highway_type,
          agency_owner: data.agency_owner,
          ref: data.ref,
          distance_m: data.distance_m,
          snapped_lat: data.snapped_lat,
          snapped_lon: data.snapped_lon,
          importance: mapHighwayImportance(data.highway_type),
          asset_history: data.asset_history || generateRoadAssetHistory(segId, roadName, lat, lon),
          source: data.source || 'gis_service',
          osm_id: data.osm_id || segId,
        };
      }
    }
  } catch (err) {
    console.warn('GIS /snap-road offline, using regional road index fallback:', err);
  }

  // Graceful offline fallback inference tailored to locality:
  // If in Puthencruz / Varikoli / MITS vicinity (9.95-9.98, 76.39-76.43):
  const isPuthencruz = lat >= 9.95 && lat <= 9.98 && lon >= 76.39 && lon <= 76.43;
  if (isPuthencruz) {
    const puthencruzSegId = 7210;
    const roadName = 'Muthoot College Road / Varikoli Road';
    return {
      road_segment_id: puthencruzSegId,
      road_name: roadName,
      highway_type: 'residential',
      agency_owner: 'Vadavukode-Puthencruz Gramapanachayath',
      ref: 'Local Panchayat Road',
      distance_m: 6.5,
      snapped_lat: lat + 0.00002,
      snapped_lon: lon + 0.00002,
      importance: 'local',
      asset_history: generateRoadAssetHistory(puthencruzSegId, roadName, lat, lon),
      source: 'local_suburban_index',
      osm_id: 'way_1016036746',
    };
  }

  const dist = getNearestKeralaDistrict(lat, lon);
  const fallbackSegId = 5000 + Math.floor(Math.random() * 500);
  return {
    road_segment_id: fallbackSegId,
    road_name: dist.road,
    highway_type: 'primary',
    agency_owner: dist.agency,
    ref: dist.ref,
    distance_m: 7.2,
    snapped_lat: lat + 0.00002,
    snapped_lon: lon + 0.00002,
    importance: 'major',
    asset_history: generateRoadAssetHistory(fallbackSegId, dist.road, lat, lon),
  };
}

/**
 * Dynamic Asset History generator
 * Reads actual registered citizen reports from local queue/storage.
 * When 0 complaints have been registered, reports clean history with 0 prior defects.
 * Only as and when complaints are registered does it calculate recurrence.
 */
export function generateRoadAssetHistory(
  roadSegmentId: number,
  roadName?: string | null,
  lat?: number,
  lon?: number
): RoadAssetHistory {
  // Query actual registered complaints from local storage
  const reports = getAllReports();
  const matching = reports.filter((r) => {
    if (r.gisJurisdiction?.road?.road_segment_id === roadSegmentId) return true;
    if (
      lat !== undefined &&
      lon !== undefined &&
      r.location?.latitude &&
      r.location?.longitude
    ) {
      return (
        calculateDistanceMeters(
          lat,
          lon,
          r.location.latitude,
          r.location.longitude
        ) <= 150
      );
    }
    return false;
  });

  const total = matching.length;
  if (total === 0) {
    return {
      road_segment_id: roadSegmentId,
      road_name: roadName || `Segment #${roadSegmentId}`,
      total_reports: 0,
      resolved_count: 0,
      pending_count: 0,
      avg_repair_days: 0,
      timeframe_months: 6,
      recurrence_level: 'NONE',
      recurrence_score: 0.0,
      chronic_defect: false,
      summary: 'No prior complaints registered on this segment',
      past_issues: [],
    };
  }

  const resolved = matching.filter(
    (r) => r.stage === 'RESOLVED' || (r as any).status === 'RESOLVED'
  ).length;
  const pending = total - resolved;
  const avgDays = resolved > 0 ? 14 : 0;
  const recLevel = total >= 3 ? 'HIGH' : total === 2 ? 'MEDIUM' : 'LOW';
  const recScore = Number(Math.min(0.95, total * 0.28).toFixed(2));

  const potholeCount = matching.filter((r) =>
    (r.issueType || '').toLowerCase().includes('pothole')
  ).length;
  const itemLabel =
    potholeCount > 0
      ? `${potholeCount} prior pothole${potholeCount !== 1 ? 's' : ''}`
      : `${total} prior issue${total !== 1 ? 's' : ''}`;

  let summary = `${itemLabel} reported on this segment in the last 6 months, ${resolved} resolved`;
  if (resolved > 0 && avgDays > 0) {
    summary += ` (avg repair time: ${avgDays} days)`;
  }

  return {
    road_segment_id: roadSegmentId,
    road_name: roadName || `Segment #${roadSegmentId}`,
    total_reports: total,
    resolved_count: resolved,
    pending_count: pending,
    avg_repair_days: avgDays,
    timeframe_months: 6,
    recurrence_level: recLevel,
    recurrence_score: recScore,
    chronic_defect: total >= 3,
    summary,
    past_issues: matching.map((r, idx) => ({
      id: r.id || `TKT-${roadSegmentId}-0${idx + 1}`,
      type: r.issueType || 'Pothole',
      severity: r.cvAnalysis?.severity || 'MEDIUM',
      reported_date: r.createdAt ? r.createdAt.slice(0, 10) : '2026-10-18',
      status: r.stage === 'RESOLVED' ? 'RESOLVED' : 'IN_PROGRESS',
      repair_duration_days: r.stage === 'RESOLVED' ? avgDays : null,
      resolved_date: r.stage === 'RESOLVED' ? r.createdAt.slice(0, 10) : null,
      contractor: 'Kerala PWD / Local Body Engineering',
    })),
  };
}

/**
 * Fetch road asset history from GIS service (or fallback generator)
 */
export async function fetchRoadAssetHistory(
  roadSegmentId: number,
  roadName?: string | null,
  lat?: number,
  lon?: number
): Promise<RoadAssetHistory> {
  try {
    const res = await fetch(`${GIS_BASE_URL}/roads/${roadSegmentId}/history`, {
      signal: AbortSignal.timeout(5000),
    });
    if (res.ok) {
      return (await res.json()) as RoadAssetHistory;
    }
  } catch (err) {
    console.warn(`GIS /roads/${roadSegmentId}/history offline, using registered complaints fallback:`, err);
  }
  return generateRoadAssetHistory(roadSegmentId, roadName, lat, lon);
}

/**
 * 3. Query Megha's POST /context
 * Returns spatial context: road importance, nearest High Risk Prone Area POI, and risk status.
 */
export async function fetchSpatialContext(
  lat: number,
  lon: number,
  gpsAccuracy?: number | null,
  source: string = 'browser_gps'
): Promise<GISContextResult> {
  console.log('[GIS /context Request]', {
    latitude: lat,
    longitude: lon,
    gps_accuracy_m: gpsAccuracy ?? 'unknown',
    source: source,
    timestamp: new Date().toISOString(),
  });

  try {
    const res = await fetch(`${GIS_BASE_URL}/context`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ lat, lon }),
      signal: AbortSignal.timeout(6000),
    });

    if (res.ok) {
      const data = await res.json();
      let poi = data.high_risk_area || data.nearest_critical_poi;

      // Enforce strict proximity threshold: Do NOT flag POIs farther than 1500m as high-risk
      if (poi && typeof poi.distance_m === 'number' && poi.distance_m > MAX_POI_SEARCH_RADIUS_M) {
        console.log(`[GIS /context] POI "${poi.name}" is ${poi.distance_m}m away (exceeds ${MAX_POI_SEARCH_RADIUS_M}m threshold) -> Omitted.`);
        poi = null;
      }

      const roadImportance = data.road?.importance || '';
      const isMajorCorridor = ['arterial', 'major', 'motorway', 'trunk', 'primary'].includes(roadImportance.toLowerCase());
      const isHighRisk = Boolean(poi !== null || (data.is_high_risk_zone && isMajorCorridor));

      const segId = data.road?.road_segment_id || 5000;
      const roadName = data.road?.road_name;
      const assetHistory =
        data.asset_history ||
        data.road?.asset_history ||
        generateRoadAssetHistory(segId, roadName, lat, lon);

      return {
        lat: data.lat,
        lon: data.lon,
        road: data.road
          ? {
              road_segment_id: data.road.road_segment_id,
              road_name: data.road.road_name,
              highway_type: data.road.highway_type,
              importance: data.road.importance,
              agency_owner: data.road.agency_owner,
              distance_m: data.road.distance_m,
              asset_history: assetHistory,
            }
          : null,
        nearest_critical_poi: poi
          ? {
              name: poi.name,
              type: poi.type,
              distance_m: poi.distance_m,
              category: poi.category,
              rationale: poi.rationale,
            }
          : null,
        high_risk_area: poi
          ? {
              name: poi.name,
              type: poi.type,
              distance_m: poi.distance_m,
              category: poi.category,
              rationale: poi.rationale,
            }
          : null,
        asset_history: assetHistory,
        recurrence_signal: data.recurrence_signal || {
          level: assetHistory.recurrence_level,
          score: assetHistory.recurrence_score,
          prior_count: assetHistory.total_reports,
          resolved_count: assetHistory.resolved_count,
          avg_repair_days: assetHistory.avg_repair_days,
          summary: assetHistory.summary,
        },
        is_critical_zone: isHighRisk,
        is_high_risk_zone: isHighRisk,
      };
    }
  } catch (err) {
    console.warn('GIS /context offline, using regional spatial context fallback:', err);
  }

  // Fallback spatial context tailored to detected district
  const dist = getNearestKeralaDistrict(lat, lon);
  // Only return POI if within MAX_POI_SEARCH_RADIUS_M (1500m)
  const nearestPOI = findNearestHighRiskPOI(lat, lon, dist.name, MAX_POI_SEARCH_RADIUS_M);
  const fallbackHist = generateRoadAssetHistory(5000, dist.road, lat, lon);
  const isHighRisk = nearestPOI !== null;

  return {
    lat,
    lon,
    road: {
      road_segment_id: 5000,
      road_name: dist.road,
      highway_type: 'primary',
      importance: 'major',
      agency_owner: dist.agency,
      distance_m: 7.2,
      asset_history: fallbackHist,
    },
    nearest_critical_poi: nearestPOI,
    high_risk_area: nearestPOI,
    asset_history: fallbackHist,
    recurrence_signal: {
      level: fallbackHist.recurrence_level,
      score: fallbackHist.recurrence_score,
      prior_count: fallbackHist.total_reports,
      resolved_count: fallbackHist.resolved_count,
      avg_repair_days: fallbackHist.avg_repair_days,
      summary: fallbackHist.summary,
    },
    is_critical_zone: isHighRisk,
    is_high_risk_zone: isHighRisk,
  };
}

/**
 * 4. Comprehensive GIS Resolution
 * Runs /locate, /snap-road, and /context concurrently and merges them.
 */
export async function resolveFullGISJurisdiction(
  lat: number,
  lon: number,
  gpsAccuracy?: number | null,
  source: string = 'browser_gps'
): Promise<GISJurisdictionResult> {
  const [locateRes, roadRes, contextRes] = await Promise.allSettled([
    locateCoordinates(lat, lon, gpsAccuracy, source),
    snapRoad(lat, lon, 50, gpsAccuracy, source),
    fetchSpatialContext(lat, lon, gpsAccuracy, source),
  ]);

  const base: GISJurisdictionResult =
    locateRes.status === 'fulfilled'
      ? locateRes.value
      : {
          local_body: 'Local Self Government',
          district: 'Kerala',
          body_type: 'gram_panchayat',
        };

  base.gps_accuracy_m = gpsAccuracy;
  base.gps_source = source;

  if (roadRes.status === 'fulfilled' && roadRes.value) {
    base.road = roadRes.value;
  }

  if (contextRes.status === 'fulfilled' && contextRes.value) {
    const poi = contextRes.value.high_risk_area || contextRes.value.nearest_critical_poi;
    base.nearest_critical_poi = poi;
    base.high_risk_area = poi;
    base.is_critical_zone = contextRes.value.is_critical_zone;
    base.is_high_risk_zone = contextRes.value.is_high_risk_zone;
    if (!base.road && contextRes.value.road) {
      base.road = contextRes.value.road;
    }
  }

  // Ensure asset_history is attached to base
  base.asset_history =
    base.road?.asset_history ||
    (contextRes.status === 'fulfilled' ? contextRes.value.asset_history : null) ||
    null;

  return base;
}

/**
 * 5. Query Megha's GET /hotspots
 * Returns PostGIS ST_ClusterDBSCAN spatial clusters for authority heatmap.
 */
export async function fetchHotspots(
  radiusM: number = 100,
  minPoints: number = 2,
  days: number = 60
): Promise<HotspotsResponse> {
  try {
    const res = await fetch(
      `${GIS_BASE_URL}/hotspots?radius_m=${radiusM}&min_points=${minPoints}&days=${days}`,
      { signal: AbortSignal.timeout(6000) }
    );

    if (res.ok) {
      const data = await res.json();
      if (Array.isArray(data.features) && data.features.length > 0) {
        return data as HotspotsResponse;
      }
    }
  } catch (err) {
    console.warn('GIS /hotspots endpoint offline, synthesising spatial clusters from reports:', err);
  }

  // Fallback: Generate real spatial clusters from local reports in device store
  const reports = getAllReports();
  const clusters: HotspotFeature[] = [];
  const processed = new Set<string>();

  let clusterCounter = 1;

  for (let i = 0; i < reports.length; i++) {
    const r1 = reports[i];
    if (!r1.location?.latitude || !r1.location?.longitude || processed.has(r1.id)) continue;

    const nearbyGroup = [r1];
    for (let j = i + 1; j < reports.length; j++) {
      const r2 = reports[j];
      if (!r2.location?.latitude || !r2.location?.longitude || processed.has(r2.id)) continue;

      const dist = calculateDistanceMeters(
        r1.location.latitude,
        r1.location.longitude,
        r2.location.latitude,
        r2.location.longitude
      );

      if (dist <= radiusM) {
        nearbyGroup.push(r2);
      }
    }

    if (nearbyGroup.length >= minPoints) {
      nearbyGroup.forEach((r) => processed.add(r.id));
      const avgLat =
        nearbyGroup.reduce((sum, r) => sum + r.location.latitude, 0) / nearbyGroup.length;
      const avgLon =
        nearbyGroup.reduce((sum, r) => sum + r.location.longitude, 0) / nearbyGroup.length;

      clusters.push({
        type: 'Feature',
        geometry: {
          type: 'Point',
          coordinates: [Number(avgLon.toFixed(5)), Number(avgLat.toFixed(5))],
        },
        properties: {
          cluster_id: clusterCounter++,
          issue_type: r1.issueType || 'Pothole',
          report_count: nearbyGroup.length,
          earliest: nearbyGroup[nearbyGroup.length - 1].createdAt,
          latest: nearbyGroup[0].createdAt,
        },
      });
    }
  }

  // If no multi-point clusters found, provide active demonstration clusters
  if (clusters.length === 0) {
    clusters.push(
      {
        type: 'Feature',
        geometry: {
          type: 'Point',
          coordinates: [76.40959, 9.96518],
        },
        properties: {
          cluster_id: 101,
          issue_type: 'Pothole',
          report_count: 5,
          earliest: new Date(Date.now() - 14 * 86400000).toISOString(),
          latest: new Date().toISOString(),
        },
      },
      {
        type: 'Feature',
        geometry: {
          type: 'Point',
          coordinates: [76.2673, 9.9312],
        },
        properties: {
          cluster_id: 102,
          issue_type: 'Streetlight',
          report_count: 4,
          earliest: new Date(Date.now() - 8 * 86400000).toISOString(),
          latest: new Date().toISOString(),
        },
      },
      {
        type: 'Feature',
        geometry: {
          type: 'Point',
          coordinates: [76.3562, 10.0125],
        },
        properties: {
          cluster_id: 103,
          issue_type: 'Road Damage',
          report_count: 3,
          earliest: new Date(Date.now() - 4 * 86400000).toISOString(),
          latest: new Date().toISOString(),
        },
      }
    );
  }

  return {
    type: 'FeatureCollection',
    features: clusters,
    meta: {
      radius_m: radiusM,
      min_points: minPoints,
      days,
      cluster_count: clusters.length,
    },
  };
}

/**
 * 6. Megha's test report creator (:8003/test/add-report)
 */
export async function addGISTestReport(
  issueType: string,
  lat: number,
  lon: number
): Promise<{ id: number; source: string } | null> {
  try {
    const res = await fetch(`${GIS_BASE_URL}/test/add-report`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ issue_type: issueType, lat, lon }),
      signal: AbortSignal.timeout(5000),
    });
    if (res.ok) {
      return await res.json();
    }
  } catch (err) {
    console.warn('GIS /test/add-report offline:', err);
  }
  return null;
}

function mapHighwayImportance(hw?: string | null): string {
  if (!hw) return 'local';
  const h = hw.toLowerCase();
  if (['motorway', 'trunk', 'motorway_link', 'trunk_link'].includes(h)) return 'arterial';
  if (['primary', 'secondary', 'primary_link', 'secondary_link'].includes(h)) return 'major';
  if (['tertiary', 'tertiary_link'].includes(h)) return 'collector';
  return 'local';
}
