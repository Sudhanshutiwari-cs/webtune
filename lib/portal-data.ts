import type {
  Department,
  Employee,
  EmployeeStatus,
  Payment,
  PaymentStatus,
  PaymentType,
  PayoutDetails,
  PayoutMode,
  PortalStore,
  Role,
  Task,
  TaskPriority,
  TaskStatus,
} from './portal-types'

export const DEPARTMENTS: Department[] = ['Leadership', 'SEO & Content', 'Web & CRO', 'Paid Media']

export const PAYOUT_MODE_LABELS: Record<PayoutMode, string> = {
  bank_transfer: 'Bank Transfer (NEFT / IMPS / Wire)',
  upi: 'UPI ID',
  paypal: 'PayPal',
  wise: 'Wise',
}

export const ROLE_LABELS: Record<Role, string> = {
  admin: 'Admin',
  supervisor: 'Supervisor (Team Head)',
  employee: 'Employee',
}

export const EMPLOYEE_STATUS_META: Record<
  EmployeeStatus,
  { label: string; badge: string; dot: string }
> = {
  active: {
    label: 'Active',
    badge: 'border-emerald-200 bg-emerald-50 text-emerald-700',
    dot: 'bg-emerald-500',
  },
  on_leave: {
    label: 'On Leave',
    badge: 'border-orange-200 bg-orange-50 text-orange-700',
    dot: 'bg-orange-500',
  },
  inactive: {
    label: 'Inactive',
    badge: 'border-slate-200 bg-slate-100 text-slate-600',
    dot: 'bg-slate-400',
  },
}

export const TASK_STATUS_META: Record<
  TaskStatus,
  { label: string; badge: string; columnAccent: string }
> = {
  todo: {
    label: 'To Do',
    badge: 'border-slate-200 bg-slate-50 text-slate-700',
    columnAccent: 'from-slate-300 to-slate-400',
  },
  in_progress: {
    label: 'In Progress',
    badge: 'border-sky-200 bg-sky-50 text-sky-700',
    columnAccent: 'from-[#38a8f8] to-[#3ee0f5]',
  },
  in_review: {
    label: 'In Review',
    badge: 'border-violet-200 bg-violet-50 text-violet-700',
    columnAccent: 'from-[#e96bf2] to-[#8a5cf6]',
  },
  completed: {
    label: 'Completed',
    badge: 'border-emerald-200 bg-emerald-50 text-emerald-700',
    columnAccent: 'from-emerald-400 to-teal-500',
  },
}

export const TASK_PRIORITY_META: Record<TaskPriority, { label: string; badge: string }> = {
  low: { label: 'Low', badge: 'border-slate-200 bg-white text-slate-600' },
  medium: { label: 'Medium', badge: 'border-sky-200 bg-sky-50 text-sky-700' },
  high: { label: 'High', badge: 'border-orange-200 bg-orange-50 text-orange-700' },
  urgent: { label: 'Urgent', badge: 'border-fuchsia-200 bg-fuchsia-50 text-fuchsia-700' },
}

export const PAYMENT_TYPE_LABELS: Record<PaymentType, string> = {
  salary: 'Monthly Salary',
  task_payout: 'Task Payout',
  bonus: 'Performance Bonus',
  reimbursement: 'Reimbursement',
}

export const PAYMENT_STATUS_META: Record<
  PaymentStatus,
  { label: string; badge: string }
> = {
  pending: {
    label: 'Pending Review',
    badge: 'border-orange-200 bg-orange-50 text-orange-700',
  },
  supervisor_approved: {
    label: 'Team Head Approved',
    badge: 'border-violet-200 bg-violet-50 text-violet-700',
  },
  paid: {
    label: 'Paid',
    badge: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  },
  rejected: {
    label: 'Declined',
    badge: 'border-rose-200 bg-rose-50 text-rose-700',
  },
}

export const AVATAR_TONES = [
  'from-[#ff9a8b] via-[#f472d0] to-[#c26cf5]',
  'from-[#38a8f8] to-[#3ee0f5]',
  'from-[#e96bf2] to-[#8a5cf6]',
  'from-orange-400 via-pink-500 to-fuchsia-500',
  'from-sky-400 to-blue-600',
]

