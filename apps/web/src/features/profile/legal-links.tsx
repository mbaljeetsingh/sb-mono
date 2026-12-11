import { FileText, Shield } from 'lucide-react';
import { LinkRow, RowGroup } from '@/components/mobile-more-sheet';

/** Privacy and Terms as settings rows: the app's Profile, signed in or out. */
export function LegalLinks() {
  return (
    <RowGroup>
      <LinkRow icon={Shield} to="/privacy">
        Privacy
      </LinkRow>
      <LinkRow icon={FileText} to="/terms">
        Terms
      </LinkRow>
    </RowGroup>
  );
}
