import { useEffect, useMemo, useState } from 'react'
import { CalendarCheck, ClipboardList, GraduationCap, LogOut, Settings, ShieldCheck, Users } from 'lucide-react'
import { supabase, supabaseConfigured } from './services/supabase'
import type { Division, Profile, Student } from './types'
import { permissionsFor } from './utils/permissions'
import { copyText, generateAttendance } from './utils/attendance'
import { isWorkbookFile, loadDefaultWorkbook, parseWorkbook, saveWorkbook, type WorkbookData } from './services/workbook'

type Page = 'dashboard' | 'students' | 'attendance' | 'history' | 'logs' | 'backup' | 'settings'

function App() {
  const [profile, setProfile] = useState<Profile | null>(null)
  const [loading, setLoading] = useState(supabaseConfigured)
  const [error, setError] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [page, setPage] = useState<Page>('dashboard')

  useEffect(() => {
    if (!supabase) return
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) loadProfile(data.session.user.id)
      setLoading(false)
    })
    const { data } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session) loadProfile(session.user.id)
      else setProfile(null)
    })
    return () => data.subscription.unsubscribe()
  }, [])

  async function loadProfile(id: string) {
    if (!supabase) return
    const { data, error: profileError } = await supabase
      .from('profiles')
      .select('id,full_name,email,role,suspended')
      .eq('id', id)
      .maybeSingle()
    if (profileError) setError(profileError.message)
    else if (data?.suspended) setError('This account has been suspended.')
    else setProfile(data as Profile)
  }

  async function login(event: React.FormEvent) {
    event.preventDefault()
    setError('')
    setLoading(true)
    if (!supabase) {
      setError('Supabase environment variables are not configured.')
      setLoading(false)
      return
    }
    const { error: authError } = await supabase.auth.signInWithPassword({ email, password })
    if (authError) setError(authError.message)
    setLoading(false)
  }

  async function logout() {
    await supabase?.auth.signOut()
    setProfile(null)
    setPage('dashboard')
  }

  if (!supabaseConfigured) {
    return <WorkbookApp />
  }

  if (loading) return <main className="loading-screen"><div className="spinner" />Loading...</main>

  if (!profile) {
    return (
      <main className="auth-screen">
        <form className="auth-card" onSubmit={login}>
          <h1>K7 ITsolutions</h1>
          <p className="owner-name">Chetan Kalaskar</p>
          <label>Email
            <input type="email" value={email} onChange={(event) => setEmail(event.target.value)} required autoComplete="email" />
          </label>
          <label>Password
            <input type="password" value={password} onChange={(event) => setPassword(event.target.value)} required autoComplete="current-password" />
          </label>
          {error && <div className="error" role="alert">{error}</div>}
          <button type="submit" disabled={loading}>LOG IN</button>
          <button type="button" className="text-button" onClick={async () => {
            if (!email) return setError('Enter your email first.')
            const { error: resetError } = await supabase!.auth.resetPasswordForEmail(email)
            setError(resetError ? resetError.message : 'Password reset email sent.')
          }}>FORGOT PASSWORD</button>
        </form>
      </main>
    )
  }

  const permissions = permissionsFor(profile.role)
  return (
    <div className="app-shell">
      <header className="topbar">
        <div>
          <strong className="brand">K7 ITsolutions</strong>
          <span className="owner-name">Chetan Kalaskar</span>
        </div>
        <div className="profile-chip"><ShieldCheck size={16} /> {profile.role}</div>
      </header>
      <nav className="sidebar" aria-label="Main navigation">
        <NavButton icon={<CalendarCheck />} label="Dashboard" active={page === 'dashboard'} onClick={() => setPage('dashboard')} />
        {permissions.manageStudents && <NavButton icon={<Users />} label="Students" active={page === 'students'} onClick={() => setPage('students')} />}
        {permissions.takeAttendance && <NavButton icon={<ClipboardList />} label="Attendance" active={page === 'attendance'} onClick={() => setPage('attendance')} />}
        {permissions.viewHistory && <NavButton icon={<GraduationCap />} label="History" active={page === 'history'} onClick={() => setPage('history')} />}
        {permissions.viewLogs && <NavButton icon={<ShieldCheck />} label="Activity Logs" active={page === 'logs'} onClick={() => setPage('logs')} />}
        {permissions.manageBackups && <NavButton icon={<ClipboardList />} label="Backup" active={page === 'backup'} onClick={() => setPage('backup')} />}
        {permissions.manageSettings && <NavButton icon={<Settings />} label="Settings" active={page === 'settings'} onClick={() => setPage('settings')} />}
        <NavButton icon={<LogOut />} label="Logout" onClick={logout} />
      </nav>
      <main className="content">
        {page === 'dashboard' && <Dashboard permissions={permissions} setPage={setPage} />}
        {page === 'attendance' && <AttendancePage />}
        {page === 'students' && <StudentsPage />}
        {page === 'history' && <HistoryPage />}
        {page === 'logs' && <LogsPage />}
        {page === 'backup' && <BackupPage />}
        {page === 'settings' && <SettingsPage />}
      </main>
    </div>
  )

}

