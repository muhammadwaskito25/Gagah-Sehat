import Link from 'next/link'

/** Logo: kotak anggur bersudut bulat dengan segitiga "play" dan satu bulatan jeruk. */
export function LogoMark({ size = 36 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true">
      <rect x="1.5" y="1.5" width="37" height="37" rx="12" fill="#5A3CF0" stroke="#16123A" strokeWidth="3" />
      <path d="M15 11.5v17a1 1 0 0 0 1.5.9l14-8.5a1 1 0 0 0 0-1.8l-14-8.5a1 1 0 0 0-1.5.9Z" fill="#FAF9FC" />
      <circle cx="29.5" cy="10.5" r="4" fill="#FF6B2C" stroke="#16123A" strokeWidth="2.5" />
    </svg>
  )
}

export function BrandLink({ name, href = '/' }: { name: string; href?: string }) {
  return (
    <Link href={href} className="flex items-center gap-2.5">
      <LogoMark />
      <span className="font-display text-xl font-extrabold tracking-tight">{name}</span>
    </Link>
  )
}
