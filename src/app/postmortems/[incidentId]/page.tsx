'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { PostmortemEditor } from '@/components/postmortem/PostmortemEditor';

export default function PostmortemDetailPage() {
  const { incidentId } = useParams<{ incidentId: string }>();

  return (
    <>
      <div className="toolbar">
        <Link href="/postmortems">← Volver a postmortems</Link>
        <Link href={`/incidents/${incidentId}`}>Ver incidente</Link>
      </div>
      <PostmortemEditor incidentId={incidentId} />
    </>
  );
}
