'use client';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/components/providers';
import { Loading } from '@/components/ui';
import { homeFor } from '@/lib/format';

export default function Home() {
  const { user, loading } = useAuth();
  const router = useRouter();
  useEffect(() => {
    if (!loading) router.replace(homeFor(user));
  }, [user, loading, router]);
  return <Loading />;
}
