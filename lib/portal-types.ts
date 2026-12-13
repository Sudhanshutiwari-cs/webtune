export type Role = 'admin' | 'supervisor' | 'employee'

export type Department = 'Leadership' | 'SEO & Content' | 'Web & CRO' | 'Paid Media'

export type EmployeeStatus = 'active' | 'on_leave' | 'inactive'

export type PayoutMode = 'bank_transfer' | 'upi' | 'paypal' | 'wise'

export type PayoutDetails = {
  mode: PayoutMode
  accountHolderName: string
  bankName?: string
  accountNumber?: string
  ifscOrRouting?: string
  upiId?: string
  payoutHandle?: string
  updatedAt: string
}

export type Employee = {
  id: string
  name: string
  email: string
  role: Role
  title: string
  department: Department
  supervisorId: string | null
  status: EmployeeStatus
  monthlySalary: number
  hourlyRate: number
  joinedAt: string
  avatarTone: string
  location: string
  payoutDetails?: PayoutDetails
  mustChangePassword?: boolean
  credentialsCreatedAt?: string
  lastLoginAt?: string
}

export type TaskStatus = 'todo' | 'in_progress' | 'in_review' | 'completed'

export type TaskPriority = 'low' | 'medium' | 'high' | 'urgent'

export type TaskLink = {
  id: string
  label: string
  url: string
}

export type TaskAttachment = {
  id: string
  name: string
  size: number
  mimeType: string
  dataUrl?: string
  storagePath?: string
  uploadedAt: string
  uploadedById: string
}

export type Task = {
  id: string
  dbId?: string
  title: string
  description: string
  department: Department
  assigneeId: string
  createdById: string
  priority: TaskPriority
  status: TaskStatus
  dueDate: string
  estimatedHours: number
  loggedHours: number
  payoutBonus: number
  updatedAt: string
  submissionNotes?: string
  links?: TaskLink[]
  attachments?: TaskAttachment[]
  submittedAt?: string
}

export type PaymentType = 'salary' | 'task_payout' | 'bonus' | 'reimbursement'

export type PaymentStatus = 'pending' | 'supervisor_approved' | 'paid' | 'rejected'

export type Payment = {
  id: string
  dbId?: string
  employeeId: string
  type: PaymentType
  amount: number
  period: string
  description: string
  relatedTaskId?: string
  status: PaymentStatus
  requestedById: string
  supervisorApprovedById?: string
  paidAt?: string
  utrNumber?: string
  payoutModeSnapshot?: PayoutMode
  payoutDestinationSnapshot?: string
  createdAt: string
}

export type WorkPresence = {
  isOnline: boolean
  dailySeconds: number
  shiftStartedAt: number | null
  activeTaskId: string | null
  taskStartedAt: number | null
}

export type TaskTimeLog = {
  id: string
  taskId: string
  employeeId: string
  startedAt: string
  stoppedAt: string
  durationSeconds: number
}

export type EmployeeCredential = {
  employeeId: string
  email: string
  password: string
  mustChangePassword: boolean
  createdAt: string
  createdById?: string
  lastLoginAt?: string
}

export type EmployeeCredentialInput = {
  password: string
  mustChangePassword: boolean
}

export type PortalTab = 'overview' | 'employees' | 'tasks' | 'payments'

export type PortalStore = {
  employees: Employee[]
  tasks: Task[]
  payments: Payment[]
  presenceByEmployee: Record<string, WorkPresence>
  timeLogs: TaskTimeLog[]
  credentialsByEmployeeId: Record<string, EmployeeCredential>
}
