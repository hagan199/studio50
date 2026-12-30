import { coupleNames } from '../../utils/weddings';
import PasswordForm from './PasswordForm';
import WeddingCountdown from './WeddingCountdown';
import WeddingHero, { DateText } from './WeddingHero';

/** What guests see before the password: the couple, the date and one field. */
export default function GalleryGate({ wedding, onUnlock }) {
  return (
    <>
    <WeddingHero
      couple
      hero={{
        label: wedding.date && <DateText wedding={wedding} />,
        headline: coupleNames(wedding),
        subheadline: wedding.intro,
        slides: wedding.covers,
      }}
    >
      <PasswordForm label="Enter the password to open this wedding" buttonText="Open" onUnlock={onUnlock} />
    </WeddingHero>
    <WeddingCountdown wedding={wedding} />
    </>
  );
}
