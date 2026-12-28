import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from 'pdf-lib'
import { formatDateId, formatRupiah } from '@/lib/types'

export interface LeaseContractPdfData {
  leaseId: string
  branchName: string
  branchAddress: string
  roomNumber: string
  floor: number
  tenantName: string
  tenantEmail: string
  tenantPhone: string
  billingCycleMonths: number
  rentAmount: number
  depositAmount: number
  startDate: string
  nextDueDate: string
}

export const KOST_RULES: string[] = [
  'Tarif sewa kamar bersifat All-In (sudah termasuk air bersih, listrik pemakaian wajar, WiFi, dan pengelolaan sampah) tanpa biaya meteran bulanan.',
  'Pembayaran sewa periode berikutnya jatuh tempo setiap tanggal masuk sesuai paket durasi yang dipilih. Pengingat otomatis dikirim pada H-3, H-2, dan H-1.',
  'Kost SCI Putri adalah hunian khusus putri. Tamu laki-laki dilarang memasuki area kamar penghuni dalam kondisi apa pun.',
  'Penghuni wajib menjaga ketenangan, kebersihan kamar serta area bersama, dan bertanggung jawab atas kerusakan inventaris akibat kelalaian pribadi.',
  'Dilarang keras membawa, menyimpan, atau menggunakan barang terlarang, minuman keras, senjata tajam, serta dilarang memelihara hewan di dalam kost.',
  'Penggunaan air galon dispenser dan gas dapur bersama bersifat gotong royong melalui menu Iuran Sukarela di portal penghuni.',
  'Penghuni yang berencana berhenti menyewa (checkout) wajib mengajukan permohonan melalui portal minimal 14 hari sebelum tanggal keluar.',
]

function toWinAnsiSafe(text: string): string {
  return text
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u2022/g, '-')
    .replace(/[^\x20-\xFF]/g, ' ')
}

function wrapText(
  text: string,
  font: PDFFont,
  fontSize: number,
  maxWidth: number
): string[] {
  const safe = toWinAnsiSafe(text)
  const words = safe.split(/\s+/).filter(Boolean)
  const lines: string[] = []
  let current = ''

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word
    if (font.widthOfTextAtSize(candidate, fontSize) <= maxWidth) {
      current = candidate
    } else {
      if (current) lines.push(current)
      current = word
    }
  }
  if (current) lines.push(current)
  return lines
}

function drawWrappedBlock(
  page: PDFPage,
  text: string,
  x: number,
  startY: number,
  maxWidth: number,
  font: PDFFont,
  fontSize: number,
  lineHeight: number,
  color: ReturnType<typeof rgb>
): number {
  const lines = wrapText(text, font, fontSize, maxWidth)
  let y = startY
  for (const line of lines) {
    page.drawText(line, { x, y, size: fontSize, font, color })
    y -= lineHeight
  }
  return y
}

