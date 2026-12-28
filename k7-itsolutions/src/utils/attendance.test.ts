import { describe, expect, it } from 'vitest'
import type { Student } from '../types'
import { generateAttendance, parsePresentRollNumbers } from './attendance'

const students: Student[] = [
  { id: '1', division_id: 'd', student_id: 'S1', roll_number: 1, name: 'Asha', admission_date: '2026-01-01', active: true, display_sequence: 2 },
  { id: '2', division_id: 'd', student_id: 'S2', roll_number: 2, name: 'Balu', admission_date: '2026-01-01', active: true, display_sequence: 1 },
  { id: '3', division_id: 'd', student_id: 'S3', roll_number: 3, name: 'Chetan', admission_date: '2026-01-01', active: true, display_sequence: 3 },
]

describe('attendance calculations', () => {
  it('rejects malformed, empty and duplicate input', () => {
    expect(() => parsePresentRollNumbers('')).toThrow()
    expect(() => parsePresentRollNumbers('1,,2')).toThrow()
    expect(() => parsePresentRollNumbers('1,x')).toThrow()
  })

  it('preserves configured student sequence and calculates outputs', () => {
    const result = generateAttendance(students, 'A', '2026-12-28', '1,3')
    expect(result.total).toBe(3)
    expect(result.present).toBe(2)
    expect(result.absent).toBe(1)
    expect(result.percentage).toBe(66.67)
    expect(result.binary).toEqual([0, 1, 1])
    expect(result.absentRollNumbers).toEqual([2])
    expect(result.whatsappMessage).toContain('Division: A')
    expect(result.whatsappMessage).toContain('2 - Balu')
  })

  it('rejects nonexistent and duplicate roll numbers', () => {
    expect(() => generateAttendance(students, 'A', '2026-12-28', '99')).toThrow(/do not exist/)
    expect(() => generateAttendance(students, 'A', '2026-12-28', '1,1')).toThrow(/Duplicate/)
  })
})