function WorkbookApp() {
  const [data, setData] = useState<WorkbookData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [page, setPage] = useState<'dashboard' | 'attendance' | 'students'>('dashboard')

  useEffect(() => {
    loadDefaultWorkbook()
      .then((loaded) => setData(loaded))
      .catch((caught) => setError(caught instanceof Error ? caught.message : 'The workbook could not be loaded.'))
      .finally(() => setLoading(false))
  }, [])

  async function importWorkbook(file: File) {
    setError('')
    if (!isWorkbookFile(file.name)) {
      setError('Choose an .xlsm or .xlsx workbook.')
      return
    }
    try {
      const next = await parseWorkbook(await file.arrayBuffer(), file.name)
      saveWorkbook(next)
      setData(next)
      setPage('attendance')
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'The workbook could not be imported.')
    }
  }

  if (loading) return <main className="loading-screen"><div className="spinner" />Loading workbook...</main>

  return (
    <div className="app-shell">
      <header className="topbar">
        <div>
          <strong className="brand">K7 ITsolutions</strong>
          <span className="owner-name">Chetan Kalaskar</span>
        </div>
        <label className="import-button">
          Import workbook
          <input type="file" accept=".xlsm,.xlsx" onChange={(event) => event.target.files?.[0] && void importWorkbook(event.target.files[0])} />
        </label>
      </header>
      <nav className="sidebar" aria-label="Workbook navigation">
        <NavButton icon={<CalendarCheck />} label="Dashboard" active={page === 'dashboard'} onClick={() => setPage('dashboard')} />
        <NavButton icon={<ClipboardList />} label="Attendance" active={page === 'attendance'} onClick={() => setPage('attendance')} />
        <NavButton icon={<Users />} label="Students" active={page === 'students'} onClick={() => setPage('students')} />
      </nav>
      <main className="content">
        {error && <div className="error" role="alert">{error}</div>}
        {!data && <div className="error" role="alert">No workbook is loaded. Import an attendance.xlsm file.</div>}
        {data && page === 'dashboard' && <WorkbookDashboard data={data} setPage={setPage} />}
        {data && page === 'attendance' && <WorkbookAttendance data={data} />}
        {data && page === 'students' && <WorkbookStudents data={data} />}
      </main>
    </div>
  )
}

function WorkbookDashboard({ data, setPage }: { data: WorkbookData; setPage: (page: 'dashboard' | 'attendance' | 'students') => void }) {
  return (
    <section>
      <div className="page-heading">
        <div><p className="eyebrow">Offline workbook mode</p><h1>College Management</h1></div>
        <span className="connection">LOCAL</span>
      </div>
      <p>Source: <strong>{data.sourceName}</strong></p>
      <div className="division-grid">
        {data.divisions.map((division) => (
          <article className="stat-card" key={division.id}>
            <strong>{division.code}</strong>
            <span>{division.name}</span>
            <b>{data.students[division.code]?.length ?? 0} students</b>
          </article>
        ))}
      </div>
      <div className="action-grid">
        <button onClick={() => setPage('attendance')}><ClipboardList />Attendance</button>
        <button onClick={() => setPage('students')}><Users />Students</button>
      </div>
    </section>
  )
}

