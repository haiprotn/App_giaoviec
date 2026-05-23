export interface AuthTokens {
  access_token: string
  refresh_token: string
}

export interface WorkerInfo {
  id: string
  code: string
  daily_rate: number
}

export interface Me {
  id: string
  full_name: string
  phone: string
  role: 'admin' | 'manager' | 'staff'
  worker: WorkerInfo | null
}

export interface TaskProject {
  id: string
  code: string
  name: string
  address: string | null
  job_type: 'construction' | 'service'
}

export interface Task {
  id: string
  title: string
  description: string | null
  status: 'pending' | 'in_progress' | 'done' | 'cancelled'
  priority: 'low' | 'normal' | 'high'
  due_date: string | null
  notes: string | null
  project: TaskProject | null
}

export interface AttendanceRecord {
  id: string
  worker_id: string
  project_id: string
  work_date: string
  shift: string
  hours: number
  checkin_time: string | null
  checkout_time: string | null
  checkin_lat: number | null
  checkin_lng: number | null
  status: string
}

export interface PayrollItem {
  id: string
  project_id: string
  total_days: number
  gross_salary: number
  net_salary: number
  status: string
}

export interface SalaryInfo {
  month: number
  year: number
  worker_code: string
  daily_rate: number
  days_worked: number
  hours_worked: number
  gross_salary: number
  advance_paid: number
  net_salary: number
  payrolls: PayrollItem[]
}

export interface Material {
  id: string
  code: string
  name: string
  unit: string
  category: string | null
  unit_price: number
  stock_qty: number
}
