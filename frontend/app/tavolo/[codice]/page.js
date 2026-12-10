'use client';
import { useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useCart } from '@/components/Shop';
import { Loading } from '@/components/ui';

/** Indirizzo aperto dal QR del tavolo: ricorda il codice e porta all'area ordini. */
export default function TavoloQr() {
  const { codice } = useParams();
  const cart = useCart();
  const router = useRouter();
  useEffect(() => {
    if (!cart.ready) return;
    const c = String(codice || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12);
    if (c) cart.setCodice(c);
    router.replace('/ordina');
  }, [cart, codice, router]);
  return <Loading />;
}
