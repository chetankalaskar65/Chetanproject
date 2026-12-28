# Database Schema

Core tables:
- `profiles`: authentication-linked users and assigned role
- `roles`: four application roles
- `divisions`: dynamically managed divisions
- `students`: roll number, sequence and active state
- `user_divisions`: division assignments
- `role_permissions`: granular permission flags
- `attendance_sessions`: one session per division and date
- `attendance_records`: historical identity snapshots
- `activity_logs`: append-only audit records
- `backup_history`: backup and restore operations
- `system_settings`: owner-managed settings

The migration creates UUID keys, constraints, indexes, RLS policies and permission helpers.
