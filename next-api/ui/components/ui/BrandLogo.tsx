import Image from 'next/image'

/**
 * Zennova symbol on a white rounded tile, so the blue layered-Z mark
 * stays clean on the navy sidebar / login background at small sizes.
 */
export function BrandLogo({ size = 44 }: { size?: number }) {
  return (
    <span
      className="flex shrink-0 items-center justify-center overflow-hidden rounded-xl bg-white"
      style={{ width: size, height: size }}
    >
      <Image
        src="/zennova-icon.png"
        alt="Zennova logo"
        width={256}
        height={325}
        className="h-[88%] w-auto object-contain"
        priority
      />
    </span>
  )
}