function WorkbookAttendance({ data }: { data: WorkbookData }) {
  const [divisionCode, setDivisionCode] = useState(data.divisions[0]?.code ?? '')
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10))
  const [presentInput, setPresentInput] = useState('')
  const [result, setResult] = useState<ReturnType<typeof generateAttendance> | null>(null)
  const [error, setError] = useState('')
  const [copyStatus, setCopyStatus] = useState('')
  const division = data.divisions.find((item) => item.code === divisionCode)
  const students = data.students[divisionCode] ?? []

  function generate() {
    setError('')
    setCopyStatus('')
    if (!division) return setError('Select a division.')
    if (!date) return setError('Select an attendance date.')
    try {
      setResult(generateAttendance(students, divisionCode, date, presentInput))
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Invalid attendance input.')
    }
  }

  async function copy(label: string, text: string) {
    try {
      await copyText(text)
      setCopyStatus(`${label} copied successfully.`)
    } catch {
      setCopyStatus(`Unable to copy ${label}.`)
    }
  }

  return (
    <section>
      <div className="page-heading"><div><p className="eyebrow">Attendance</p><h1>Record Attendance</h1></div></div>
      <div className="form-grid">
        <label>Division
          <select value={divisionCode} onChange={(event) => setDivisionCode(event.target.value)}>
            {data.divisions.map((item) => <option key={item.code} value={item.code}>{item.code} - {item.name}</option>)}
          </select>
        </label>
        <label>Attendance Date
          <input type="date" value={date} onChange={(event) => setDate(event.target.value)} />
        </label>
      </div>
      <label className="full-label">Enter Present Students&apos; Roll Numbers
        <input value={presentInput} onChange={(event) => setPresentInput(event.target.value)} placeholder="1,2,3,5,7,10,12" />
      </label>
      {error && <div className="error" role="alert">{error}</div>}
      {copyStatus && <div className="success" role="status">{copyStatus}</div>}
      <button onClick={generate}>GENERATE ATTENDANCE</button>
      {result && (
        <>
          <div className="metric-grid">
            <article><span>Total</span><strong>{result.total}</strong></article>
            <article><span>Present</span><strong>{result.present}</strong></article>
            <article><span>Absent</span><strong>{result.absent}</strong></article>
            <article><span>Percentage</span><strong>{result.percentage}%</strong></article>
          </div>
          <Output title="OUTPUT 1 – ABSENT ROLL NUMBERS" value={result.absentRollNumbers.join(',') || 'None'} onCopy={() => void copy('Absent roll numbers', result.absentRollNumbers.join(',') || 'None')} />
          <Output title="OUTPUT 2 – BINARY ATTENDANCE" value={result.binary.join('\n')} onCopy={() => void copy('Binary attendance', result.binary.join('\n'))} />
          <Output title="OUTPUT 3 – WHATSAPP PARENT MESSAGE" value={result.whatsappMessage} onCopy={() => void copy('WhatsApp message', result.whatsappMessage)} />
        </>
      )}
    </section>
  )
}

function WorkbookStudents({ data }: { data: WorkbookData }) {
  const [divisionCode, setDivisionCode] = useState(data.divisions[0]?.code ?? '')
  const [search, setSearch] = useState('')
  const rows = (data.students[divisionCode] ?? []).filter((row) =>
    row.name.toLowerCase().includes(search.toLowerCase()) || String(row.roll_number).includes(search)
  )
  return (
    <section>
      <div className="page-heading"><div><p className="eyebrow">Workbook Students</p><h1>Students</h1></div></div>
      <div className="form-grid">
        <label>Division
          <select value={divisionCode} onChange={(event) => setDivisionCode(event.target.value)}>
            {data.divisions.map((item) => <option key={item.code} value={item.code}>{item.code} - {item.name}</option>)}
          </select>
        </label>
        <label>Search
          <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Roll number or name" />
        </label>
      </div>
      <div className="table-wrap"><table><thead><tr><th>Sequence</th><th>Roll</th><th>Name</th></tr></thead>
        <tbody>{rows.map((row) => <tr key={row.id}><td>{row.display_sequence}</td><td>{row.roll_number}</td><td>{row.name}</td></tr>)}</tbody>
      </table></div>
    </section>
  )
}

function NavButton({ icon, label, active, onClick }: { icon: React.ReactNode; label: string; active?: boolean; onClick: () => void }) {
  return (
    <button type="button" className={`nav-button ${active ? 'active' : ''}`} onClick={onClick}>
      {icon}<span>{label}</span>
    </button>
  )
}

