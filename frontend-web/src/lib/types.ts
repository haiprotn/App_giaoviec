export interface Customer {
  id: string
  code: string
  full_name: string
  phone: string | null
  email: string | null
  address: string | null
  tax_code: string | null
  notes: string | null
  is_active: boolean
  created_at: string
}

export interface ProjectCategory {
  id: string
  name: string
  job_type: 'construction' | 'service'
  color: string
  description: string | null
  is_active: boolean
}

export interface TaskComment {
  id: string
  task_id: string
  user_id: string
  user_name: string | null
  content: string
  created_at: string
}

export interface User {
  id: string
  full_name: string
  phone: string
  email: string | null
  role: 'admin' | 'manager' | 'staff'
  is_active: boolean
  created_at: string
}

export interface Worker {
  id: string
  code: string
  full_name: string
  phone: string
  worker_type: 'fulltime' | 'parttime' | 'contractor'
  daily_rate: number
  is_active: boolean
  created_at: string
}

export type JobType = 'construction' | 'service'
export type ServiceCategory = 'camera' | 'network' | 'electrical' | 'plumbing' | 'ac' | 'other'

export interface Project {
  id: string
  code: string
  name: string
  job_type: JobType
  service_category: ServiceCategory | null
  customer_id: string | null
  category_id: string | null
  address: string | null
  client_name: string | null
  client_phone: string | null
  contract_value: number
  budget_labor: number
  budget_material: number
  budget_other: number
  notes: string | null
  status: 'planning' | 'active' | 'done' | 'cancelled'
  start_date: string | null
  end_date: string | null
  created_at: string
}

export interface ProjectCostSummary {
  project_id: string
  project_name: string
  contract_value: number
  budget_total: number
  actual_labor: number
  actual_material: number
  actual_extra: number
  actual_total: number
  total_invoiced: number
  total_paid: number
  remaining_unpaid: number
  profit_estimate: number
  profit_rate: number
}

export interface Task {
  id: string
  project_id: string
  title: string
  status: 'pending' | 'in_progress' | 'done' | 'cancelled'
  priority: 'low' | 'normal' | 'high'
  worker_count: number
  due_date: string | null
  created_at: string
}

export interface Material {
  id: string
  code: string
  name: string
  unit: string
  category: string | null
  unit_price: number
  stock_qty: number
  min_stock: number
  is_active: boolean
}

export interface StockMovement {
  id: string
  material_id: string
  project_id: string
  move_type: 'in' | 'out' | 'adjust'
  qty: number
  unit_price: number
  total_price: number
  status: 'pending' | 'approved' | 'rejected'
  moved_date: string
  created_at: string
}

export interface ExtraCost {
  id: string
  project_id: string
  title: string
  category: string
  amount: number
  status: 'pending' | 'approved' | 'rejected'
  cost_date: string
  created_at: string
}

export interface Invoice {
  id: string
  invoice_no: string
  project_id: string
  client_name: string
  payment_round: number
  amount: number
  vat_amount: number
  total_amount: number
  status: 'draft' | 'sent' | 'paid' | 'overdue'
  issued_date: string
  due_date: string | null
  created_at: string
}

export interface Dashboard {
  projects: {
    active: number
    planning: number
    done: number
    cancelled: number
    total: number
  }
  financials: {
    total_invoiced: number
    total_paid: number
    remaining_unpaid: number
    total_material_cost: number
    total_labor_cost: number
  }
  pending_approvals: {
    stock_movements: number
    extra_costs: number
    tasks: number
  }
}
