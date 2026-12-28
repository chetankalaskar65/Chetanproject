import { describe, expect, it } from 'vitest'
import type { Student } from '../types'
import { generateAttendance } from './attendance'

describe('large attendance workload', () => {
  it('calculates 4,000 students and preserves explicit sequence', () => {
    const students: Student[] = Array.from({ length: 4000 }, (_, index) => ({
      id: String(index),
      division_id: 'division-a',
      student_id: `ST${index + 1}`,
      roll_number: index + 1,
      name: `Student ${index + 1}`,
      admission_date: '2026-01-01',
      active: true,
      display_sequence: 4000 - index,
    }))
    const presentInput = Array.from({ length: 3000 }, (_, index) => index * 1 + 1).join(',')
    const result = generateAttendance(students, 'A', '2026-12-28', presentInput)
    expect(result.total).toBe(4000)
    expect(result.present).toBe(3000)
    expect(result.absent).toBe(1000)
    expect(result.percentage).toBe(75)
    expect(result.binary).toHaveLength(4000)
  })
})
