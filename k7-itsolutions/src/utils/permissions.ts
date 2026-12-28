import type { RoleName } from '../types'

export interface PermissionMap {
  manageStudents: boolean
  manageDivisions: boolean
  manageUsers: boolean
  takeAttendance: boolean
  correctAttendance: boolean
  viewHistory: boolean
  viewLogs: boolean
  manageBackups: boolean
  manageSettings: boolean
}

export function permissionsFor(role: RoleName): PermissionMap {
  if (role === 'OWNER') {
    return {
      manageStudents: true,
      manageDivisions: true,
      manageUsers: true,
      takeAttendance: true,
      correctAttendance: true,
      viewHistory: true,
      viewLogs: true,
      manageBackups: true,
      manageSettings: true,
    }
  }
  if (role === 'ADMIN') {
    return {
      manageStudents: true,
      manageDivisions: true,
      manageUsers: true,
      takeAttendance: true,
      correctAttendance: true,
      viewHistory: true,
      viewLogs: true,
      manageBackups: true,
      manageSettings: false,
    }
  }
  if (role === 'SUB-ADMIN') {
    return {
      manageStudents: true,
      manageDivisions: true,
      manageUsers: false,
      takeAttendance: true,
      correctAttendance: true,
      viewHistory: true,
      viewLogs: true,
      manageBackups: true,
      manageSettings: false,
    }
  }
  return {
    manageStudents: false,
    manageDivisions: false,
    manageUsers: false,
    takeAttendance: true,
    correctAttendance: false,
    viewHistory: true,
    viewLogs: false,
    manageBackups: false,
    manageSettings: false,
  }
}
