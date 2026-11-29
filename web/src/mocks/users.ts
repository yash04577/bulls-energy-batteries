import type { Address, User } from '@store/shared'
import { addressId, daysAgo, userId } from './ids'

/**
 * 15 mock users, including the two accounts the mock auth service accepts:
 *
 * - `user@test.com`  → role `user`
 * - `admin@test.com` → role `admin`
 *
 * Any password works in Phase 1. There are no password hashes here, because
 * the real API never returns them either (CLAUDE.md section 7).
 */

type AddressSeed = {
  label?: string
  fullName: string
  phone: string
  line1: string
  line2?: string
  city: string
  state: string
  pincode: string
  isDefault?: boolean
}

type UserSeed = {
  name: string
  email: string
  role?: 'user' | 'admin'
  phone?: string
  addresses?: AddressSeed[]
}

const SEEDS: UserSeed[] = [
  {
    name: 'Store Admin',
    email: 'admin@test.com',
    role: 'admin',
    phone: '9810000001',
  },
  {
    name: 'Test Customer',
    email: 'user@test.com',
    phone: '9810000002',
    addresses: [
      {
        label: 'Home',
        fullName: 'Test Customer',
        phone: '9810000002',
        line1: '42 Residency Road',
        line2: 'Apartment 3B',
        city: 'Bengaluru',
        state: 'Karnataka',
        pincode: '560025',
        isDefault: true,
      },
      {
        label: 'Office',
        fullName: 'Test Customer',
        phone: '9810000002',
        line1: 'Tower B, Prestige Tech Park',
        city: 'Bengaluru',
        state: 'Karnataka',
        pincode: '560103',
      },
    ],
  },
  {
    name: 'Aditi Sharma',
    email: 'aditi.sharma@example.com',
    phone: '9820100045',
    addresses: [
      {
        label: 'Home',
        fullName: 'Aditi Sharma',
        phone: '9820100045',
        line1: '12 Carter Road',
        city: 'Mumbai',
        state: 'Maharashtra',
        pincode: '400050',
        isDefault: true,
      },
    ],
  },
  {
    name: 'Rohan Mehta',
    email: 'rohan.mehta@example.com',
    phone: '9833201178',
    addresses: [
      {
        fullName: 'Rohan Mehta',
        phone: '9833201178',
        line1: 'C-204, Sunrise Enclave',
        line2: 'Sector 62',
        city: 'Noida',
        state: 'Uttar Pradesh',
        pincode: '201309',
        isDefault: true,
      },
    ],
  },
  {
    name: 'Priya Nair',
    email: 'priya.nair@example.com',
    phone: '9847551209',
    addresses: [
      {
        label: 'Home',
        fullName: 'Priya Nair',
        phone: '9847551209',
        line1: '7 Marine Drive',
        city: 'Kochi',
        state: 'Kerala',
        pincode: '682031',
        isDefault: true,
      },
    ],
  },
  {
    name: 'Vikram Singh',
    email: 'vikram.singh@example.com',
    phone: '9811223344',
    addresses: [
      {
        fullName: 'Vikram Singh',
        phone: '9811223344',
        line1: 'H-18 Greater Kailash II',
        city: 'New Delhi',
        state: 'Delhi',
        pincode: '110048',
        isDefault: true,
      },
    ],
  },
  {
    name: 'Ananya Iyer',
    email: 'ananya.iyer@example.com',
    phone: '9789012345',
    addresses: [
      {
        label: 'Home',
        fullName: 'Ananya Iyer',
        phone: '9789012345',
        line1: '31 Besant Nagar 2nd Avenue',
        city: 'Chennai',
        state: 'Tamil Nadu',
        pincode: '600090',
        isDefault: true,
      },
    ],
  },
  {
    name: 'Imran Qureshi',
    email: 'imran.qureshi@example.com',
    phone: '9701234567',
    addresses: [
      {
        fullName: 'Imran Qureshi',
        phone: '9701234567',
        line1: '8-2-120 Road No. 2, Banjara Hills',
        city: 'Hyderabad',
        state: 'Telangana',
        pincode: '500034',
        isDefault: true,
      },
    ],
  },
  {
    name: 'Sneha Deshpande',
    email: 'sneha.deshpande@example.com',
    phone: '9922334455',
    addresses: [
      {
        label: 'Home',
        fullName: 'Sneha Deshpande',
        phone: '9922334455',
        line1: '404 Koregaon Park Annexe',
        city: 'Pune',
        state: 'Maharashtra',
        pincode: '411001',
        isDefault: true,
      },
    ],
  },
  {
    name: 'Arjun Reddy',
    email: 'arjun.reddy@example.com',
    phone: '9966778899',
  },
  {
    name: 'Meera Joshi',
    email: 'meera.joshi@example.com',
    phone: '9879012345',
    addresses: [
      {
        fullName: 'Meera Joshi',
        phone: '9879012345',
        line1: '15 Satellite Road',
        city: 'Ahmedabad',
        state: 'Gujarat',
        pincode: '380015',
        isDefault: true,
      },
    ],
  },
  {
    name: 'Kabir Bose',
    email: 'kabir.bose@example.com',
    phone: '9830445566',
    addresses: [
      {
        label: 'Home',
        fullName: 'Kabir Bose',
        phone: '9830445566',
        line1: '22/1 Ballygunge Place',
        city: 'Kolkata',
        state: 'West Bengal',
        pincode: '700019',
        isDefault: true,
      },
    ],
  },
  {
    name: 'Tanvi Kulkarni',
    email: 'tanvi.kulkarni@example.com',
    phone: '9900112233',
  },
  {
    name: 'Harpreet Gill',
    email: 'harpreet.gill@example.com',
    phone: '9814567890',
    addresses: [
      {
        fullName: 'Harpreet Gill',
        phone: '9814567890',
        line1: '560 Model Town',
        city: 'Ludhiana',
        state: 'Punjab',
        pincode: '141002',
        isDefault: true,
      },
    ],
  },
  {
    name: 'Nikhil Verma',
    email: 'nikhil.verma@example.com',
    phone: '9752310987',
  },
]

let addressCounter = 0

function toAddress(seed: AddressSeed): Address {
  addressCounter += 1
  return {
    id: addressId(addressCounter),
    ...(seed.label === undefined ? {} : { label: seed.label }),
    fullName: seed.fullName,
    phone: seed.phone,
    line1: seed.line1,
    ...(seed.line2 === undefined ? {} : { line2: seed.line2 }),
    city: seed.city,
    state: seed.state,
    pincode: seed.pincode,
    country: 'India',
    isDefault: seed.isDefault ?? false,
  }
}

export const mockUsers: User[] = SEEDS.map((seed, i) => ({
  id: userId(i + 1),
  name: seed.name,
  email: seed.email,
  role: seed.role ?? 'user',
  ...(seed.phone === undefined ? {} : { phone: seed.phone }),
  addresses: (seed.addresses ?? []).map(toAddress),
  createdAt: daysAgo(200 - i * 7),
}))

export const mockUsersById = new Map(mockUsers.map((u) => [u.id, u]))
export const mockUsersByEmail = new Map(mockUsers.map((u) => [u.email, u]))

/** The two accounts the mock auth service signs in. Any password is accepted. */
export const MOCK_CUSTOMER_EMAIL = 'user@test.com'
export const MOCK_ADMIN_EMAIL = 'admin@test.com'
