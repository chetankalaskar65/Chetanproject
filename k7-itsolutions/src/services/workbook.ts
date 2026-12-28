import * as XLSX from 'xlsx'
import type { Division, Student } from '../types'

export interface WorkbookData {
  divisions: Division[]
  students: Record<string, Student[]>
  sourceName: string
}

const STORAGE_KEY = 'k7-attendance-workbook-v1'

export function isWorkbookFile(fileName: string): boolean {
  return /\.xlsx?m$/i.test(fileName)
}

export async function parseWorkbook(buffer: ArrayBuffer, sourceName: string): Promise<WorkbookData> {
  const workbook = XLSX.read(buffer, { type: 'array', cellFormula: false })
  const divisions: Division[] = []
  const students: Record<string, Student[]> = {}

  for (const code of ['A', 'B', 'C', 'D', 'E', 'F']) {
    const sheet = workbook.Sheets[code]
    if (!sheet) continue

    const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
      header: 1,
      defval: null,
      blankrows: false,
    })
    const parsed: Student[] = []

    for (let index = 1; index < rows.length; index += 1) {
      const row = rows[index]
      const rollValue = row?.[0]
      const name = row?.[1]
      const rollNumber = typeof rollValue === 'number'
        ? rollValue
        : Number(String(rollValue ?? '').trim())

      if (!Number.isSafeInteger(rollNumber) || rollNumber <= 0 || typeof name !== 'string' || !name.trim()) continue
      parsed.push({
        id: `${code}-${rollNumber}`,
        division_id: code,
        student_id: `${code}-${rollNumber}`,
        roll_number: rollNumber,
        name: name.trim(),
        admission_date: '',
        active: true,
        display_sequence: index,
      })
    }

    divisions.push({
      id: code,
      code,
      name: code === 'D' || code === 'E' || code === 'F'
        ? `Division ${code} – Engineering Mechanics`
        : `Division ${code} – Basic Civil Engineering`,
      active: true,
      display_sequence: code.charCodeAt(0) - 64,
    })
    students[code] = parsed
  }

  if (divisions.length === 0) {
    throw new Error('No A–F division sheets were found in this workbook.')
  }
  return { divisions, students, sourceName }
}

export async function loadDefaultWorkbook(): Promise<WorkbookData | null> {
  const stored = localStorage.getItem(STORAGE_KEY)
  if (stored) {
    try {
      return JSON.parse(stored) as WorkbookData
    } catch {
      localStorage.removeItem(STORAGE_KEY)
    }
  }

  const response = await fetch('/attendance.xlsm')
  if (!response.ok) return null
  const data = await parseWorkbook(await response.arrayBuffer(), 'attendance.xlsm')
  saveWorkbook(data)
  return data
}

export function saveWorkbook(data: WorkbookData): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
}