export async function generateLeaseContractPdf(
  data: LeaseContractPdfData
): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create()
  const page = pdfDoc.addPage([595.28, 841.89]) // A4 Portrait
  const { width, height } = page.getSize()

  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica)
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold)

  const navy = rgb(19 / 255, 33 / 255, 71 / 255) // #132147
  const gold = rgb(203 / 255, 171 / 255, 88 / 255) // #CBAB58
  const darkText = rgb(30 / 255, 41 / 255, 59 / 255)
  const mutedText = rgb(91 / 255, 100 / 255, 120 / 255)
  const softBg = rgb(246 / 255, 245 / 255, 242 / 255)
  const borderCol = rgb(224 / 255, 227 / 255, 234 / 255)
  const white = rgb(1, 1, 1)

  const marginX = 48
  const contentWidth = width - marginX * 2

  // 1. Kop Header Banner (Deep Navy + Gold Strip)
  const headerHeight = 96
  page.drawRectangle({
    x: 0,
    y: height - headerHeight,
    width,
    height: headerHeight,
    color: navy,
  })
  page.drawRectangle({
    x: 0,
    y: height - headerHeight - 4,
    width,
    height: 4,
    color: gold,
  })

  page.drawText('KOST SCI PUTRI', {
    x: marginX,
    y: height - 42,
    size: 20,
    font: fontBold,
    color: white,
  })

  page.drawText(
    toWinAnsiSafe(`HUNIAN NYAMAN & TERPADU  |  ${data.branchName.toUpperCase()}`),
    {
      x: marginX,
      y: height - 60,
      size: 9,
      font: fontBold,
      color: gold,
    }
  )

  const addrText = toWinAnsiSafe(
    data.branchAddress || 'Manajemen Terpusat Kost SCI 1 - 4'
  )
  page.drawText(addrText.slice(0, 88), {
    x: marginX,
    y: height - 76,
    size: 8.5,
    font: fontRegular,
    color: rgb(210 / 255, 218 / 255, 232 / 255),
  })

  const docNo = `NO. KONTRAK: SCI-${data.leaseId.slice(0, 8).toUpperCase()}`
  const docNoWidth = fontBold.widthOfTextAtSize(docNo, 8.5)
  page.drawText(docNo, {
    x: width - marginX - docNoWidth,
    y: height - 40,
    size: 8.5,
    font: fontBold,
    color: gold,
  })

  // 2. Judul Dokumen
  let y = height - headerHeight - 36
  const title = 'SURAT PERJANJIAN SEWA KAMAR'
  const titleWidth = fontBold.widthOfTextAtSize(title, 14)
  page.drawText(title, {
    x: (width - titleWidth) / 2,
    y,
    size: 14,
    font: fontBold,
    color: navy,
  })

  y -= 16
  const subtitle = 'Perjanjian Sewa Hunian Bulanan / Berjangka All-In'
  const subWidth = fontRegular.widthOfTextAtSize(subtitle, 9.5)
  page.drawText(subtitle, {
    x: (width - subWidth) / 2,
    y,
    size: 9.5,
    font: fontRegular,
    color: mutedText,
  })

  // 3. Intro
  y -= 26
  y = drawWrappedBlock(
    page,
    `Pada tanggal ${formatDateId(data.startDate)}, telah disepakati perjanjian sewa kamar antara Pengelola ${data.branchName} (Pihak Pertama) dan Penghuni (Pihak Kedua) dengan rincian identitas dan ketentuan sewa sebagai berikut:`,
    marginX,
    y,
    contentWidth,
    fontRegular,
    9.5,
    14,
    darkText
  )

  // 4. Kotak Ringkasan Data Sewa
  y -= 10
  const boxHeight = 166
  page.drawRectangle({
    x: marginX,
    y: y - boxHeight,
    width: contentWidth,
    height: boxHeight,
    color: softBg,
    borderColor: borderCol,
    borderWidth: 1,
  })

  const rows: [string, string][] = [
    ['Nama Lengkap Penghuni', data.tenantName || '-'],
    ['Email / No. WhatsApp', `${data.tenantEmail}  |  ${data.tenantPhone || '-'}`],
    ['Cabang & Unit Kamar', `${data.branchName} - Kamar ${data.roomNumber} (Lantai ${data.floor})`],
    ['Paket Durasi Sewa', `${data.billingCycleMonths} Bulan (All-In: Air, Listrik Wajar, WiFi, Sampah)`],
    ['Nominal Tarif Paket', formatRupiah(data.rentAmount)],
    [
      'Uang Deposit (Jaminan)',
      data.depositAmount > 0 ? formatRupiah(data.depositAmount) : 'Rp 0 (Tidak diberlakukan)',
    ],
    [
      'Periode Mulai / Jatuh Tempo',
      `${formatDateId(data.startDate)}  s/d  ${formatDateId(data.nextDueDate)}`,
    ],
  ]

  let rowY = y - 22
  for (const [label, value] of rows) {
    page.drawText(toWinAnsiSafe(label), {
      x: marginX + 14,
      y: rowY,
      size: 9,
      font: fontBold,
      color: mutedText,
    })
    page.drawText(':', {
      x: marginX + 160,
      y: rowY,
      size: 9,
      font: fontBold,
      color: mutedText,
    })
    page.drawText(toWinAnsiSafe(value), {
      x: marginX + 170,
      y: rowY,
      size: 9.5,
      font: fontBold,
      color: navy,
    })
    rowY -= 21
  }

  // 5. Peraturan & Tata Tertib Kost
  y = y - boxHeight - 28
  page.drawText('PASAL TATA TERTIB & KETENTUAN SEWA', {
    x: marginX,
    y,
    size: 10.5,
    font: fontBold,
    color: navy,
  })

  y -= 6
  page.drawRectangle({
    x: marginX,
    y,
    width: 72,
    height: 2,
    color: gold,
  })

  y -= 18
  for (let i = 0; i < KOST_RULES.length; i++) {
    const numLabel = `${i + 1}.`
    page.drawText(numLabel, {
      x: marginX,
      y,
      size: 9,
      font: fontBold,
      color: navy,
    })
    y = drawWrappedBlock(
      page,
      KOST_RULES[i],
      marginX + 18,
      y,
      contentWidth - 18,
      fontRegular,
      9,
      13,
      darkText
    )
    y -= 5
  }

  // 6. Penutup & Blok Tanda Tangan
  y -= 10
  y = drawWrappedBlock(
    page,
    'Demikian Surat Perjanjian Sewa ini diterbitkan dan disetujui bersama untuk dipatuhi demi kenyamanan seluruh penghuni Kost SCI Putri.',
    marginX,
    y,
    contentWidth,
    fontRegular,
    9,
    13,
    mutedText
  )

  const sigTopY = Math.min(y - 22, 160)
  const leftColX = marginX + 20
  const rightColX = width - marginX - 180

  page.drawText('Pihak Pertama,', {
    x: leftColX,
    y: sigTopY,
    size: 9,
    font: fontRegular,
    color: mutedText,
  })
  page.drawText(toWinAnsiSafe(`Pengelola ${data.branchName}`), {
    x: leftColX,
    y: sigTopY - 13,
    size: 9.5,
    font: fontBold,
    color: navy,
  })

  page.drawText('Pihak Kedua,', {
    x: rightColX,
    y: sigTopY,
    size: 9,
    font: fontRegular,
    color: mutedText,
  })
  page.drawText('Penghuni Kost', {
    x: rightColX,
    y: sigTopY - 13,
    size: 9.5,
    font: fontBold,
    color: navy,
  })

  const sigLineY = sigTopY - 62
  page.drawLine({
    start: { x: leftColX, y: sigLineY },
    end: { x: leftColX + 150, y: sigLineY },
    thickness: 0.8,
    color: borderCol,
  })
  page.drawLine({
    start: { x: rightColX, y: sigLineY },
    end: { x: rightColX + 150, y: sigLineY },
    thickness: 0.8,
    color: borderCol,
  })

  page.drawText('Manajemen Kost SCI Putri', {
    x: leftColX,
    y: sigLineY - 14,
    size: 9,
    font: fontBold,
    color: navy,
  })
  page.drawText(toWinAnsiSafe(data.tenantName || 'Penghuni'), {
    x: rightColX,
    y: sigLineY - 14,
    size: 9,
    font: fontBold,
    color: navy,
  })

  // Footer
  page.drawLine({
    start: { x: marginX, y: 42 },
    end: { x: width - marginX, y: 42 },
    thickness: 0.5,
    color: borderCol,
  })
  page.drawText(
    'Dokumen ini diterbitkan secara elektronik oleh Sistem Manajemen Kost SCI Putri.',
    {
      x: marginX,
      y: 28,
      size: 7.5,
      font: fontRegular,
      color: mutedText,
    }
  )

  return pdfDoc.save()
}
