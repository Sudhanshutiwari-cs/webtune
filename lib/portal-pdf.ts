export type CredSheetPdfRow = {
  name: string
  role: string
  department: string
  status: string
  email: string
  passwordLabel: string
}

function escapePdfText(input: string): string {
  return input
    .replace(/[^\x20-\x7E]/g, '-')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)')
}

function truncateText(input: string, maxChars: number): string {
  if (input.length <= maxChars) return input
  return `${input.slice(0, Math.max(1, maxChars - 3))}...`
}

export function buildCredentialsPdfBytes(rows: CredSheetPdfRow[]): Uint8Array {
  const pageWidth = 595
  const pageHeight = 842
  const rowsPerPage = 22
  const chunks: CredSheetPdfRow[][] = []
  for (let i = 0; i < rows.length; i += rowsPerPage) {
    chunks.push(rows.slice(i, i + rowsPerPage))
  }
  if (chunks.length === 0) chunks.push([])

  const objects: string[] = []
  // 1: Catalog, 2: Pages, 3: Helvetica, 4: Helvetica-Bold, 5: Courier
  const pageObjectIds: number[] = []
  let nextObjId = 6

  const contentObjBodies: Array<{ id: number; stream: string }> = []

  chunks.forEach((pageRows, pageIdx) => {
    const pageObjId = nextObjId++
    const contentObjId = nextObjId++
    pageObjectIds.push(pageObjId)

    const ops: string[] = []
    // Navy header banner
    ops.push('0.039 0.059 0.141 rg 36 742 523 64 re f')
    // Cyan accent bar
    ops.push('0.145 0.682 0.961 rg 36 739 523 3 re f')

    // Header text
    ops.push('BT /F2 9 Tf 0.404 0.910 0.976 rg 50 788 Td (WEBTUNE DIGITALS - OPERATIONS SUITE) Tj ET')
    ops.push('BT /F2 16 Tf 1 1 1 rg 50 768 Td (Team Portal Login Credential Sheet) Tj ET')
    ops.push(
      `BT /F1 8.5 Tf 0.796 0.835 0.882 rg 50 752 Td (${escapePdfText(
        `Routes: /login | /portal | /dashboard   |   Page ${pageIdx + 1} of ${chunks.length}`,
      )}) Tj ET`,
    )

    // Table Header
    let y = 708
    ops.push('0.984 0.984 0.996 rg 36 696 523 22 re f')
    ops.push('0.886 0.910 0.941 RG 0.7 w 36 696 523 22 re S')
    ops.push('BT /F2 8 Tf 0.278 0.333 0.412 rg 44 704 Td (MEMBER) Tj ET')
    ops.push('BT /F2 8 Tf 0.278 0.333 0.412 rg 152 704 Td (ROLE & TEAM) Tj ET')
    ops.push('BT /F2 8 Tf 0.278 0.333 0.412 rg 276 704 Td (STATUS) Tj ET')
    ops.push('BT /F2 8 Tf 0.278 0.333 0.412 rg 326 704 Td (WORK EMAIL) Tj ET')
    ops.push('BT /F2 8 Tf 0.278 0.333 0.412 rg 466 704 Td (PASSWORD / AUTH) Tj ET')

    y = 676
    for (let rIdx = 0; rIdx < pageRows.length; rIdx++) {
      const row = pageRows[rIdx]
      const rowBottom = y - 8
      if (rIdx % 2 === 1) {
        ops.push(`0.984 0.984 0.996 rg 36 ${rowBottom} 523 24 re f`)
      }
      ops.push(`0.886 0.910 0.941 RG 0.5 w 36 ${rowBottom} m 559 ${rowBottom} l S`)

      ops.push(
        `BT /F2 8.5 Tf 0.078 0.110 0.180 rg 44 ${y + 3} Td (${escapePdfText(
          truncateText(row.name, 22),
        )}) Tj ET`,
      )
      ops.push(
        `BT /F1 8 Tf 0.278 0.333 0.412 rg 152 ${y + 5} Td (${escapePdfText(
          truncateText(row.role, 24),
        )}) Tj ET`,
      )
      ops.push(
        `BT /F1 7.2 Tf 0.392 0.455 0.545 rg 152 ${y - 4} Td (${escapePdfText(
          truncateText(row.department, 24),
        )}) Tj ET`,
      )
      ops.push(
        `BT /F1 8 Tf 0.078 0.110 0.180 rg 276 ${y + 3} Td (${escapePdfText(
          truncateText(row.status, 10),
        )}) Tj ET`,
      )
      ops.push(
        `BT /F3 7.5 Tf 0.078 0.110 0.180 rg 326 ${y + 3} Td (${escapePdfText(
          truncateText(row.email, 29),
        )}) Tj ET`,
      )
      ops.push(
        `BT /F3 7.5 Tf 0.078 0.110 0.180 rg 466 ${y + 3} Td (${escapePdfText(
          truncateText(row.passwordLabel, 20),
        )}) Tj ET`,
      )

      y -= 24
    }

    // Footer note
    ops.push(
      'BT /F1 7.5 Tf 0.392 0.455 0.545 rg 36 32 Td (Generated from Webtune Digitals Operations Portal - Admin Cred Sheet) Tj ET',
    )

    contentObjBodies.push({ id: contentObjId, stream: ops.join('\n') })
  })

  objects.push('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n')
  objects.push(
    `2 0 obj\n<< /Type /Pages /Kids [${pageObjectIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageObjectIds.length} >>\nendobj\n`,
  )
  objects.push('3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n')
  objects.push('4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n')
  objects.push('5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Courier >>\nendobj\n')

  for (let i = 0; i < pageObjectIds.length; i++) {
    const pId = pageObjectIds[i]
    const c = contentObjBodies[i]
    objects.push(
      `${pId} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWidth} ${pageHeight}] /Resources << /Font << /F1 3 0 R /F2 4 0 R /F3 5 0 R >> >> /Contents ${c.id} 0 R >>\nendobj\n`,
    )
    objects.push(
      `${c.id} 0 obj\n<< /Length ${c.stream.length} >>\nstream\n${c.stream}\nendstream\nendobj\n`,
    )
  }

  const encoder = new TextEncoder()
  const parts: Uint8Array[] = [encoder.encode('%PDF-1.4\n')]
  const offsets: number[] = [0]
  let currentOffset = parts[0].length

  for (const objStr of objects) {
    offsets.push(currentOffset)
    const bytes = encoder.encode(objStr)
    parts.push(bytes)
    currentOffset += bytes.length
  }

  const xrefOffset = currentOffset
  const xrefLines = [`xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`]
  for (let i = 1; i < offsets.length; i++) {
    xrefLines.push(`${String(offsets[i]).padStart(10, '0')} 00000 n \n`)
  }
  xrefLines.push(
    `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`,
  )
  parts.push(encoder.encode(xrefLines.join('')))

  const totalLen = parts.reduce((sum, p) => sum + p.length, 0)
  const output = new Uint8Array(totalLen)
  let pos = 0
  for (const p of parts) {
    output.set(p, pos)
    pos += p.length
  }
  return output
}

export function downloadCredentialsPdf(rows: CredSheetPdfRow[]): void {
  const bytes = buildCredentialsPdfBytes(rows)
  const copy = new Uint8Array(bytes.byteLength)
  copy.set(bytes)
  const blob = new Blob([copy.buffer], { type: 'application/pdf' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = 'webtune-login-credentials.pdf'
  a.click()
  URL.revokeObjectURL(url)
}
