/** Panduan singkat memasang situs ke layar utama HP. Lipat/buka dengan <details>, tanpa JavaScript. */
export default function AddToHome() {
  return (
    <details className="group border-t border-white/15">
      <summary className="mx-auto flex max-w-6xl cursor-pointer list-none items-center justify-between gap-3 px-5 py-4 font-bold text-white/90 marker:hidden [&::-webkit-details-marker]:hidden">
        Pasang di layar utama HP
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0 transition group-open:rotate-180">
          <path d="m6 9 6 6 6-6" />
        </svg>
      </summary>
      <div className="mx-auto grid max-w-6xl gap-6 px-5 pb-8 text-sm text-white/85 sm:grid-cols-2">
        <div>
          <p className="font-bold text-white">iPhone (Safari)</p>
          <ol className="mt-2 list-decimal space-y-1.5 pl-5 marker:font-bold">
            <li>Buka situs ini di Safari.</li>
            <li>Ketuk tombol Bagikan, ikon kotak dengan panah ke atas di bagian bawah.</li>
            <li>Gulir ke bawah, pilih “Tambahkan ke Layar Utama”.</li>
            <li>Ketuk Tambah di pojok kanan atas.</li>
          </ol>
        </div>
        <div>
          <p className="font-bold text-white">Android (Chrome)</p>
          <ol className="mt-2 list-decimal space-y-1.5 pl-5 marker:font-bold">
            <li>Buka situs ini di Chrome.</li>
            <li>Ketuk menu titik tiga di pojok kanan atas.</li>
            <li>Pilih “Tambahkan ke layar utama” atau “Instal aplikasi”.</li>
            <li>Ketuk Tambahkan atau Instal.</li>
          </ol>
        </div>
        <p className="text-white/70 sm:col-span-2">Setelah terpasang, ikonnya muncul seperti aplikasi biasa, tinggal ketuk untuk membuka halaman utama.</p>
      </div>
    </details>
  )
}
