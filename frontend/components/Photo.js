/* eslint-disable @next/next/no-img-element */
import Icon from './Icon';
import { categoryIcon } from '@/lib/format';

/** Miniatura del prodotto: la foto se c'è, altrimenti l'icona della categoria. */
export function Thumb({ product, size = 52 }) {
  const style = { width: size, height: size };
  if (product?.immagine) return <img className="thumb" src={product.immagine} alt="" style={style} loading="lazy" />;
  return (
    <span className="thumb" style={style} aria-hidden="true">
      <Icon name={categoryIcon(product?.category?.nome)} size={Math.round(size * 0.45)} stroke={1.6} />
    </span>
  );
}