function Dashboard({ permissions, setPage }: { permissions: ReturnType<typeof permissionsFor>; setPage: (page: Page) => void }) {
  const [divisions, setDivisions] = useState<Division[]>([])
  const [counts, setCounts] = useState<Record<string, number>>({})
  const [connection, setConnection] = useState<'connecting' | 'connected' | 'offline'>('connecting')

  useEffect(() => {
    const client = supabase
    if (!client) return
    setConnection(navigator.onLine ? 'connected' : 'offline')
    Promise.all([
      client.from('divisions').select('id,code,name,active,display_sequence').order('display_sequence'),
      client.from('students').select('division_id').eq('active', true),
    ]).then(([divisionResult, studentResult]) => {
      if (divisionResult.data) setDivisions(divisionResult.data as Division[])
      const nextCounts: Record<string, number> = {}
      for (const row of studentResult.data ?? []) {
        nextCounts[row.division_id] = (nextCounts[row.division_id] ?? 0) + 1
      }
      setCounts(nextCounts)
    })
    const channel = client.channel('dashboard-live')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'students' }, () => window.location.reload())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'divisions' }, () => window.location.reload())
      .subscribe((status) => setConnection(status === 'SUBSCRIBED' ? 'connected' : 'connecting'))
    const online = () => setConnection('connected')
    const offline = () => setConnection('offline')
    window.addEventListener('online', online)
    window.addEventListener('offline', offline)
    return () => {
      client.removeChannel(channel)
      window.removeEventListener('online', online)
      window.removeEventListener('offline', offline)
    }
  }, [])

  return (
    <section>
      <div className="page-heading">
        <div><p className="eyebrow">Dashboard</p><h1>College Management</h1></div>
        <span className={`connection ${connection}`}>{connection.toUpperCase()}</span>
      </div>
      <div className="division-grid">
        {divisions.map((division) => (
          <article className="stat-card" key={division.id}>
            <strong>{division.code}</strong>
            <span>{division.name}</span>
            <b>{counts[division.id] ?? 0} students</b>
          </article>
        ))}
      </div>
      <div className="action-grid">
        {permissions.manageStudents && <button onClick={() => setPage('students')}><Users />Student Management</button>}
        {permissions.takeAttendance && <button onClick={() => setPage('attendance')}><ClipboardList />Attendance</button>}
        {permissions.viewHistory && <button onClick={() => setPage('history')}><CalendarCheck />Attendance History</button>}
        {permissions.manageBackups && <button onClick={() => setPage('backup')}><Settings />Backup and Restore</button>}
      </div>
    </section>
  )
}

