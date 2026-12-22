import Image from 'next/image';

export function LoadingEmblem() {
  return <picture className="cc-loading-emblem">
    <source media="(prefers-reduced-motion: reduce)" srcSet="/cc-loading-emblem-static.webp" />
    <Image src="/cc-loading-emblem.gif" alt="" width={507} height={336} unoptimized />
  </picture>;
}

export default function StorefrontLoading({ message }: { message: string }) {
  return <div className="route-loading cc-route-loading" role="status">
    <LoadingEmblem />
    <strong>{message}</strong><div className="storefront-skeleton" aria-hidden="true">{[1,2,3].map(n=><div key={n}><span/><span/><span/></div>)}</div>
  </div>;
}
