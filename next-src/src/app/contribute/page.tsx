import { pageMetadata } from '@/lib/metadata';
import { ConstitutionReview } from '@/components/ConstitutionReview';

export const metadata = pageMetadata(
  'Review a constitution — ValueArena',
  'Read how a tradition was written down for AI judges, and tell us what it gets wrong.',
  '/contribute/',
);

export default function ContributePage() {
  return <div className="research-index contribute-page">
    <ConstitutionReview />
  </div>;
}
