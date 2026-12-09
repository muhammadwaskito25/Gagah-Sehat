import Link from 'next/link'

/** Logo wordmark klien. `ink` untuk latar terang, `white` untuk latar gelap. `size` = tinggi dalam px. */
export function LogoMark({ size = 36, tone = 'ink', label = '' }: { size?: number; tone?: 'ink' | 'white'; label?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={tone === 'white' ? '/logo-white.png' : '/logo-ink.png'}
      alt={label}
      aria-hidden={label ? undefined : true}
      width={Math.round((size * 869) / 403)}
      height={size}
      style={{ height: size, width: 'auto' }}
    />
  )
}

export function BrandLink({ name, href = '/' }: { name: string; href?: string }) {
  return (
    <Link href={href} className="flex items-center" aria-label={name}>
      <LogoMark size={40} />
    </Link>
  )
}
