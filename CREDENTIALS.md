# Webtune Digitals — Operations Portal Credential Sheet

**Portal URLs:**
- **Website Home:** `/`
- **Login Portal:** `/login`
- **Operations Portal:** `/portal` (automatically opens Login screen if signed out)
- **Dashboard Redirect:** `/dashboard` -> redirects to `/portal`

---

## Team Login Credentials (Initial Seed Accounts)

> **Note:** All 8 accounts below are provisioned in **Supabase Auth** (`https://uyxwyinrbakuoxwmunfb.supabase.co`) and linked to `public.employees`. Update passwords anytime via **Header → Password** or **Admin → Employees → Creds**.

| Role | Name | Title | Team / Department | Status | Work Email (Login ID) | Initial Password |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Firm Owner (Admin)** | Hemang Asthana | Firm Owner | Leadership | `active` | `hemang@webtunedigitals.com` | `Admin@2026` |
| **Supervisor (Team Head)** | Meera Nair | Team Head — SEO & Content | SEO & Content | `active` | `meera@webtunedigitals.com` | `Team@2026` |
| **Supervisor (Team Head)** | Rohan Deshmukh | Team Head — Web & CRO | Web & CRO | `active` | `rohan@webtunedigitals.com` | `Team@2026` |
| **Employee** | Ananya Verma | Senior SEO Strategist | SEO & Content | `active` | `ananya@webtunedigitals.com` | `Work@2026` |
| **Employee** | Kabir Sharma | Content & Keyword Specialist | SEO & Content | `active` | `kabir@webtunedigitals.com` | `Work@2026` |
| **Employee** | Diya Patel | Full-Stack Web Developer | Web & CRO | `active` | `diya@webtunedigitals.com` | `Work@2026` |
| **Employee** | Vikram Joshi | CRO & A/B Experimentation Lead | Web & CRO | `on_leave` | `vikram@webtunedigitals.com` | `Work@2026` |
| **Employee** | Neha Kapoor | Paid Search Specialist | Paid Media | `active` | `neha@webtunedigitals.com` | `Work@2026` |

---

## Role Access Summary

| Module | Admin | Supervisor (Team Head) | Employee |
| :--- | :--- | :--- | :--- |
| **Employees** | Full directory, Add Employee + Create Creds, Reset Passwords, Edit, Remove | View team & direct reports, Edit direct reports' status/location | Sees **Teammate Name & Team Name only** (same department) |
| **Tasks** | Create, Edit, Assign, Review Deliverables & Approve (`completed`) | Assign/reassign team tasks (cannot create or approve) | Toggle **Online**, run task timer, upload files/links & submit for review |
| **Payments (INR `₹`)** | Full payroll, view employee Bank/UPI details, enter **UTR** & mark Paid | **No access** (hidden in nav & blocked by RLS) | Set Bank / **Add UPI** payout mode, view own payouts & submit claims |

---

## Creating & Resetting Credentials (Admin Workflow)
1. Sign in at `/login` or `/portal` as **Admin** (`hemang@webtunedigitals.com`).
2. Open the **Employees** tab and click **Add Employee**.
3. Fill in profile details and use or regenerate the **Initial Password** under **Portal Login Credentials** (optionally check *"Require employee to set a new personal password on first sign-in"*).
4. Submit to provision both the Supabase Auth user and `public.employees` record, then copy the invite from the **Employee Added & Credentials Created** dialog.
5. To reset an existing employee's password or revoke access, use **Creds** (reset password) or set Status to **Inactive** in **Edit**.
