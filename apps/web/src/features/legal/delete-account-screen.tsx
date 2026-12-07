import { ContactLink, LegalPage } from './legal-page';

/**
 * Public account-deletion instructions. Google Play's Data safety form needs a
 * deletion URL that loads without installing the app, so this can't sit
 * behind sign-in.
 */
export function DeleteAccountScreen() {
  return (
    <LegalPage
      title="Delete your account"
      subtitle="You can permanently delete your Scoreboard account at any time, from the app or by email."
    >
      <h2>From the app</h2>
      <ol>
        <li>Open Scoreboard and sign in</li>
        <li>
          Go to your <strong>Profile</strong>
        </li>
        <li>
          Scroll to <strong>Delete account</strong>
        </li>
        <li>
          Type <strong>DELETE</strong> to confirm
        </li>
      </ol>
      <p>
        Or open{' '}
        <a href="https://scoreboard.beejaysoft.com/profile">
          scoreboard.beejaysoft.com/profile
        </a>{' '}
        in a browser.
      </p>

      <h2>What gets deleted</h2>
      <ul>
        <li>Your profile, photo and sign-in</li>
        <li>Every match you own, with its scores</li>
        <li>Shared overlay and scoreboard links for those matches</li>
        <li>Player names saved on the device you delete from</li>
      </ul>

      <h2>What is kept</h2>
      <p>
        Matches scored without signing in aren't linked to any account, so
        deleting an account doesn't remove them. If you'd like one removed,
        email us its link and we will delete it.
      </p>

      <h2>By email</h2>
      <p>
        If you can't sign in, email <ContactLink /> from the address on your
        account with the subject <strong>Delete my account</strong>. We will
        confirm and delete it within 30 days.
      </p>
    </LegalPage>
  );
}