function AttendancePage() {
  const [divisions, setDivisions] = useState<Division[]>([])
  const [divisionId, setDivisionId] = useState('')
  const [students, setStudents] = useState<Student[]>([])
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10))
  const [presentInput, setPresentInput] = useState('')
  const [result, setResult] = useState<ReturnType<typeof generateAttendance> | null>(null)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [copyStatus, setCopyStatus] = useState('')

  useEffect(() => {
    supabase?.from('divisions').select('id,code,name,active,display_sequence').eq('active', true).order('display_sequence')
      .then(({ data }) => setDivisions((data ?? []) as Division[]))
  }, [])

  useEffect(() => {
    if (!divisionId) return setStudents([])
    supabase?.from('students').select('id,division_id,student_id,roll_number,name,admission_date,active,display_sequence')
      .eq('division_id', divisionId).eq('active', true).order('display_sequence')
      .then(({ data }) => setStudents((data ?? []) as Student[]))
  }, [divisionId])

  const division = divisions.find((item) => item.id === divisionId)

  function generate() {
    setError('')
    setCopyStatus('')
    if (!division) return setError('Select a division.')
    if (!date) return setError('Select an attendance date.')
    try {
      setResult(generateAttendance(students, division.code, date, presentInput))
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Invalid attendance input.')
    }
  }

  async function copy(label: string, text: string) {
    try {
      await copyText(text)
      setCopyStatus(`${label} copied successfully.`)
    } catch {
      setCopyStatus(`Unable to copy ${label}.`)
    }
  }

  async function save() {
    if (!division || !result || !supabase) return
    setSaving(true)
    setError('')
    const { data: sessionRow, error: sessionError } = await supabase
      .from('attendance_sessions')
      .insert({
        division_id: division.id,
        attendance_date: date,
        recorded_by: (await supabase.auth.getUser()).data.user?.id,
        total_students: result.total,
        present_students: result.present,
        absent_students: result.absent,
        attendance_percentage: result.percentage,
      })
      .select('id')
      .single()
    if (sessionError) {
      setError(sessionError.message)
      setSaving(false)
      return
    }
    const presentRolls = new Set(parsePresentRollNumbers(presentInput))
    const records = [...students].sort((a, b) => a.display_sequence - b.display_sequence).map((student) => ({
      session_id: sessionRow.id,
      student_id: student.id,
      snapshot_student_id: student.student_id,
      snapshot_roll_number: student.roll_number,
      snapshot_name: student.name,
      snapshot_display_sequence: student.display_sequence,
      status: presentRolls.has(student.roll_number) ? 'PRESENT' : 'ABSENT',
    }))
    const { error: recordsError } = await supabase.from('attendance_records').insert(records)
    setError(recordsError?.message ?? '')
    setSaving(false)
  }

  return (
    <section>
      <div className="page-heading"><div><p className="eyebrow">Attendance</p><h1>Record Attendance</h1></div></div>
      <div className="form-grid">
        <label>Division
          <select value={divisionId} onChange={(event) => setDivisionId(event.target.value)}>
            <option value="">Select division</option>
            {divisions.map((item) => <option key={item.id} value={item.id}>{item.code} - {item.name}</option>)}
          </select>
        </label>
        <label>Attendance Date
          <input type="date" value={date} onChange={(event) => setDate(event.target.value)} required />
        </label>
      </div>
      <label className="full-label">Enter Present Students&apos; Roll Numbers
        <input value={presentInput} onChange={(event) => setPresentInput(event.target.value)} placeholder="1,2,3,5,7,10,12" />
      </label>
      {error && <div className="error" role="alert">{error}</div>}
      {copyStatus && <div className="success" role="status">{copyStatus}</div>}
      <button onClick={generate}>GENERATE ATTENDANCE</button>
      {result && (
        <>
          <div className="metric-grid">
            <article><span>Total</span><strong>{result.total}</strong></article>
            <article><span>Present</span><strong>{result.present}</strong></article>
            <article><span>Absent</span><strong>{result.absent}</strong></article>
            <article><span>Percentage</span><strong>{result.percentage}%</strong></article>
          </div>
          <Output title="OUTPUT 1 – ABSENT ROLL NUMBERS" value={result.absentRollNumbers.join(',') || 'None'} onCopy={() => copy('Absent roll numbers', result.absentRollNumbers.join(',') || 'None')} />
          <Output title="OUTPUT 2 – BINARY ATTENDANCE" value={result.binary.join('\n')} onCopy={() => copy('Binary attendance', result.binary.join('\n'))} />
          <Output title="OUTPUT 3 – WHATSAPP PARENT MESSAGE" value={result.whatsappMessage} onCopy={() => copy('WhatsApp message', result.whatsappMessage)} />
          <button className="primary" disabled={saving} onClick={save}>{saving ? 'SAVING...' : 'SAVE ATTENDANCE'}</button>
        </>
      )}
    </section>
  )
}

function parsePresentRollNumbers(input: string) {
  return input.split(',').map((value) => Number(value.trim()))
}

function Output({ title, value, onCopy }: { title: string; value: string; onCopy: () => void }) {
  return (
    <article className="output-card">
      <h2>{title}</h2>
      <pre>{value}</pre>
      <button type="button" onClick={onCopy}>COPY</button>
    </article>
  )
}

function StudentsPage() {
  const [rows, setRows] = useState<Student[]>([])
  const [search, setSearch] = useState('')
  useEffect(() => {
    supabase?.from('students').select('id,division_id,student_id,roll_number,name,admission_date,active,display_sequence')
      .order('display_sequence').limit(500).then(({ data }) => setRows((data ?? []) as Student[]))
  }, [])
  const filtered = useMemo(() => rows.filter((row) =>
    row.name.toLowerCase().includes(search.toLowerCase()) || String(row.roll_number).includes(search)
  ), [rows, search])
  return (
    <section>
      <div className="page-heading"><div><p className="eyebrow">Student Management</p><h1>Students</h1></div></div>
      <label className="full-label">Search by roll number or name
        <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search students" />
      </label>
      <div className="table-wrap"><table><thead><tr><th>Sequence</th><th>Roll</th><th>Name</th><th>Student ID</th><th>Status</th></tr></thead>
        <tbody>{filtered.map((row) => <tr key={row.id}><td>{row.display_sequence}</td><td>{row.roll_number}</td><td>{row.name}</td><td>{row.student_id}</td><td>{row.active ? 'Active' : 'Inactive'}</td></tr>)}</tbody>
      </table></div>
    </section>
  )
}

