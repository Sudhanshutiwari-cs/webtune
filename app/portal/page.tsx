import type { Metadata } from 'next'
import { PortalApp } from '@/components/portal/portal-app'

export const metadata: Metadata = {
  title: 'Operations Portal — Webtune Digitals',
  description:
    'Employee management, task management, and payment management with Admin, Supervisor (Team Head), and Employee roles.',
}

export default function PortalPage() {
  return <PortalApp />
}
