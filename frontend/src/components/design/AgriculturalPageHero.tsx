import type { ReactNode } from 'react';

interface AgriculturalPageHeroProps {
  category: string;
  title: string;
  description: string;
  imageSrc?: string;
  children?: ReactNode;
}

export function AgriculturalPageHero({ category, title, description, imageSrc, children }: AgriculturalPageHeroProps) {
  return (
    <section className="relative isolate rounded-2xl overflow-hidden bg-[#133825] text-white p-6 sm:p-8">
      {imageSrc && <img src={imageSrc} alt="" className="absolute inset-y-0 right-0 -z-20 w-full sm:w-2/3 h-full object-cover"/>}
      <div className="absolute inset-0 -z-10 bg-linear-to-r from-[#102f20] via-[#102f20]/90 to-[#102f20]/55"/>
      <p className="text-[11px] font-semibold tracking-[.15em] uppercase text-[#e0ee96]">{category}</p>
      <h1 className="mt-2 text-2xl sm:text-3xl font-semibold tracking-tight text-balance">{title}</h1>
      <p className="mt-2 max-w-xl text-sm text-white/90 leading-6">{description}</p>
      {children && <div className="mt-5 flex items-center gap-3 flex-wrap">{children}</div>}
    </section>
  );
}
