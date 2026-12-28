import { readFile } from 'node:fs/promises'
import { describe, expect, it } from 'vitest'
import { parseWorkbook } from './workbook'

describe('workbook import', () => {
  it('imports divisions and preserves roll/name sequence from attendance.xlsm', async () => {
    const file = await readFile('public/attendance.xlsm')
    const bytes = new Uint8Array(file)
    const data = await parseWorkbook(bytes.buffer, 'attendance.xlsm')
    expect(data.divisions.map((division) => division.code)).toEqual(['A', 'B', 'C', 'D', 'E', 'F'])
    expect(data.students.A).toHaveLength(61)
    expect(data.students.B).toHaveLength(60)
    expect(data.students.C).toHaveLength(56)
    expect(data.students.D).toHaveLength(58)
    expect(data.students.E).toHaveLength(48)
    expect(data.students.F).toHaveLength(82)
    expect(data.students.A[0].name).toBe('ABHAY HIRAMAN PUJDEKAR')
  })
})
