export type RoleName = 'OWNER' | 'ADMIN' | 'SUB-ADMIN' | 'USER'

export interface Profile {
  id: string
  full_name: string
  email: string
  role: RoleName
  suspended: boolean
}

export interface Division {
  id: string
  code: string
  name: string
  active: boolean
  display_sequence: number
}

export interface Student {
  id: string
  division_id: string
  student_id: string
  roll_number: number
  name: string
  admission_date: string
  active: boolean
  display_sequence: number
}

export interface AttendanceResult {
  total: number
  present: number
  absent: number
  percentage: number
  absentRollNumbers: number[]
  binary: number[]
  whatsappMessage: string
}
