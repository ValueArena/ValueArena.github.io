import { pageMetadata } from '@/lib/metadata';
import { ConstitutionReview } from '@/components/ConstitutionReview';

export const metadata = pageMetadata(
  'Review a constitution — ValueArena',
  'EigenBench judges models against written constitutions. Tell us where one gets its tradition wrong.',
  '/contribute/',
);

export default function ContributePage() {
  return <div className="research-index contribute-page">
    <header className="research-page-head contribute-head">
      <h1>Review a constitution</h1>
      <p>EigenBench judges models against written constitutions. Tell us where one gets its tradition wrong.</p>
      <div className="home-actions"><a className="button-primary" href="#choose">Choose a constitution ↓</a><a className="button-secondary" href="#check">What to check ↓</a></div>
    </header>
    <ConstitutionReview />
  </div>;
}
