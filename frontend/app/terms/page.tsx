import type { Metadata } from "next";
import LegalPage from "@/components/LegalPage";
import { SITE } from "@/utils/site";

export const metadata: Metadata = { title: "Terms of use" };

export default function TermsPage() {
  return (
    <LegalPage
      title="Terms of use"
      intro="These terms cover your use of Depense. They are short on purpose. By creating an account you agree to them."
    >
      <h2>What Depense is</h2>
      <p>
        Depense is a tool for recording shared expenses and working out who owes whom. It does not move money,
        hold money or process payments. Any payment between you and other people happens outside Depense and is
        between you and them.
      </p>

      <h2>Beta</h2>
      <p>
        Depense is in beta and free to use. While in beta, each person can add up to {SITE.dailyGroupLimit} group
        entries a day. Features may change, and the service may sometimes be unavailable.
      </p>

      <h2>Your account</h2>
      <ul>
        <li>Give your real name and an email address you use, so friends can find you.</li>
        <li>Keep your password to yourself. You are responsible for what is done with your account.</li>
        <li>You can delete your account at any time from your profile, once you are settled up.</li>
      </ul>

      <h2>Fair use</h2>
      <ul>
        <li>Only add people who know you and expect to share costs with you.</li>
        <li>Do not enter false expenses to mislead other members.</li>
        <li>Do not try to break, overload or get around the limits of the service.</li>
      </ul>
      <p>We may suspend accounts that break these rules.</p>

      <h2>Accuracy</h2>
      <p>
        Balances are worked out from the entries that you and your group members add. Please check important
        amounts before paying anyone. Depense is provided as it is, and we are not responsible for losses caused by
        wrong entries or by the service being unavailable.
      </p>

      <h2>Changes</h2>
      <p>If these terms change, the date at the top of this page will change too.</p>
    </LegalPage>
  );
}
