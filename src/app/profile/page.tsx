'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import MascotLoader from '@/components/common/MascotLoader';

export default function ProfileRedirectPage() {
  const router = useRouter();

  useEffect(() => {
    router.replace('/dashboard?tab=profile');
  }, [router]);

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col items-center justify-center p-6 text-slate-800">
      <MascotLoader
        variant="loading"
        size="md"
        title="Opening Your Profile"
        subtitle="Loading candidate verification and onboarding credentials..."
        showBadge={true}
      />
    </div>
  );
}
