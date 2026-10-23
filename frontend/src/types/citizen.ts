export interface CitizenUser {
  id: string;
  name: string;
  phone: string;
  email?: string;
  district: string;
  localBody?: string;
  ward?: string;
  verified: boolean;
  joinedAt: string;
  avatarColor: string;
  initials: string;
}

export const DEMO_CITIZENS: CitizenUser[] = [
  {
    id: 'cit-01',
    name: 'Aishwarya S.',
    phone: '+91 98470 12345',
    email: 'aishwarya.s@gmail.com',
    district: 'Ernakulam',
    localBody: 'Vadavukode-Puthencruz Grama Panchayat',
    ward: 'Ward 04 (Pannikuzhy)',
    verified: true,
    joinedAt: '2026-08-14T09:30:00.000Z',
    avatarColor: '#10B981',
    initials: 'AS',
  },
  {
    id: 'cit-02',
    name: 'Rahul Menon',
    phone: '+91 94471 56789',
    email: 'rahul.menon@kerala.net',
    district: 'Thiruvananthapuram',
    localBody: 'Thiruvananthapuram Municipal Corporation',
    ward: 'Ward 12 (Pattom)',
    verified: true,
    joinedAt: '2026-09-02T11:20:00.000Z',
    avatarColor: '#3B82F6',
    initials: 'RM',
  },
  {
    id: 'cit-03',
    name: 'Devika Krishnan',
    phone: '+91 98950 99881',
    email: 'devika.k@outlook.com',
    district: 'Kozhikode',
    localBody: 'Kozhikode Municipal Corporation',
    ward: 'Ward 28 (Beach Ward)',
    verified: true,
    joinedAt: '2026-09-18T14:15:00.000Z',
    avatarColor: '#8B5CF6',
    initials: 'DK',
  },
];