function HistoryPage() {
  const [rows, setRows] = useState<Array<{ id: string; attendance_date: string; total_students: number; present_students: number; absent_students: number; attendance_percentage: number }>>([])
  useEffect(() => {
    supabase?.from('attendance_sessions').select('id,attendance_date,total_students,present_students,absent_students,attendance_percentage')
      .order('attendance_date', { ascending: false }).limit(100).then(({ data }) => setRows(data ?? []))
  }, [])
  return <section><div className="page-heading"><div><p className="eyebrow">History</p><h1>Attendance History</h1></div></div>
    <div className="table-wrap"><table><thead><tr><th>Date</th><th>Total</th><th>Present</th><th>Absent</th><th>Percentage</th></tr></thead>
      <tbody>{rows.map((row) => <tr key={row.id}><td>{row.attendance_date}</td><td>{row.total_students}</td><td>{row.present_students}</td><td>{row.absent_students}</td><td>{row.attendance_percentage}%</td></tr>)}</tbody>
    </table></div></section>
}

function LogsPage() {
  const [rows, setRows] = useState<Array<{ id: string; actor_name: string | null; actor_email: string | null; action: string; entity_type: string; created_at: string; description: string | null }>>([])
  useEffect(() => {
    supabase?.from('activity_logs').select('id,actor_name,actor_email,action,entity_type,created_at,description')
      .order('created_at', { ascending: false }).limit(100).then(({ data }) => setRows(data ?? []))
  }, [])
  return <section><div className="page-heading"><div><p className="eyebrow">Audit</p><h1>Activity Logs</h1></div></div>
    <div className="table-wrap"><table><thead><tr><th>Time</th><th>Actor</th><th>Action</th><th>Entity</th><th>Description</th></tr></thead>
      <tbody>{rows.map((row) => <tr key={row.id}><td>{new Date(row.created_at).toLocaleString()}</td><td>{row.actor_name || row.actor_email || 'Unknown'}</td><td>{row.action}</td><td>{row.entity_type}</td><td>{row.description}</td></tr>)}</tbody>
    </table></div></section>
}

function BackupPage() {
  const [status, setStatus] = useState('')
  async function createBackup() {
    if (!supabase) return
    const tables = ['profiles','roles','divisions','students','user_divisions','role_permissions','attendance_sessions','attendance_records','activity_logs','backup_history','system_settings']
    const payload: Record<string, unknown[]> = {}
    for (const table of tables) {
      const { data, error } = await supabase.from(table).select('*')
      if (error) return setStatus(`Backup failed: ${error.message}`)
      payload[table] = data ?? []
    }
    const blob = new Blob([JSON.stringify({ createdAt: new Date().toISOString(), tables: payload }, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = `k7-backup-${new Date().toISOString().replace(/[:.]/g,'-')}.json`
    document.body.appendChild(anchor)
    anchor.click()
    anchor.remove()
    URL.revokeObjectURL(url)
    setStatus('Backup file created and download initiated. Browser/download storage verification is required on the device.')
  }
  return <section><div className="page-heading"><div><p className="eyebrow">Local Backup</p><h1>Backup and Restore</h1></div></div>
    <p>Backups are local JSON exports. Restore and integrity verification require a verified backup file and an authorized database restore workflow.</p>
    <button onClick={createBackup}>CREATE LOCAL BACKUP</button>
    {status && <div className="success" role="status">{status}</div>}</section>
}

function SettingsPage() {
  return <section><div className="page-heading"><div><p className="eyebrow">Owner</p><h1>System Settings</h1></div></div>
    <p>Configure system settings through the owner-protected Supabase RPC and database policies. This page requires owner-specific server actions for production changes.</p></section>
}

export default App
