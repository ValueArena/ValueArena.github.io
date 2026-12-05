import { pageMetadata } from '@/lib/metadata';
import { ConstitutionReview } from '@/components/ConstitutionReview';

export const metadata = pageMetadata(
  'Review a constitution — ValueArena',
  'Help check the constitutions EigenBench judges models against: read one, rate how faithfully it captures its tradition, and suggest fixes.',
  '/contribute/',
);

export default function ContributePage() {
  return <div className="research-index contribute-page">
    <header className="research-page-head contribute-head">
      <p className="contribute-kicker">Contribute</p>
      <h1>Review a constitution</h1>
      <p>Every score on ValueArena measures how well a model&rsquo;s answers fit a written constitution. Before a new set of constitutions is frozen, we want people who know these traditions to check them. If you work on philosophy, religion, AI character or AI ethics, or you live by one of these traditions, your review helps.</p>
    </header>
    <ConstitutionReview />
  </div>;
}
