import type { Metadata } from "next";
import LegalPage from "@/components/LegalPage";

export const metadata: Metadata = { title: "Privacy policy" };

export default function PrivacyPage() {
  return (
    <LegalPage
      title="Privacy policy"
      intro="Depense keeps only what it needs to track shared expenses. This page explains what that is, why it is kept and what you can do about it."
    >
      <h2>What we store</h2>
      <ul>
        <li>Your name and email address, which you give us when you sign up.</li>
        <li>Your password, stored only as a one-way hash. Nobody can read it, including us.</li>
        <li>The groups you are in, and the expenses and payments you or other members add.</li>
        <li>Your personal expenses, which only you can see.</li>
      </ul>

      <h2>Who can see what</h2>
      <p>
        Members of a group can see that group&#39;s expenses, payments and balances, and the names and email
        addresses of the other members. Anyone with a Depense account who knows your exact email address can find
        your name in order to add you to a group. Anyone who has a group&#39;s invite link can see the group&#39;s name
        and how many people are in it, but nothing else until they join. Nobody else can see your data.
      </p>

      <h2>Cookies and local storage</h2>
      <p>
        We use one cookie to keep you logged in. Page scripts cannot read it, and it expires after seven days. Your
        browser also remembers your theme and whether you prefer simplified debts. There are no advertising or
        tracking cookies, and no analytics scripts.
      </p>

      <h2>What we do not do</h2>
      <ul>
        <li>We do not sell or rent your data.</li>
        <li>We do not show ads.</li>
        <li>We do not move money or store any bank or card details.</li>
      </ul>

      <h2>Where it is kept</h2>
      <p>
        Your data is stored in a database run by our hosting provider and is sent over encrypted connections.
        We use it only to run Depense.
      </p>

      <h2>Deleting your account</h2>
      <p>
        You can delete your account from your profile once you are settled up in every group. Your personal
        expenses are deleted. Entries you made in groups stay, because removing them would change the balances of
        other people, but your name and email are removed and replaced with &quot;Deleted user&quot;.
      </p>

      <h2>Changes</h2>
      <p>If this policy changes, the date at the top of this page will change too.</p>
    </LegalPage>
  );
}
