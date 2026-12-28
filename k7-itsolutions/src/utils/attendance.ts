import type { AttendanceResult, Student } from '../types'

export function parsePresentRollNumbers(input: string): number[] {
  if (!input.trim()) throw new Error('Enter present student roll numbers.')
  if (/[^0-9,\s]/.test(input)) throw new Error('Use only numbers and commas.')
  if (input.includes(',,')) throw new Error('Empty values are not allowed.')
  if (/,\s*$/.test(input)) throw new Error('Remove the trailing comma.')

  const rolls = input.split(',').map((value) => value.trim())
  if (rolls.some((value) => !value || !/^\d+$/.test(value))) {
    throw new Error('Malformed roll number input.')
  }

  const numbers = rolls.map(Number)
  if (numbers.some((number) => !Number.isSafeInteger(number) || number <= 0)) {
    throw new Error('Roll numbers must be positive integers.')
  }
  return numbers
}

export function generateAttendance(
  students: Student[],
  divisionCode: string,
  date: string,
  presentInput: string,
): AttendanceResult {
  const presentRolls = parsePresentRollNumbers(presentInput)
  const unique = new Set(presentRolls)
  if (unique.size !== presentRolls.length) throw new Error('Duplicate roll numbers are not allowed.')

  const knownRolls = new Set(students.map((student) => student.roll_number))
  const nonexistent = presentRolls.filter((roll) => !knownRolls.has(roll))
  if (nonexistent.length) {
    throw new Error(`Roll number(s) do not exist in this division: ${nonexistent.join(', ')}`)
  }

  const ordered = [...students].sort((a, b) => a.display_sequence - b.display_sequence)
  const binary = ordered.map((student) => unique.has(student.roll_number) ? 1 : 0)
  const absent = ordered.filter((student) => !unique.has(student.roll_number))
  const absentRollNumbers = absent.map((student) => student.roll_number)
  const present = ordered.length - absent.length
  const percentage = ordered.length === 0 ? 0 : Number(((present / ordered.length) * 100).toFixed(2))
  const absentNames = absent.map((student) => `${student.roll_number} - ${student.name}`).join('\n')
  const whatsappMessage =
    `Division: ${divisionCode}\nAttendance Date: ${date}\nAbsent Students:\n${absentNames || 'None'}`

  return {
    total: ordered.length,
    present,
    absent: absent.length,
    percentage,
    absentRollNumbers,
    binary,
    whatsappMessage,
  }
}

export async function copyText(text: string): Promise<void> {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text)
    return
  }

  const textarea = document.createElement('textarea')
  textarea.value = text
  textarea.style.position = 'fixed'
  textarea.style.opacity = '0'
  document.body.appendChild(textarea)
  textarea.select()
  const copied = document.execCommand('copy')
  textarea.remove()
  if (!copied) throw new Error('Clipboard copy failed.')
}
