import Image from 'next/image'

const clients = [3, 4, 1, 10, 2, 9, 11, 12, 5, 6, 8, 7, 18, 17, 16]

function ClientLogoSet({ hidden = false }: { hidden?: boolean }) {
  return (
    <ul
      aria-label={hidden ? undefined : 'Our clients'}
      aria-hidden={hidden || undefined}
      className="logo-marquee-set"
    >
      {clients.map((id, index) => (
        <li
          key={`${hidden ? 'dup' : 'main'}-${id}`}
          className="relative h-24 w-36 shrink-0 sm:h-28 sm:w-44"
        >
          <Image
            src={`/clients/client-${id}.png`}
            alt={hidden ? '' : `Client logo ${index + 1}`}
            fill
            loading="eager"
            decoding="async"
            sizes="(min-width: 640px) 176px, 144px"
            className="scale-[1.25] object-contain"
          />
        </li>
      ))}
    </ul>
  )
}

export function LogoCloud() {
  return (
    <div className="mx-auto mt-10 max-w-[1160px]">
      <div className="logo-marquee-viewport py-3">
        <div className="logo-marquee-track">
          <ClientLogoSet />
          <ClientLogoSet hidden />
        </div>
      </div>
    </div>
  )
}