export const INITIAL_PORTAL_STORE: PortalStore = {
  employees: [
    {
      id: 'emp-1',
      name: 'Aarav Kulkarni',
      email: 'aarav@webtunedigitals.com',
      role: 'admin',
      title: 'Operations Director',
      department: 'Leadership',
      supervisorId: null,
      status: 'active',
      monthlySalary: 150000,
      hourlyRate: 1200,
      joinedAt: '2022-03-14',
      avatarTone: AVATAR_TONES[2],
      location: 'Bengaluru, IN',
    },
    {
      id: 'emp-2',
      name: 'Meera Nair',
      email: 'meera@webtunedigitals.com',
      role: 'supervisor',
      title: 'Team Head — SEO & Content',
      department: 'SEO & Content',
      supervisorId: 'emp-1',
      status: 'active',
      monthlySalary: 110000,
      hourlyRate: 900,
      joinedAt: '2022-09-01',
      avatarTone: AVATAR_TONES[0],
      location: 'Mumbai, IN',
    },
    {
      id: 'emp-3',
      name: 'Rohan Deshmukh',
      email: 'rohan@webtunedigitals.com',
      role: 'supervisor',
      title: 'Team Head — Web & CRO',
      department: 'Web & CRO',
      supervisorId: 'emp-1',
      status: 'active',
      monthlySalary: 115000,
      hourlyRate: 950,
      joinedAt: '2023-01-18',
      avatarTone: AVATAR_TONES[1],
      location: 'Pune, IN',
    },
    {
      id: 'emp-4',
      name: 'Ananya Verma',
      email: 'ananya@webtunedigitals.com',
      role: 'employee',
      title: 'Senior SEO Strategist',
      department: 'SEO & Content',
      supervisorId: 'emp-2',
      status: 'active',
      monthlySalary: 75000,
      hourlyRate: 650,
      joinedAt: '2023-06-12',
      avatarTone: AVATAR_TONES[3],
      location: 'Delhi NCR, IN',
      payoutDetails: {
        mode: 'bank_transfer',
        accountHolderName: 'Ananya Verma',
        bankName: 'HDFC Bank',
        accountNumber: '50100482910422',
        ifscOrRouting: 'HDFC0001204',
        updatedAt: '2026-11-28',
      },
    },
    {
      id: 'emp-5',
      name: 'Kabir Sharma',
      email: 'kabir@webtunedigitals.com',
      role: 'employee',
      title: 'Content & Keyword Specialist',
      department: 'SEO & Content',
      supervisorId: 'emp-2',
      status: 'active',
      monthlySalary: 62000,
      hourlyRate: 550,
      joinedAt: '2024-02-05',
      avatarTone: AVATAR_TONES[4],
      location: 'Jaipur, IN',
    },
    {
      id: 'emp-6',
      name: 'Diya Patel',
      email: 'diya@webtunedigitals.com',
      role: 'employee',
      title: 'Full-Stack Web Developer',
      department: 'Web & CRO',
      supervisorId: 'emp-3',
      status: 'active',
      monthlySalary: 88000,
      hourlyRate: 750,
      joinedAt: '2023-10-20',
      avatarTone: AVATAR_TONES[1],
      location: 'Ahmedabad, IN',
      payoutDetails: {
        mode: 'upi',
        accountHolderName: 'Diya Patel',
        upiId: 'diya.patel@okicici',
        updatedAt: '2026-12-01',
      },
    },
    {
      id: 'emp-7',
      name: 'Vikram Joshi',
      email: 'vikram@webtunedigitals.com',
      role: 'employee',
      title: 'CRO & A/B Experimentation Lead',
      department: 'Web & CRO',
      supervisorId: 'emp-3',
      status: 'on_leave',
      monthlySalary: 78000,
      hourlyRate: 700,
      joinedAt: '2024-05-08',
      avatarTone: AVATAR_TONES[2],
      location: 'Hyderabad, IN',
      payoutDetails: {
        mode: 'wise',
        accountHolderName: 'Vikram Joshi',
        payoutHandle: 'vikram.joshi@webtunedigitals.com',
        updatedAt: '2026-12-02',
      },
    },
    {
      id: 'emp-8',
      name: 'Neha Kapoor',
      email: 'neha@webtunedigitals.com',
      role: 'employee',
      title: 'Paid Search Specialist',
      department: 'Paid Media',
      supervisorId: 'emp-2',
      status: 'active',
      monthlySalary: 68000,
      hourlyRate: 600,
      joinedAt: '2025-01-15',
      avatarTone: AVATAR_TONES[0],
      location: 'Gurugram, IN',
      payoutDetails: {
        mode: 'bank_transfer',
        accountHolderName: 'Neha Kapoor',
        bankName: 'ICICI Bank',
        accountNumber: '004201559102',
        ifscOrRouting: 'ICIC0000042',
        updatedAt: '2026-12-04',
      },
    },
  ],
  tasks: [
    {
      id: 'TSK-201',
      title: 'Cloudbolt Q4 Keyword Cluster Mapping',
      description:
        'Audit 140 high-intent SaaS comparison keywords and deliver mapped content briefs for organic growth.',
      department: 'SEO & Content',
      assigneeId: 'emp-4',
      createdById: 'emp-2',
      priority: 'high',
      status: 'in_review',
      dueDate: '2026-12-16',
      estimatedHours: 14,
      loggedHours: 13.5,
      payoutBonus: 5000,
      updatedAt: '2026-12-12',
      submittedAt: '2026-12-12',
      submissionNotes:
        'Mapped 142 SaaS comparison keywords into 6 topic clusters with search intent, difficulty scores, and H1/H2 content briefs ready for editorial production.',
      links: [
        {
          id: 'lnk-1',
          label: 'Keyword Cluster Sheet',
          url: 'https://docs.google.com/spreadsheets',
        },
        {
          id: 'lnk-2',
          label: 'Content Briefs Folder',
          url: 'https://drive.google.com',
        },
      ],
      attachments: [
        {
          id: 'att-1',
          name: 'cloudbolt-q4-keyword-clusters.csv',
          size: 48200,
          mimeType: 'text/csv',
          uploadedAt: '2026-12-12',
          uploadedById: 'emp-4',
        },
      ],
    },
    {
      id: 'TSK-202',
      title: 'Core Web Vitals CLS Optimization — Volt.AI',
      description:
        'Eliminate hero font swap layout shifts and preload above-the-fold responsive imagery to reach < 0.04 CLS.',
      department: 'Web & CRO',
      assigneeId: 'emp-6',
      createdById: 'emp-3',
      priority: 'urgent',
      status: 'in_progress',
      dueDate: '2026-12-15',
      estimatedHours: 12,
      loggedHours: 7,
      payoutBonus: 6500,
      updatedAt: '2026-12-12',
    },
    {
      id: 'TSK-203',
      title: 'Technical SEO Schema Markup Rollout',
      description:
        'Implement Product, FAQ, and Organization JSON-LD schema templates across 24 SaaS landing pages.',
      department: 'SEO & Content',
      assigneeId: 'emp-5',
      createdById: 'emp-2',
      priority: 'medium',
      status: 'todo',
      dueDate: '2026-12-20',
      estimatedHours: 10,
      loggedHours: 0,
      payoutBonus: 3500,
      updatedAt: '2026-12-11',
    },
    {
      id: 'TSK-204',
      title: 'Pricing Page A/B Variant B Instrumentation',
      description:
        'Wire conversion funnel events and checkout micro-copy variations for Densify enterprise tier.',
      department: 'Web & CRO',
      assigneeId: 'emp-7',
      createdById: 'emp-3',
      priority: 'high',
      status: 'in_review',
      dueDate: '2026-12-14',
      estimatedHours: 16,
      loggedHours: 15,
      payoutBonus: 6000,
      updatedAt: '2026-12-12',
      submittedAt: '2026-12-12',
      submissionNotes:
        'Instrumented Variant B funnel events across pricing toggle, enterprise CTA, and checkout modal. Verified GA4 & Mixpanel event firing on staging.',
      links: [
        {
          id: 'lnk-3',
          label: 'Staging Variant B Preview',
          url: 'https://app.densify.example.com/pricing',
        },
      ],
      attachments: [
        {
          id: 'att-2',
          name: 'densify-variant-b-qa-report.pdf',
          size: 184320,
          mimeType: 'application/pdf',
          uploadedAt: '2026-12-12',
          uploadedById: 'emp-7',
        },
      ],
    },
    {
      id: 'TSK-205',
      title: 'Search Ads Negative Keyword Scrub',
      description:
        'Eliminate low-converting broad match spend across North America SaaS campaigns and reallocate budget.',
      department: 'Paid Media',
      assigneeId: 'emp-8',
      createdById: 'emp-2',
      priority: 'medium',
      status: 'completed',
      dueDate: '2026-12-10',
      estimatedHours: 8,
      loggedHours: 7.5,
      payoutBonus: 3000,
      updatedAt: '2026-12-10',
    },
    {
      id: 'TSK-206',
      title: 'Interactive ROI Calculator Prototype',
      description:
        'Build an accessible client-side conversion calculator component with shareable state for outbound sales.',
      department: 'Web & CRO',
      assigneeId: 'emp-6',
      createdById: 'emp-1',
      priority: 'high',
      status: 'todo',
      dueDate: '2026-12-22',
      estimatedHours: 18,
      loggedHours: 2,
      payoutBonus: 8000,
      updatedAt: '2026-12-12',
    },
    {
      id: 'TSK-207',
      title: 'Competitor Backlink Gap Analysis',
      description:
        'Identify top 40 authoritative SaaS editorial domains linking to competitors and draft outreach angles.',
      department: 'SEO & Content',
      assigneeId: 'emp-4',
      createdById: 'emp-2',
      priority: 'low',
      status: 'completed',
      dueDate: '2026-12-08',
      estimatedHours: 9,
      loggedHours: 9,
      payoutBonus: 4000,
      updatedAt: '2026-12-09',
    },
    {
      id: 'TSK-208',
      title: 'SaaS Onboarding Funnel Audit Deck',
      description:
        'Compile session recordings and friction points across trial signup steps for executive readout.',
      department: 'Web & CRO',
      assigneeId: 'emp-3',
      createdById: 'emp-1',
      priority: 'medium',
      status: 'in_progress',
      dueDate: '2026-12-18',
      estimatedHours: 10,
      loggedHours: 5.5,
      payoutBonus: 0,
      updatedAt: '2026-12-12',
    },
  ],
  payments: [
    {
      id: 'PAY-401',
      employeeId: 'emp-4',
      type: 'salary',
      amount: 75000,
      period: 'Dec 2026',
      description: 'Monthly base compensation — Senior SEO Strategist',
      status: 'paid',
      requestedById: 'emp-1',
      supervisorApprovedById: 'emp-2',
      paidAt: '2026-12-05',
      utrNumber: 'HDFCN26339814205',
      payoutModeSnapshot: 'bank_transfer',
      payoutDestinationSnapshot: 'HDFC Bank · A/C ••••0422 (IFSC HDFC0001204)',
      createdAt: '2026-12-01',
    },
    {
      id: 'PAY-402',
      employeeId: 'emp-6',
      type: 'salary',
      amount: 88000,
      period: 'Dec 2026',
      description: 'Monthly base compensation — Full-Stack Web Developer',
      status: 'paid',
      requestedById: 'emp-1',
      supervisorApprovedById: 'emp-3',
      paidAt: '2026-12-05',
      utrNumber: 'UPI434019284712',
      payoutModeSnapshot: 'upi',
      payoutDestinationSnapshot: 'diya.patel@okicici',
      createdAt: '2026-12-01',
    },
    {
      id: 'PAY-403',
      employeeId: 'emp-8',
      type: 'task_payout',
      amount: 3000,
      period: 'Milestone',
      description: 'Task completion payout: Search Ads Negative Keyword Scrub',
      relatedTaskId: 'TSK-205',
      status: 'supervisor_approved',
      requestedById: 'emp-8',
      supervisorApprovedById: 'emp-2',
      createdAt: '2026-12-10',
    },
    {
      id: 'PAY-404',
      employeeId: 'emp-4',
      type: 'task_payout',
      amount: 4000,
      period: 'Milestone',
      description: 'Task completion payout: Competitor Backlink Gap Analysis',
      relatedTaskId: 'TSK-207',
      status: 'paid',
      requestedById: 'emp-2',
      supervisorApprovedById: 'emp-2',
      paidAt: '2026-12-11',
      utrNumber: 'HDFCN26345109234',
      payoutModeSnapshot: 'bank_transfer',
      payoutDestinationSnapshot: 'HDFC Bank · A/C ••••0422 (IFSC HDFC0001204)',
      createdAt: '2026-12-09',
    },
    {
      id: 'PAY-405',
      employeeId: 'emp-6',
      type: 'reimbursement',
      amount: 2400,
      period: 'Dec 2026',
      description: 'BrowserStack & Lighthouse CI testing license renewal',
      status: 'pending',
      requestedById: 'emp-6',
      createdAt: '2026-12-12',
    },
    {
      id: 'PAY-406',
      employeeId: 'emp-5',
      type: 'reimbursement',
      amount: 1800,
      period: 'Dec 2026',
      description: 'Ahrefs keyword export credit top-up for Q4 audit',
      status: 'pending',
      requestedById: 'emp-5',
      createdAt: '2026-12-11',
    },
    {
      id: 'PAY-407',
      employeeId: 'emp-7',
      type: 'bonus',
      amount: 6000,
      period: 'Q4 2026',
      description: 'CRO uplift milestone bonus — Densify pricing experiment',
      relatedTaskId: 'TSK-204',
      status: 'supervisor_approved',
      requestedById: 'emp-3',
      supervisorApprovedById: 'emp-3',
      createdAt: '2026-12-12',
    },
    {
      id: 'PAY-408',
      employeeId: 'emp-2',
      type: 'salary',
      amount: 110000,
      period: 'Dec 2026',
      description: 'Monthly base compensation — Team Head (SEO & Content)',
      status: 'paid',
      requestedById: 'emp-1',
      paidAt: '2026-12-05',
      utrNumber: 'HDFCN26339814001',
      payoutModeSnapshot: 'bank_transfer',
      payoutDestinationSnapshot: 'Meera Nair · Primary Bank Account',
      createdAt: '2026-12-01',
    },
  ],
  presenceByEmployee: {
    'emp-1': {
      isOnline: true,
      dailySeconds: 5400,
      shiftStartedAt: null,
      activeTaskId: null,
      taskStartedAt: null,
    },
    'emp-2': {
      isOnline: true,
      dailySeconds: 8100,
      shiftStartedAt: null,
      activeTaskId: null,
      taskStartedAt: null,
    },
    'emp-4': {
      isOnline: false,
      dailySeconds: 0,
      shiftStartedAt: null,
      activeTaskId: null,
      taskStartedAt: null,
    },
  },
  timeLogs: [
    {
      id: 'LOG-101',
      taskId: 'TSK-201',
      employeeId: 'emp-4',
      startedAt: '2026-12-12T09:00:00Z',
      stoppedAt: '2026-12-12T12:30:00Z',
      durationSeconds: 12600,
    },
    {
      id: 'LOG-102',
      taskId: 'TSK-202',
      employeeId: 'emp-6',
      startedAt: '2026-12-12T10:15:00Z',
      stoppedAt: '2026-12-12T13:15:00Z',
      durationSeconds: 10800,
    },
  ],
  credentialsByEmployeeId: {
    'emp-1': {
      employeeId: 'emp-1',
      email: 'aarav@webtunedigitals.com',
      password: 'Admin@2026',
      mustChangePassword: false,
      createdAt: '2022-03-14T09:00:00Z',
    },
    'emp-2': {
      employeeId: 'emp-2',
      email: 'meera@webtunedigitals.com',
      password: 'Team@2026',
      mustChangePassword: false,
      createdAt: '2022-09-01T09:00:00Z',
      createdById: 'emp-1',
    },
    'emp-3': {
      employeeId: 'emp-3',
      email: 'rohan@webtunedigitals.com',
      password: 'Team@2026',
      mustChangePassword: false,
      createdAt: '2023-01-18T09:00:00Z',
      createdById: 'emp-1',
    },
    'emp-4': {
      employeeId: 'emp-4',
      email: 'ananya@webtunedigitals.com',
      password: 'Work@2026',
      mustChangePassword: false,
      createdAt: '2023-06-12T09:00:00Z',
      createdById: 'emp-1',
    },
    'emp-5': {
      employeeId: 'emp-5',
      email: 'kabir@webtunedigitals.com',
      password: 'Work@2026',
      mustChangePassword: false,
      createdAt: '2024-02-05T09:00:00Z',
      createdById: 'emp-1',
    },
    'emp-6': {
      employeeId: 'emp-6',
      email: 'diya@webtunedigitals.com',
      password: 'Work@2026',
      mustChangePassword: false,
      createdAt: '2023-10-20T09:00:00Z',
      createdById: 'emp-1',
    },
    'emp-7': {
      employeeId: 'emp-7',
      email: 'vikram@webtunedigitals.com',
      password: 'Work@2026',
      mustChangePassword: false,
      createdAt: '2024-05-08T09:00:00Z',
      createdById: 'emp-1',
    },
    'emp-8': {
      employeeId: 'emp-8',
      email: 'neha@webtunedigitals.com',
      password: 'Work@2026',
      mustChangePassword: false,
      createdAt: '2025-01-15T09:00:00Z',
      createdById: 'emp-1',
    },
  },
}

