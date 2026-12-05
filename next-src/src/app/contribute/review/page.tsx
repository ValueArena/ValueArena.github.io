import { pageMetadata } from '@/lib/metadata';
import { ConstitutionReviewPage } from '@/components/ConstitutionReview';

export const metadata = pageMetadata(
  'Write a review — ValueArena',
  'Rate a constitution on five checks and mark each criterion keep, revise or remove.',
  '/contribute/review/',
);

export default function ReviewPage() {
  return <div className="research-index contribute-page">
    <ConstitutionReviewPage />
  </div>;
}
