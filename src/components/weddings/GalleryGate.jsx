import { coupleNames, formatWeddingDate } from '../../utils/weddings';
import PasswordForm from './PasswordForm';
import WeddingCountdown from './WeddingCountdown';
import WeddingHero from './WeddingHero';

/** What guests see before the password: the couple, the date and one field. */
export default function GalleryGate({ wedding, onUnlock }) {
  return (
    <>
    <WeddingHero
      couple
      hero={{
        label: formatWeddingDate(wedding.date),
        headline: coupleNames(wedding),
        subheadline: wedding.intro,
        imageUrl: wedding.coverUrl,
      }}
    >
      <PasswordForm label="Enter the password to open this wedding" buttonText="Open" onUnlock={onUnlock} />
    </WeddingHero>
    <WeddingCountdown wedding={wedding} />
    </>
  );
}
