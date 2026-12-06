import { dateLong, rupiah, timeRange } from './format'
import { minToHHMM } from './slots'
import { bookingTotal, type Booking, type BookingStatus } from './types'

export interface WaTemplate {
  id: string
  /** Nama pendek di tombol pilihan. */
  title: string
  text: string
}

export interface WaContext {
  brand: string
  roomName: string
  address: string
  /** Alamat situs untuk ajakan booking, mis. https://bookplayroom.vercel.app */
  siteUrl: string
}

const PAY: Record<string, string> = { cash: 'tunai', qris: 'QRIS', debit: 'debit', transfer: 'transfer' }
const join = (rows: (string | false | null | undefined)[]) => rows.filter((r) => r !== false && r !== null && r !== undefined).join('\n')

/** Template pesan WhatsApp untuk satu booking. Urutan = yang paling cocok dengan status booking di depan. */
export function waTemplates(b: Booking, c: WaContext): WaTemplate[] {
  const hi = b.customer_name && b.customer_name !== 'Walk-in' ? `Halo ${b.customer_name},` : 'Halo,'
  const when = `${dateLong(b.date)}, jam ${timeRange(b.start_min, b.end_min)}`
  const total = bookingTotal(b)
  const book = c.siteUrl ? `Booking lagi di ${c.siteUrl}` : 'Booking lagi lewat kasir'

  const all: Record<string, WaTemplate> = {
    konfirmasi: {
      id: 'konfirmasi', title: 'Konfirmasi booking',
      text: join([
        `${hi} booking kamu di ${c.brand} sudah kami terima.`, '',
        `Kode: ${b.code}`, `Ruangan: ${c.roomName}`, `Waktu: ${when}`, `Paket: ${b.package_name}`,
        `Total: ${rupiah(total)}, bayar di kasir saat datang.`,
        c.address && '', c.address && `Lokasi: ${c.address}`, '', 'Sampai ketemu!',
      ]),
    },
    pengingat: {
      id: 'pengingat', title: 'Pengingat jadwal',
      text: join([`${hi} mengingatkan jadwal main kamu di ${c.brand}:`, `${c.roomName}, ${when}.`, `Kode booking ${b.code}. Kami tunggu ya.`]),
    },
    telat: {
      id: 'telat', title: 'Belum datang',
      text: `${hi} booking kamu di ${c.brand} jam ${minToHHMM(b.start_min)} sudah mulai tapi kamu belum sampai. Masih jadi datang? Kabari kami ya supaya jadwalnya bisa diatur.`,
    },
    lokasi: {
      id: 'lokasi', title: 'Kirim lokasi',
      text: join([`${hi} ini lokasi ${c.brand}:`, c.address, '', 'Kalau bingung cari tempatnya, kabari kami ya.']),
    },
    habis: {
      id: 'habis', title: 'Waktu hampir habis',
      text: `${hi} sesi main kamu di ${c.roomName} selesai jam ${minToHHMM(b.end_min)}. Mau tambah waktu? Kabari kasir ya, bisa selama jam setelahnya masih kosong.`,
    },
    bukti: {
      id: 'bukti', title: 'Bukti bayar',
      text: join([
        `${hi} pembayaran kamu di ${c.brand} sudah kami terima.`, '',
        `Kode: ${b.code}`, `${c.roomName}, ${b.package_name}`,
        b.extra_price > 0 && `Tambahan waktu: ${rupiah(b.extra_price)}`,
        b.discount > 0 && `Diskon: -${rupiah(b.discount)}`,
        `Total: ${rupiah(total)}${b.pay_method ? ` (${PAY[b.pay_method] ?? b.pay_method})` : ''}`, '', 'Terima kasih!',
      ]),
    },
    terima: {
      id: 'terima', title: 'Terima kasih',
      text: join([`${hi} terima kasih sudah main di ${c.brand}! Kapan-kapan main lagi ya.`, c.siteUrl && `${book}.`]),
    },
    batal: {
      id: 'batal', title: 'Booking dibatalkan',
      text: `${hi} booking ${b.code} (${when}) di ${c.brand} sudah dibatalkan. Mau pilih jadwal lain? ${book} atau balas pesan ini.`,
    },
    tidak: {
      id: 'tidak', title: 'Tidak datang',
      text: `${hi} jadwal kamu ${when} di ${c.brand} belum sempat terpakai, jadi kami tandai tidak datang. Mau atur jadwal baru? ${book} atau balas pesan ini.`,
    },
    ulang: {
      id: 'ulang', title: 'Ajak main lagi',
      text: `${hi} kapan mau main lagi di ${c.brand}? ${book}, tinggal pilih jamnya.`,
    },
    kosong: { id: 'kosong', title: 'Tulis sendiri', text: hi },
  }

  const order: Record<BookingStatus, string[]> = {
    booked: ['konfirmasi', 'pengingat', 'telat', 'lokasi', 'batal'],
    playing: ['habis', 'bukti', 'terima'],
    done: ['bukti', 'terima', 'ulang'],
    cancelled: ['batal', 'ulang'],
    no_show: ['tidak', 'ulang'],
  }
  return [...order[b.status], 'kosong']
    .filter((id) => (id !== 'bukti' || b.paid) && (id !== 'lokasi' || !!c.address))
    .map((id) => all[id])
}
