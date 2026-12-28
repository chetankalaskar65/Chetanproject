import type { Student } from '../types'

export function studentsToCsv(students: Student[]): string {
  const escape = (value: string | number | boolean) => `"${String(value).replaceAll('"', '""')}"`
  const header = ['student_id', 'division_id', 'roll_number', 'name', 'admission_date', 'active', 'display_sequence']
  const rows = [...students]
    .sort((a, b) => a.display_sequence - b.display_sequence)
    .map((student) => [
      student.student_id,
      student.division_id,
      student.roll_number,
      student.name,
      student.admission_date,
      student.active,
      student.display_sequence,
    ].map(escape).join(','))
  return [header.join(','), ...rows].join('\n')
}
