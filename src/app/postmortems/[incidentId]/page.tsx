'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { ArrowLeft, ExternalLink } from '@/components/icons';
import { PostmortemEditor } from '@/components/postmortem/PostmortemEditor';

export default function PostmortemDetailPage() {
  const { incidentId } = useParams<{ incidentId: string }>();

  return (
    <>
      <div className="page-header">
        <div>
          <div className="breadcrumb">
            <Link href="/postmortems" className="back-link">
              <ArrowLeft /> Postmortems
            </Link>
            <span className="breadcrumb-sep">/</span>
            <Link href={`/incidents/${incidentId}`} className="breadcrumb-link">
              Ver incidente <ExternalLink />
            </Link>
          </div>
          <h1 className="page-title" style={{ marginTop: 10 }}>
            Postmortem
          </h1>
          <p className="page-subtitle">Incidente {incidentId}</p>
        </div>
      </div>

      <PostmortemEditor incidentId={incidentId} />
    </>
  );
}
