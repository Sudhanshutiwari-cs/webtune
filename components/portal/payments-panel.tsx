'use client'

import { useEffect, useState, type FormEvent } from 'react'
import {
  AlertTriangle,
  BadgeDollarSign,
  Building2,
  CheckCircle2,
  FileText,
  Landmark,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Wallet,
  XCircle,
} from 'lucide-react'
import {
  PAYMENT_STATUS_META,
  PAYMENT_TYPE_LABELS,
  PAYOUT_MODE_LABELS,
  canDeletePayment,
  canDisbursePayment,
  canRejectPayment,
  formatCurrency,
  formatPayoutSummary,
  getInitials,
} from '@/lib/portal-data'
import type {
  Employee,
  Payment,
  PaymentStatus,
  PaymentType,
  PayoutDetails,
  PayoutMode,
  Task,
} from '@/lib/portal-types'
import { PortalDialog } from './portal-dialog'

type PaymentsPanelProps = {
  currentUser: Employee
  employees: Employee[]
  tasks: Task[]
  payments: Payment[]
  onCreatePayment: (payment: Omit<Payment, 'id' | 'createdAt' | 'requestedById' | 'status'>) => void
  onRunPayroll: (period: string) => void
  onUpdatePayoutDetails: (employeeId: string, details: PayoutDetails) => void
  onDisburse: (paymentId: string, utrNumber: string) => void
  onReject: (paymentId: string) => void
  onDeletePayment: (paymentId: string) => Promise<void> | void
  initialProcessPaymentId?: string | null
  onClearInitialProcessPayment?: () => void
}