export function createDefaultPresence(): {
  isOnline: boolean
  dailySeconds: number
  shiftStartedAt: null
  activeTaskId: null
  taskStartedAt: null
} {
  return {
    isOnline: false,
    dailySeconds: 0,
    shiftStartedAt: null,
    activeTaskId: null,
    taskStartedAt: null,
  }
}

export function formatDuration(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds))
  const hours = Math.floor(safe / 3600)
  const minutes = Math.floor((safe % 3600) / 60)
  const seconds = safe % 60
  return [hours, minutes, seconds]
    .map((unit) => String(unit).padStart(2, '0'))
    .join(':')
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount)
}

export function formatPayoutSummary(details?: PayoutDetails): string {
  if (!details) return 'Not configured'
  if (details.mode === 'bank_transfer') {
    const tail = details.accountNumber ? `••••${details.accountNumber.slice(-4)}` : 'Account'
    const base = `${details.bankName || 'Bank'} · ${tail}${details.ifscOrRouting ? ` (${details.ifscOrRouting})` : ''}`
    return details.upiId ? `${base} · UPI: ${details.upiId}` : base
  }
  if (details.mode === 'upi') {
    return details.upiId || 'UPI ID'
  }
  const base = details.payoutHandle || PAYOUT_MODE_LABELS[details.mode]
  return details.upiId ? `${base} · UPI: ${details.upiId}` : base
}

export function getInitials(name: string): string {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('')
}

/**
 * Checks whether `target` belongs to `actor`'s direct report team (or is the actor themselves).
 */
export function isInSupervisorScope(actor: Employee, target: Employee): boolean {
  if (actor.role === 'admin') return true
  if (actor.id === target.id) return true
  if (actor.role === 'supervisor') {
    return target.supervisorId === actor.id || target.department === actor.department
  }
  return false
}

export function canCreateOrDeleteEmployees(actor: Employee): boolean {
  return actor.role === 'admin'
}

export function canEditEmployee(actor: Employee, target: Employee): boolean {
  if (actor.role === 'admin') return true
  if (actor.id === target.id) return true
  if (actor.role === 'supervisor') {
    return target.supervisorId === actor.id && target.role === 'employee'
  }
  return false
}

export function canCreateTask(actor: Employee): boolean {
  return actor.role === 'admin'
}

export function canAssignTask(actor: Employee, task: Task, employees: Employee[]): boolean {
  if (actor.role === 'admin') return true
  if (actor.role === 'supervisor') {
    const assignee = employees.find((e) => e.id === task.assigneeId)
    return (
      task.department === actor.department ||
      task.createdById === actor.id ||
      (assignee ? assignee.supervisorId === actor.id : false)
    )
  }
  return false
}

export function canEditTask(actor: Employee, task: Task, employees: Employee[]): boolean {
  if (actor.role === 'admin') return true
  if (actor.role === 'supervisor') {
    return canAssignTask(actor, task, employees)
  }
  return task.assigneeId === actor.id
}

export function canDeleteTask(actor: Employee): boolean {
  return actor.role === 'admin'
}

export function canApproveTask(actor: Employee, _task?: Task, _employees?: Employee[]): boolean {
  return actor.role === 'admin'
}

export function canAccessPayments(actor: Employee): boolean {
  return actor.role === 'admin' || actor.role === 'employee'
}

export function canApprovePaymentAsSupervisor(
  _actor: Employee,
  _payment: Payment,
  _employees: Employee[],
): boolean {
  return false
}

export function canDisbursePayment(actor: Employee, payment: Payment): boolean {
  if (actor.role !== 'admin') return false
  return payment.status === 'pending' || payment.status === 'supervisor_approved'
}

export function canRejectPayment(
  actor: Employee,
  payment: Payment,
  _employees?: Employee[],
): boolean {
  if (payment.status === 'paid' || payment.status === 'rejected') return false
  return actor.role === 'admin'
}