export function PaymentsPanel({
  currentUser,
  employees,
  tasks,
  payments,
  onCreatePayment,
  onRunPayroll,
  onUpdatePayoutDetails,
  onDisburse,
  onReject,
  onDeletePayment,
  initialProcessPaymentId,
  onClearInitialProcessPayment,
}: PaymentsPanelProps) {
  const [query, setQuery] = useState('')
  const [typeFilter, setTypeFilter] = useState<'all' | PaymentType>('all')
  const [statusFilter, setStatusFilter] = useState<'all' | PaymentStatus>('all')

  const [createOpen, setCreateOpen] = useState(false)
  const [payrollOpen, setPayrollOpen] = useState(false)
  const [payrollPeriod, setPayrollPeriod] = useState('Dec 2026')
  const [receiptTarget, setReceiptTarget] = useState<Payment | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<Payment | null>(null)
  const canDelete = canDeletePayment(currentUser)

  // Employee payout mode editor
  const [payoutOpen, setPayoutOpen] = useState(false)
  const [payoutMode, setPayoutMode] = useState<PayoutMode>('bank_transfer')
  const [accountHolderName, setAccountHolderName] = useState('')
  const [bankName, setBankName] = useState('')
  const [accountNumber, setAccountNumber] = useState('')
  const [ifscOrRouting, setIfscOrRouting] = useState('')
  const [upiId, setUpiId] = useState('')
  const [payoutHandle, setPayoutHandle] = useState('')
  const [payoutError, setPayoutError] = useState('')

  // Admin Process Payment & UTR modal
  const [processTarget, setProcessTarget] = useState<Payment | null>(null)
  const [utrInput, setUtrInput] = useState('')
  const [utrError, setUtrError] = useState('')

  useEffect(() => {
    if (!initialProcessPaymentId) return
    const target = payments.find((p) => p.id === initialProcessPaymentId) ?? null
    if (target) {
      setProcessTarget(target)
      setUtrInput('')
      setUtrError('')
    }
    onClearInitialProcessPayment?.()
  }, [initialProcessPaymentId, payments, onClearInitialProcessPayment])

  const eligibleRecipients =
    currentUser.role === 'admin'
      ? employees.filter((e) => e.role !== 'admin')
      : [currentUser]

  const [formEmployeeId, setFormEmployeeId] = useState(currentUser.id)
  const [formType, setFormType] = useState<PaymentType>(
    currentUser.role === 'employee' ? 'reimbursement' : 'bonus',
  )
  const [formAmount, setFormAmount] = useState('3500')
  const [formPeriod, setFormPeriod] = useState('Dec 2026')
  const [formTaskId, setFormTaskId] = useState('')
  const [formDescription, setFormDescription] = useState('')
  const [formError, setFormError] = useState('')

  const scopedPayments = payments.filter((p) => {
    if (currentUser.role === 'employee') return p.employeeId === currentUser.id
    return currentUser.role === 'admin'
  })

  const filteredPayments = scopedPayments.filter((p) => {
    if (typeFilter !== 'all' && p.type !== typeFilter) return false
    if (statusFilter !== 'all' && p.status !== statusFilter) return false
    const q = query.trim().toLowerCase()
    if (!q) return true
    const emp = employees.find((e) => e.id === p.employeeId)
    return (
      p.id.toLowerCase().includes(q) ||
      p.description.toLowerCase().includes(q) ||
      p.period.toLowerCase().includes(q) ||
      (p.utrNumber?.toLowerCase().includes(q) ?? false) ||
      (emp?.name.toLowerCase().includes(q) ?? false)
    )
  })

  const totalPaid = scopedPayments
    .filter((p) => p.status === 'paid')
    .reduce((sum, p) => sum + p.amount, 0)
  const totalSupervisorApproved = scopedPayments
    .filter((p) => p.status === 'supervisor_approved')
    .reduce((sum, p) => sum + p.amount, 0)
  const totalPending = scopedPayments
    .filter((p) => p.status === 'pending')
    .reduce((sum, p) => sum + p.amount, 0)

  const openCreateModal = () => {
    const defaultEmp =
      currentUser.role === 'employee'
        ? currentUser.id
        : eligibleRecipients.find((e) => e.id !== currentUser.id)?.id ?? currentUser.id
    setFormEmployeeId(defaultEmp)
    setFormType(currentUser.role === 'employee' ? 'reimbursement' : 'task_payout')
    setFormAmount('3500')
    setFormPeriod('Dec 2026')
    setFormTaskId('')
    setFormDescription('')
    setFormError('')
    setCreateOpen(true)
  }

  const handleCreateSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const amount = Number(formAmount)
    if (Number.isNaN(amount) || amount <= 0) {
      setFormError('Amount must be greater than zero.')
      return
    }
    if (!formDescription.trim()) {
      setFormError('Please provide a short payout or expense description.')
      return
    }
    onCreatePayment({
      employeeId: formEmployeeId,
      type: formType,
      amount,
      period: formPeriod.trim() || 'Dec 2026',
      description: formDescription.trim(),
      relatedTaskId: formTaskId || undefined,
    })
    setCreateOpen(false)
  }

  const handlePayrollSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!payrollPeriod.trim()) return
    onRunPayroll(payrollPeriod.trim())
    setPayrollOpen(false)
  }

  const openPayoutModal = (preferUpi = false) => {
    const existing = currentUser.payoutDetails
    setPayoutMode(existing?.mode ?? (preferUpi ? 'upi' : 'bank_transfer'))
    setAccountHolderName(existing?.accountHolderName ?? currentUser.name)
    setBankName(existing?.bankName ?? '')
    setAccountNumber(existing?.accountNumber ?? '')
    setIfscOrRouting(existing?.ifscOrRouting ?? '')
    setUpiId(existing?.upiId ?? '')
    setPayoutHandle(existing?.payoutHandle ?? '')
    setPayoutError('')
    setPayoutOpen(true)
  }

  const handleSavePayoutSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!accountHolderName.trim()) {
      setPayoutError('Account holder name is required.')
      return
    }
    if (payoutMode === 'bank_transfer') {
      if (!bankName.trim() || !accountNumber.trim() || !ifscOrRouting.trim()) {
        setPayoutError('Bank name, account number, and IFSC/routing code are required.')
        return
      }
    } else if (payoutMode === 'upi') {
      if (!upiId.trim() || !upiId.includes('@')) {
        setPayoutError('Enter a valid UPI ID (for example name@okhdfcbank).')
        return
      }
    } else if (!payoutHandle.trim()) {
      setPayoutError(`Enter your ${PAYOUT_MODE_LABELS[payoutMode]} email or handle.`)
      return
    }

    if (payoutMode !== 'upi' && upiId.trim() && !upiId.includes('@')) {
      setPayoutError('Optional UPI ID must include @ (for example name@okhdfcbank).')
      return
    }

    onUpdatePayoutDetails(currentUser.id, {
      mode: payoutMode,
      accountHolderName: accountHolderName.trim(),
      bankName: payoutMode === 'bank_transfer' ? bankName.trim() : undefined,
      accountNumber: payoutMode === 'bank_transfer' ? accountNumber.trim() : undefined,
      ifscOrRouting: payoutMode === 'bank_transfer' ? ifscOrRouting.trim().toUpperCase() : undefined,
      upiId: upiId.trim() || undefined,
      payoutHandle:
        payoutMode === 'paypal' || payoutMode === 'wise' ? payoutHandle.trim() : undefined,
      updatedAt: new Date().toISOString().slice(0, 10),
    })
    setPayoutOpen(false)
  }

  const openProcessModal = (payment: Payment) => {
    setProcessTarget(payment)
    setUtrInput('')
    setUtrError('')
  }

  const handleProcessSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!processTarget) return
    const cleanedUtr = utrInput.trim().toUpperCase()
    if (cleanedUtr.length < 6) {
      setUtrError('Enter a valid UTR / transaction reference number (at least 6 characters).')
      return
    }
    onDisburse(processTarget.id, cleanedUtr)
    setProcessTarget(null)
  }

  const activeEmployeesMissingPayroll = employees.filter(
    (emp) =>
      emp.role !== 'admin' &&
      emp.status === 'active' &&
      emp.monthlySalary > 0 &&
      !payments.some(
        (p) =>
          p.employeeId === emp.id &&
          p.type === 'salary' &&
          p.period.toLowerCase() === payrollPeriod.trim().toLowerCase() &&
          p.status !== 'rejected',
      ),
  )

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <div className="flex items-center gap-3">
            <span
              aria-hidden
              className="h-0.5 w-10 rounded-full bg-gradient-to-r from-fuchsia-500 to-orange-400"
            />
            <p className="bg-gradient-to-r from-orange-500 via-fuchsia-500 to-blue-500 bg-clip-text text-xs font-bold uppercase tracking-[0.22em] text-transparent">
              Payment Management
            </p>
          </div>
          <h1
            id="payments-table-heading"
            className="mt-2 text-2xl font-bold tracking-[-0.03em] text-[#141c2e] md:text-3xl"
          >
            Payroll, Milestone Payouts &amp; Claims
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Employee receiving modes, Admin processing, and UTR settlement tracking.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {currentUser.role === 'employee' && (
            <>
              <button
                type="button"
                onClick={() => openPayoutModal(false)}
                className="inline-flex items-center gap-2 rounded-xl border border-violet-200 bg-white px-4 py-2.5 text-sm font-semibold text-[#141c2e] shadow-xs transition-colors hover:border-[#0a5cf0] hover:text-[#0a5cf0]"
              >
                <Wallet className="size-4 text-violet-600" />
                {currentUser.payoutDetails ? 'Update Payment Mode' : 'Set Payment Mode'}
              </button>

              <button
                type="button"
                onClick={() => openPayoutModal(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-sky-200 bg-sky-50 px-4 py-2.5 text-sm font-semibold text-sky-700 transition-colors hover:bg-sky-100"
              >
                <Plus className="size-4" />
                {currentUser.payoutDetails?.upiId ? 'Update UPI' : 'Add UPI'}
              </button>
            </>
          )}

          {currentUser.role === 'admin' && (
            <button
              type="button"
              onClick={() => setPayrollOpen(true)}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#45d9f5] to-[#25aef5] px-4 py-2.5 text-sm font-semibold text-white shadow-lg shadow-cyan-400/25 transition-opacity hover:opacity-95"
            >
              <Sparkles className="size-4" />
              Run Monthly Payroll
            </button>
          )}

          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-2 rounded-xl bg-[#0a5cf0] px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-blue-500/25 transition-colors hover:bg-[#084fd0]"
          >
            <Plus className="size-4" />
            {currentUser.role === 'employee' ? 'Submit Claim' : 'Create Payout'}
          </button>
        </div>
      </div>

      {/* Employee Receiving Payment Mode Card */}
      {currentUser.role === 'employee' && (
        <section
          aria-label="Your receiving payment mode"
          className="flex flex-col justify-between gap-4 rounded-2xl border border-violet-100 bg-white/95 p-5 shadow-[0_8px_30px_-12px_rgba(99,102,241,0.15)] sm:flex-row sm:items-center"
        >
          <div className="flex items-start gap-3.5">
            <span className="flex size-11 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#38a8f8] to-[#3ee0f5] text-white shadow-md shadow-sky-200">
              <Landmark className="size-5" />
            </span>
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-slate-400">
                Your Receiving Payment Mode
              </p>
              {currentUser.payoutDetails ? (
                <>
                  <p className="mt-0.5 text-sm font-bold text-[#141c2e]">
                    {PAYOUT_MODE_LABELS[currentUser.payoutDetails.mode]} —{' '}
                    {formatPayoutSummary(currentUser.payoutDetails)}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Account Holder: {currentUser.payoutDetails.accountHolderName} · Updated{' '}
                    {currentUser.payoutDetails.updatedAt}
                  </p>
                </>
              ) : (
                <>
                  <p className="mt-0.5 text-sm font-bold text-orange-700">
                    No payment mode configured yet
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Add your Bank Account, UPI ID, PayPal, or Wise details so Admin can process your payouts.
                  </p>
                </>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!currentUser.payoutDetails?.upiId && (
              <button
                type="button"
                onClick={() => openPayoutModal(true)}
                className="shrink-0 rounded-xl border border-sky-200 bg-sky-50 px-3.5 py-2 text-xs font-semibold text-sky-700 hover:bg-sky-100"
              >
                + Add UPI ID
              </button>
            )}
            <button
              type="button"
              onClick={() => openPayoutModal(false)}
              className="shrink-0 rounded-xl bg-[#0a5cf0] px-4 py-2 text-xs font-semibold text-white shadow-sm shadow-blue-500/20 hover:bg-[#084fd0]"
            >
              {currentUser.payoutDetails ? 'Edit Payment Details' : 'Add Payment Mode'}
            </button>
          </div>
        </section>
      )}

      {/* Summary Cards */}
      <div className="grid gap-5 md:grid-cols-3">
        <div className="rounded-2xl bg-gradient-to-br from-sky-200 via-blue-200 to-violet-200 p-px">
          <div className="rounded-[15px] bg-white/95 p-5">
            <p className="text-xs font-semibold uppercase tracking-[0.1em] text-slate-500">
              {currentUser.role === 'employee' ? 'Settled Earnings' : 'Total Disbursed'}
            </p>
            <p className="mt-2 text-3xl font-bold tracking-tight text-[#141c2e]">
              {formatCurrency(totalPaid)}
            </p>
            <p className="mt-1 text-xs font-medium text-emerald-600">
              {scopedPayments.filter((p) => p.status === 'paid').length} paid transactions
            </p>
          </div>
        </div>

        <div className="rounded-2xl bg-gradient-to-br from-violet-200 via-pink-200 to-violet-200 p-px">
          <div className="rounded-[15px] bg-white/95 p-5">
            <p className="text-xs font-semibold uppercase tracking-[0.1em] text-slate-500">
              Team Head Approved
            </p>
            <p className="mt-2 text-3xl font-bold tracking-tight text-[#141c2e]">
              {formatCurrency(totalSupervisorApproved)}
            </p>
            <p className="mt-1 text-xs font-medium text-violet-600">
              Ready for Admin disbursement
            </p>
          </div>
        </div>

        <div className="rounded-2xl bg-gradient-to-br from-pink-200 via-violet-200 to-cyan-200 p-px">
          <div className="rounded-[15px] bg-white/95 p-5">
            <p className="text-xs font-semibold uppercase tracking-[0.1em] text-slate-500">
              Pending Review
            </p>
            <p className="mt-2 text-3xl font-bold tracking-tight text-[#141c2e]">
              {formatCurrency(totalPending)}
            </p>
            <p className="mt-1 text-xs font-medium text-orange-600">
              Awaiting Team Head verification
            </p>
          </div>
        </div>
      </div>

      {/* Filters */}
      <search className="rounded-2xl border border-violet-100 bg-white/90 p-4 shadow-[0_8px_30px_-12px_rgba(99,102,241,0.15)] backdrop-blur-sm">
        <form
          onSubmit={(e) => e.preventDefault()}
          className="grid gap-3 md:grid-cols-[1.5fr_1fr_1fr]"
        >
          <div className="relative">
            <label htmlFor="pay-search" className="sr-only">
              Search payments
            </label>
            <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
            <input
              id="pay-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search payment ID, employee, or description..."
              className="h-11 w-full rounded-xl border border-slate-200 bg-white pl-10 pr-4 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-[#0a5cf0] focus:ring-2 focus:ring-blue-100"
            />
          </div>

          <div>
            <label htmlFor="pay-type-filter" className="sr-only">
              Filter by payment type
            </label>
            <select
              id="pay-type-filter"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as 'all' | PaymentType)}
              className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-700 outline-none transition focus:border-[#0a5cf0] focus:ring-2 focus:ring-blue-100"
            >
              <option value="all">All Payment Types</option>
              <option value="salary">Monthly Salary</option>
              <option value="task_payout">Task Payout</option>
              <option value="bonus">Performance Bonus</option>
              <option value="reimbursement">Reimbursement</option>
            </select>
          </div>

          <div>
            <label htmlFor="pay-status-filter" className="sr-only">
              Filter by payment status
            </label>
            <select
              id="pay-status-filter"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'all' | PaymentStatus)}
              className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-700 outline-none transition focus:border-[#0a5cf0] focus:ring-2 focus:ring-blue-100"
            >
              <option value="all">All Statuses</option>
              <option value="pending">Pending Review</option>
              <option value="supervisor_approved">Team Head Approved</option>
              <option value="paid">Paid</option>
              <option value="rejected">Declined</option>
            </select>
          </div>
        </form>
      </search>

      {/* Responsive Payments Table */}
      <div className="overflow-hidden rounded-2xl border border-violet-100 bg-white/95 shadow-[0_10px_40px_-15px_rgba(99,102,241,0.18)]">
        <div
          tabIndex={0}
          role="region"
          aria-labelledby="payments-table-heading"
          className="responsive-table-wrapper max-h-[620px]"
        >
          <table>
            <caption className="sr-only">
              Payments ledger with recipient, category, period, amount, approval status, and actions
            </caption>
            <thead>
              <tr className="border-b border-slate-200 bg-[#fbfbfe] text-left text-[11px] font-bold uppercase tracking-[0.12em] text-slate-500">
                <th scope="col" className="border-b border-slate-200 bg-[#fbfbfe] px-4 py-3.5">
                  Recipient &amp; ID
                </th>
                <th scope="col" className="border-b border-slate-200 bg-[#fbfbfe] px-3 py-3.5">
                  Type &amp; Period
                </th>
                <th scope="col" className="border-b border-slate-200 bg-[#fbfbfe] px-3 py-3.5">
                  Description
                </th>
                <th scope="col" className="border-b border-slate-200 bg-[#fbfbfe] px-3 py-3.5">
                  Amount
                </th>
                <th scope="col" className="border-b border-slate-200 bg-[#fbfbfe] px-3 py-3.5">
                  Status
                </th>
                <th
                  scope="col"
                  className="border-b border-slate-200 bg-[#fbfbfe] px-4 py-3.5 text-right"
                >
                  Workflow Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filteredPayments.map((payment) => {
                const emp = employees.find((e) => e.id === payment.employeeId)
                const statusMeta = PAYMENT_STATUS_META[payment.status]
                const canPay = canDisbursePayment(currentUser, payment)
                const canReject = canRejectPayment(currentUser, payment, employees)

                return (
                  <tr key={payment.id} className="hover:bg-slate-50/70">
                    <th scope="row" className="bg-white px-4 py-3.5 text-left font-normal">
                      <div className="flex items-center gap-3">
                        <span
                          className={`flex size-9 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br text-xs font-bold text-white ${emp?.avatarTone ?? 'from-sky-400 to-blue-600'}`}
                        >
                          {getInitials(emp?.name ?? 'UN')}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-[#141c2e]">
                            {emp?.name ?? 'Unknown'}
                          </p>
                          <p className="text-xs font-medium text-slate-400">
                            {payment.id} · {emp?.department ?? 'General'}
                          </p>
                          {currentUser.role === 'admin' && (
                            <p className="truncate text-[11px] font-medium text-violet-600">
                              {emp?.payoutDetails
                                ? formatPayoutSummary(emp.payoutDetails)
                                : 'No payment mode set'}
                            </p>
                          )}
                        </div>
                      </div>
                    </th>

                    <td data-label="Type & Period" className="whitespace-nowrap px-3 py-3.5">
                      <p className="font-semibold text-slate-800">
                        {PAYMENT_TYPE_LABELS[payment.type]}
                      </p>
                      <p className="text-xs text-slate-500">{payment.period}</p>
                    </td>

                    <td data-label="Description" className="max-w-[200px] px-3 py-3.5">
                      <p className="truncate text-slate-600" title={payment.description}>
                        {payment.description}
                      </p>
                      {payment.relatedTaskId && (
                        <span className="mt-1 inline-block rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                          Task {payment.relatedTaskId}
                        </span>
                      )}
                    </td>

                    <td data-label="Amount" className="whitespace-nowrap px-3 py-3.5">
                      <span className="text-base font-bold text-[#141c2e]">
                        {formatCurrency(payment.amount)}
                      </span>
                    </td>

                    <td data-label="Status" className="whitespace-nowrap px-3 py-3.5">
                      <span
                        className={`inline-flex whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-semibold ${statusMeta.badge}`}
                      >
                        {statusMeta.label}
                      </span>
                      {payment.paidAt && (
                        <p className="mt-1 text-[11px] text-slate-400">
                          Settled {payment.paidAt}
                        </p>
                      )}
                      {payment.utrNumber && (
                        <p className="mt-0.5 font-mono text-[11px] font-semibold text-emerald-700">
                          UTR: {payment.utrNumber}
                        </p>
                      )}
                    </td>

                    <td data-label="Workflow Actions" className="whitespace-nowrap px-4 py-3.5 text-right">
                      <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                        {canPay && (
                          <button
                            type="button"
                            onClick={() => openProcessModal(payment)}
                            className="inline-flex items-center gap-1 rounded-lg bg-gradient-to-r from-blue-600 via-sky-500 to-cyan-400 px-3 py-1.5 text-xs font-semibold text-white shadow-sm shadow-sky-500/20 hover:opacity-95"
                          >
                            <CheckCircle2 className="size-3.5" />
                            Process &amp; Pay
                          </button>
                        )}

                        {canReject && (
                          <button
                            type="button"
                            onClick={() => onReject(payment.id)}
                            className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                          >
                            <XCircle className="size-3.5" />
                            Decline
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => setReceiptTarget(payment)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:border-blue-200 hover:text-[#0a5cf0]"
                        >
                          <FileText className="size-3.5" />
                          Slip
                        </button>

                        {canDelete && (
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(payment)}
                            aria-label={`Delete payment ${payment.id}`}
                            className="inline-flex size-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 hover:border-rose-200 hover:text-rose-600"
                          >
                            <Trash2 className="size-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                )
              })}

              {filteredPayments.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center text-sm text-slate-500">
                    No payment records matched your filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create Payment / Claim Dialog */}
      <PortalDialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title={
          currentUser.role === 'employee'
            ? 'Submit Expense or Payout Claim'
            : 'Create Payment Entry'
        }
        subtitle={
          currentUser.role === 'employee'
            ? 'Your claim will be routed to your Team Head and Admin for approval.'
            : 'Schedule a salary, task payout, bonus, or reimbursement.'
        }
      >
        <form onSubmit={handleCreateSubmit} className="space-y-4">
          {formError && (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-semibold text-rose-700"
            >
              {formError}
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="pay-form-recipient" className="mb-1.5 block text-xs font-semibold text-slate-700">
                Recipient
              </label>
              <select
                id="pay-form-recipient"
                disabled={currentUser.role === 'employee'}
                value={formEmployeeId}
                onChange={(e) => setFormEmployeeId(e.target.value)}
                className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none focus:border-[#0a5cf0] disabled:bg-slate-50 disabled:text-slate-500"
              >
                {eligibleRecipients.map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.name} ({emp.department})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="pay-form-type" className="mb-1.5 block text-xs font-semibold text-slate-700">
                Category
              </label>
              <select
                id="pay-form-type"
                value={formType}
                onChange={(e) => setFormType(e.target.value as PaymentType)}
                className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none focus:border-[#0a5cf0]"
              >
                {currentUser.role === 'admin' && <option value="salary">Monthly Salary</option>}
                <option value="task_payout">Task Payout</option>
                {currentUser.role !== 'employee' && (
                  <option value="bonus">Performance Bonus</option>
                )}
                <option value="reimbursement">Reimbursement</option>
              </select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="portal-field">
              <label htmlFor="pay-form-amount" className="mb-1.5 block text-xs font-semibold text-slate-700">
                Amount (₹) <span aria-hidden="true">*</span>
              </label>
              <input
                id="pay-form-amount"
                type="number"
                min={1}
                step={1}
                required
                value={formAmount}
                onChange={(e) => setFormAmount(e.target.value)}
                className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-900 outline-none focus:border-[#0a5cf0] focus:ring-2 focus:ring-blue-100"
              />
              <p className="error-msg">Enter a positive amount.</p>
            </div>

            <div>
              <label htmlFor="pay-form-period" className="mb-1.5 block text-xs font-semibold text-slate-700">
                Billing Period / Label
              </label>
              <input
                id="pay-form-period"
                type="text"
                value={formPeriod}
                onChange={(e) => setFormPeriod(e.target.value)}
                placeholder="e.g. Dec 2026"
                className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-900 outline-none focus:border-[#0a5cf0]"
              />
            </div>
          </div>

          <div>
            <label htmlFor="pay-form-task" className="mb-1.5 block text-xs font-semibold text-slate-700">
              Linked Task (optional)
            </label>
            <select
              id="pay-form-task"
              value={formTaskId}
              onChange={(e) => setFormTaskId(e.target.value)}
              className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none focus:border-[#0a5cf0]"
            >
              <option value="">None</option>
              {tasks
                .filter((t) => t.assigneeId === formEmployeeId || currentUser.role !== 'employee')
                .map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.id} — {t.title}
                  </option>
                ))}
            </select>
          </div>

          <div className="portal-field">
            <label htmlFor="pay-form-desc" className="mb-1.5 block text-xs font-semibold text-slate-700">
              Description / Justification <span aria-hidden="true">*</span>
            </label>
            <textarea
              id="pay-form-desc"
              rows={3}
              required
              value={formDescription}
              onChange={(e) => setFormDescription(e.target.value)}
              placeholder="Explain milestone deliverable, bonus reason, or expense receipt..."
              className="w-full rounded-xl border border-slate-200 bg-white p-3 text-sm text-slate-900 outline-none focus:border-[#0a5cf0] focus:ring-2 focus:ring-blue-100"
            />
            <p className="error-msg">Description is required.</p>
          </div>

          <div className="flex justify-end gap-3 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-2 rounded-xl bg-[#0a5cf0] px-5 py-2.5 text-sm font-semibold text-white shadow-md shadow-blue-500/25 hover:bg-[#084fd0]"
            >
              <BadgeDollarSign className="size-4" />
              {currentUser.role === 'employee' ? 'Submit Claim' : 'Create Entry'}
            </button>
          </div>
        </form>
      </PortalDialog>

      {/* Run Payroll Batch Dialog (Admin) */}
      <PortalDialog
        open={payrollOpen}
        onClose={() => setPayrollOpen(false)}
        title="Run Monthly Payroll Batch"
        subtitle="Generate salary entries for active employees not yet scheduled for the cycle."
      >
        <form onSubmit={handlePayrollSubmit} className="space-y-4">
          <div>
            <label htmlFor="payroll-period-input" className="mb-1.5 block text-xs font-semibold text-slate-700">
              Payroll Period
            </label>
            <input
              id="payroll-period-input"
              type="text"
              required
              value={payrollPeriod}
              onChange={(e) => setPayrollPeriod(e.target.value)}
              className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-900 outline-none focus:border-[#0a5cf0]"
            />
          </div>

          <div className="rounded-xl border border-slate-200 bg-[#fbfbfe] p-4">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Preview ({activeEmployeesMissingPayroll.length} employees queued)
            </p>
            {activeEmployeesMissingPayroll.length > 0 ? (
              <ul className="mt-2.5 max-h-44 space-y-1.5 overflow-y-auto text-xs text-slate-700">
                {activeEmployeesMissingPayroll.map((emp) => (
                  <li key={emp.id} className="flex justify-between gap-2">
                    <span>
                      {emp.name} <span className="text-slate-400">({emp.department})</span>
                    </span>
                    <span className="font-semibold text-[#141c2e]">
                      {formatCurrency(emp.monthlySalary)}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-xs text-slate-500">
                All active employees already have salary entries for {payrollPeriod}.
              </p>
            )}
          </div>

          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setPayrollOpen(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={activeEmployeesMissingPayroll.length === 0}
              className="rounded-xl bg-[#0a5cf0] px-5 py-2 text-sm font-semibold text-white hover:bg-[#084fd0] disabled:cursor-not-allowed disabled:opacity-50"
            >
              Queue {activeEmployeesMissingPayroll.length} Salaries
            </button>
          </div>
        </form>
      </PortalDialog>

      {/* Payment Slip / Receipt Dialog */}
      <PortalDialog
        open={receiptTarget !== null}
        onClose={() => setReceiptTarget(null)}
        title={receiptTarget ? `Payment Slip — ${receiptTarget.id}` : 'Payment Slip'}
        subtitle="Audit trail & disbursement breakdown"
      >
        {receiptTarget && (() => {
          const emp = employees.find((e) => e.id === receiptTarget.employeeId)
          const requester = employees.find((e) => e.id === receiptTarget.requestedById)
          const supervisor = employees.find(
            (e) => e.id === receiptTarget.supervisorApprovedById,
          )
          const statusMeta = PAYMENT_STATUS_META[receiptTarget.status]

          return (
            <div className="space-y-4 text-sm">
              <div className="flex items-center justify-between rounded-2xl bg-[#0a0f24] p-5 text-white">
                <div>
                  <p className="text-xs uppercase tracking-widest text-sky-300">
                    {PAYMENT_TYPE_LABELS[receiptTarget.type]}
                  </p>
                  <p className="mt-1 text-3xl font-bold">
                    {formatCurrency(receiptTarget.amount)}
                  </p>
                </div>
                <span
                  className={`rounded-full border px-3 py-1 text-xs font-semibold ${statusMeta.badge}`}
                >
                  {statusMeta.label}
                </span>
              </div>

              <dl className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white px-4">
                <div className="flex justify-between py-3">
                  <dt className="text-slate-500">Recipient</dt>
                  <dd className="font-semibold text-[#141c2e]">
                    {emp?.name ?? 'Unknown'} ({emp?.department})
                  </dd>
                </div>
                <div className="flex justify-between py-3">
                  <dt className="text-slate-500">Period</dt>
                  <dd className="font-medium text-slate-800">{receiptTarget.period}</dd>
                </div>
                <div className="flex justify-between py-3">
                  <dt className="text-slate-500">Requested By</dt>
                  <dd className="font-medium text-slate-800">
                    {requester?.name ?? 'System'} ({receiptTarget.createdAt})
                  </dd>
                </div>
                <div className="flex justify-between py-3">
                  <dt className="text-slate-500">Team Head Sign-Off</dt>
                  <dd className="font-medium text-slate-800">
                    {supervisor ? supervisor.name : 'Pending / Direct Admin'}
                  </dd>
                </div>
                <div className="flex justify-between py-3">
                  <dt className="text-slate-500">Payment Mode</dt>
                  <dd className="font-medium text-slate-800">
                    {receiptTarget.payoutModeSnapshot
                      ? PAYOUT_MODE_LABELS[receiptTarget.payoutModeSnapshot]
                      : emp?.payoutDetails
                        ? PAYOUT_MODE_LABELS[emp.payoutDetails.mode]
                        : 'Not specified'}
                  </dd>
                </div>
                <div className="flex justify-between gap-4 py-3">
                  <dt className="text-slate-500">Destination</dt>
                  <dd className="text-right font-medium text-slate-800">
                    {receiptTarget.payoutDestinationSnapshot ??
                      (emp?.payoutDetails ? formatPayoutSummary(emp.payoutDetails) : '—')}
                  </dd>
                </div>
                <div className="flex justify-between py-3">
                  <dt className="text-slate-500">UTR / Reference</dt>
                  <dd className="font-mono font-semibold text-emerald-700">
                    {receiptTarget.utrNumber ?? 'Pending settlement'}
                  </dd>
                </div>
                <div className="flex justify-between py-3">
                  <dt className="text-slate-500">Disbursed Date</dt>
                  <dd className="font-medium text-slate-800">
                    {receiptTarget.paidAt ?? 'Not yet disbursed'}
                  </dd>
                </div>
              </dl>

              <div className="rounded-xl bg-[#fbfbfe] p-3.5 text-xs leading-relaxed text-slate-600">
                <span className="font-semibold text-[#141c2e]">Notes: </span>
                {receiptTarget.description}
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  autoFocus
                  onClick={() => setReceiptTarget(null)}
                  className="rounded-xl bg-[#0a5cf0] px-5 py-2 text-sm font-semibold text-white hover:bg-[#084fd0]"
                >
                  Done
                </button>
              </div>
            </div>
          )
        })()}
      </PortalDialog>

      {/* Employee Update Receiving Payment Mode Dialog */}
      <PortalDialog
        open={payoutOpen}
        onClose={() => setPayoutOpen(false)}
        title="Receiving Payment Mode"
        subtitle="Configure how you want to receive salaries, milestone payouts, and reimbursements."
      >
        <form onSubmit={handleSavePayoutSubmit} className="space-y-4">
          {payoutError && (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-semibold text-rose-700"
            >
              {payoutError}
            </div>
          )}

          <div>
            <label htmlFor="payout-mode-select" className="mb-1.5 block text-xs font-semibold text-slate-700">
              Payment Mode <span aria-hidden="true">*</span>
            </label>
            <select
              id="payout-mode-select"
              value={payoutMode}
              onChange={(e) => {
                setPayoutMode(e.target.value as PayoutMode)
                setPayoutError('')
              }}
              className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none focus:border-[#0a5cf0]"
            >
              <option value="bank_transfer">Bank Transfer (NEFT / IMPS / Wire)</option>
              <option value="upi">UPI ID</option>
              <option value="paypal">PayPal</option>
              <option value="wise">Wise</option>
            </select>
          </div>

          <div className="portal-field">
            <label htmlFor="payout-holder-input" className="mb-1.5 block text-xs font-semibold text-slate-700">
              Account Holder Name <span aria-hidden="true">*</span>
            </label>
            <input
              id="payout-holder-input"
              type="text"
              required
              value={accountHolderName}
              onChange={(e) => setAccountHolderName(e.target.value)}
              className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-900 outline-none focus:border-[#0a5cf0] focus:ring-2 focus:ring-blue-100"
            />
          </div>

          {payoutMode === 'bank_transfer' && (
            <div className="space-y-3 rounded-2xl border border-slate-200 bg-[#fbfbfe] p-4">
              <div>
                <label htmlFor="payout-bank-name" className="mb-1 block text-xs font-semibold text-slate-700">
                  Bank Name <span aria-hidden="true">*</span>
                </label>
                <input
                  id="payout-bank-name"
                  type="text"
                  required
                  value={bankName}
                  onChange={(e) => setBankName(e.target.value)}
                  placeholder="e.g. HDFC Bank"
                  className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none focus:border-[#0a5cf0]"
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="payout-account-num" className="mb-1 block text-xs font-semibold text-slate-700">
                    Account Number <span aria-hidden="true">*</span>
                  </label>
                  <input
                    id="payout-account-num"
                    type="text"
                    required
                    value={accountNumber}
                    onChange={(e) => setAccountNumber(e.target.value)}
                    placeholder="e.g. 50100482910422"
                    className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 font-mono text-sm text-slate-900 outline-none focus:border-[#0a5cf0]"
                  />
                </div>
                <div>
                  <label htmlFor="payout-ifsc" className="mb-1 block text-xs font-semibold text-slate-700">
                    IFSC / Routing Code <span aria-hidden="true">*</span>
                  </label>
                  <input
                    id="payout-ifsc"
                    type="text"
                    required
                    value={ifscOrRouting}
                    onChange={(e) => setIfscOrRouting(e.target.value)}
                    placeholder="e.g. HDFC0001204"
                    className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 font-mono text-sm uppercase text-slate-900 outline-none focus:border-[#0a5cf0]"
                  />
                </div>
              </div>
            </div>
          )}

          {payoutMode === 'upi' && (
            <div className="rounded-2xl border border-slate-200 bg-[#fbfbfe] p-4">
              <label htmlFor="payout-upi-id" className="mb-1 block text-xs font-semibold text-slate-700">
                UPI ID <span aria-hidden="true">*</span>
              </label>
              <input
                id="payout-upi-id"
                type="text"
                required
                value={upiId}
                onChange={(e) => setUpiId(e.target.value)}
                placeholder="e.g. name@okhdfcbank"
                className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none focus:border-[#0a5cf0]"
              />
            </div>
          )}

          {(payoutMode === 'paypal' || payoutMode === 'wise') && (
            <div className="rounded-2xl border border-slate-200 bg-[#fbfbfe] p-4">
              <label htmlFor="payout-handle" className="mb-1 block text-xs font-semibold text-slate-700">
                {payoutMode === 'paypal' ? 'PayPal Email' : 'Wise Email / Tag'}{' '}
                <span aria-hidden="true">*</span>
              </label>
              <input
                id="payout-handle"
                type="text"
                required
                value={payoutHandle}
                onChange={(e) => setPayoutHandle(e.target.value)}
                placeholder="e.g. name@example.com"
                className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none focus:border-[#0a5cf0]"
              />
            </div>
          )}

          {payoutMode !== 'upi' && (
            <div className="rounded-2xl border border-sky-100 bg-sky-50/40 p-4">
              <label
                htmlFor="payout-optional-upi"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                UPI ID (Optional — also enable instant UPI payouts)
              </label>
              <input
                id="payout-optional-upi"
                type="text"
                value={upiId}
                onChange={(e) => {
                  setUpiId(e.target.value)
                  setPayoutError('')
                }}
                placeholder="e.g. name@okhdfcbank"
                className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 outline-none focus:border-[#0a5cf0]"
              />
            </div>
          )}

          <div className="flex justify-end gap-3 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={() => setPayoutOpen(false)}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-2 rounded-xl bg-[#0a5cf0] px-5 py-2.5 text-sm font-semibold text-white shadow-md shadow-blue-500/25 hover:bg-[#084fd0]"
            >
              <Wallet className="size-4" />
              Save Payment Mode
            </button>
          </div>
        </form>
      </PortalDialog>

      {/* Admin Process Payment & Enter UTR Number Dialog */}
      <PortalDialog
        open={processTarget !== null}
        onClose={() => setProcessTarget(null)}
        title={processTarget ? `Process Payment — ${processTarget.id}` : 'Process Payment'}
        subtitle="Review the employee's payment details, complete the transfer, and enter the UTR number."
      >
        {processTarget && (() => {
          const emp = employees.find((e) => e.id === processTarget.employeeId)
          const pd = emp?.payoutDetails

          return (
            <form onSubmit={handleProcessSubmit} className="space-y-4">
              {utrError && (
                <div
                  role="alert"
                  className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-semibold text-rose-700"
                >
                  {utrError}
                </div>
              )}

              <div className="flex items-center justify-between rounded-2xl bg-[#0a0f24] p-4 text-white">
                <div>
                  <p className="text-xs uppercase tracking-wider text-sky-300">
                    {PAYMENT_TYPE_LABELS[processTarget.type]} · {processTarget.period}
                  </p>
                  <p className="mt-0.5 text-base font-bold">{emp?.name ?? 'Unknown'}</p>
                  <p className="text-xs text-slate-300">{processTarget.description}</p>
                </div>
                <span className="text-2xl font-bold text-cyan-300">
                  {formatCurrency(processTarget.amount)}
                </span>
              </div>

              {/* Employee Receiving Payment Details */}
              <div className="rounded-2xl border border-violet-100 bg-[#fbfbfe] p-4">
                <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.12em] text-slate-500">
                  <Building2 className="size-3.5 text-[#0a5cf0]" />
                  Employee Payment Details
                </p>

                {pd ? (
                  <dl className="mt-3 space-y-2 text-xs">
                    <div className="flex justify-between gap-3">
                      <dt className="text-slate-500">Payment Mode</dt>
                      <dd className="font-bold text-[#141c2e]">
                        {PAYOUT_MODE_LABELS[pd.mode]}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-3">
                      <dt className="text-slate-500">Account Holder</dt>
                      <dd className="font-semibold text-slate-800">{pd.accountHolderName}</dd>
                    </div>
                    {pd.mode === 'bank_transfer' && (
                      <>
                        <div className="flex justify-between gap-3">
                          <dt className="text-slate-500">Bank Name</dt>
                          <dd className="font-semibold text-slate-800">{pd.bankName}</dd>
                        </div>
                        <div className="flex justify-between gap-3">
                          <dt className="text-slate-500">Account Number</dt>
                          <dd className="font-mono font-bold text-[#141c2e]">
                            {pd.accountNumber}
                          </dd>
                        </div>
                        <div className="flex justify-between gap-3">
                          <dt className="text-slate-500">IFSC / Routing Code</dt>
                          <dd className="font-mono font-bold text-[#141c2e]">
                            {pd.ifscOrRouting}
                          </dd>
                        </div>
                      </>
                    )}
                    {pd.upiId && (
                      <div className="flex justify-between gap-3">
                        <dt className="text-slate-500">UPI ID</dt>
                        <dd className="font-mono font-bold text-[#141c2e]">{pd.upiId}</dd>
                      </div>
                    )}
                    {(pd.mode === 'paypal' || pd.mode === 'wise') && (
                      <div className="flex justify-between gap-3">
                        <dt className="text-slate-500">
                          {pd.mode === 'paypal' ? 'PayPal Email' : 'Wise Handle'}
                        </dt>
                        <dd className="font-semibold text-[#141c2e]">{pd.payoutHandle}</dd>
                      </div>
                    )}
                  </dl>
                ) : (
                  <div className="mt-2.5 flex items-start gap-2.5 rounded-xl border border-orange-200 bg-orange-50 p-3 text-xs text-orange-800">
                    <AlertTriangle className="mt-0.5 size-4 shrink-0 text-orange-600" />
                    <span>
                      <strong>{emp?.name ?? 'This employee'}</strong> has not configured a
                      payment mode yet. Ask them to update their payment mode in the Payments tab,
                      or enter the UTR if settled externally.
                    </span>
                  </div>
                )}
              </div>

              {/* UTR Number Input */}
              <div className="portal-field">
                <label
                  htmlFor="process-utr-input"
                  className="mb-1 block text-xs font-semibold text-slate-700"
                >
                  UTR / Bank Transaction Reference Number <span aria-hidden="true">*</span>
                </label>
                <p className="mb-1.5 text-xs text-slate-500">
                  Enter the UTR or payout reference number received after transferring the funds.
                </p>
                <input
                  id="process-utr-input"
                  type="text"
                  required
                  minLength={6}
                  autoFocus
                  value={utrInput}
                  onChange={(e) => {
                    setUtrInput(e.target.value)
                    setUtrError('')
                  }}
                  placeholder="e.g. HDFCN26348912044"
                  className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 font-mono text-sm uppercase text-slate-900 outline-none focus:border-[#0a5cf0] focus:ring-2 focus:ring-blue-100"
                />
              </div>

              <div className="flex justify-end gap-3 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => setProcessTarget(null)}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-blue-600 via-sky-500 to-cyan-400 px-5 py-2.5 text-sm font-semibold text-white shadow-md shadow-sky-500/25 hover:opacity-95"
                >
                  <CheckCircle2 className="size-4" />
                  Confirm Paid &amp; Save UTR
                </button>
              </div>
            </form>
          )
        })()}
      </PortalDialog>
      {/* Delete Payment Entry Confirmation */}
      <PortalDialog
        open={deleteTarget !== null}
        onClose={() => setDeleteTarget(null)}
        title="Delete Payment Entry?"
        subtitle="This permanently removes the selected ledger record."
      >
        {deleteTarget && (() => {
          const emp = employees.find((e) => e.id === deleteTarget.employeeId)
          return (
            <div className="space-y-5">
              <p className="text-sm text-slate-600">
                Delete <strong className="text-[#141c2e]">{deleteTarget.id}</strong> (
                {PAYMENT_TYPE_LABELS[deleteTarget.type]} ·{' '}
                <strong className="text-[#141c2e]">{formatCurrency(deleteTarget.amount)}</strong>) for{' '}
                <strong className="text-[#141c2e]">{emp?.name ?? 'Unknown'}</strong>?
              </p>

              {deleteTarget.status === 'paid' && (
                <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
                  <AlertTriangle className="mt-0.5 size-4 shrink-0 text-amber-600" />
                  <span>
                    This entry is already marked Paid
                    {deleteTarget.utrNumber ? ` (UTR: ${deleteTarget.utrNumber})` : ''}. Deleting it
                    will remove the settlement record from payroll totals.
                  </span>
                </div>
              )}

              <div className="flex justify-end gap-3 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  autoFocus
                  onClick={() => setDeleteTarget(null)}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    const id = deleteTarget.id
                    setDeleteTarget(null)
                    await onDeletePayment(id)
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700"
                >
                  <Trash2 className="size-4" />
                  Delete Entry
                </button>
              </div>
            </div>
          )
        })()}
      </PortalDialog>
    </div>
  )
}
