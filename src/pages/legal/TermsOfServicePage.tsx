import React from 'react';
import { LegalLayout } from './LegalLayout';

interface LegalPageProps {
  onNavigate: (page: string) => void;
}

export const TermsOfServicePage: React.FC<LegalPageProps> = ({ onNavigate }) => {
  return (
    <LegalLayout kind="terms" title="Terms of Service" effective="December 1, 2026" onNavigate={onNavigate}>
        {/* Executive Summary */}
        <div className="lg-summary">
          <strong className="lg-summary-title">
            Terms & Agreement Summary
          </strong>
          <p>
            By using ECLAT CONNECT, you agree to these Terms of Service. ECLAT CONNECT acts solely as an introductory discovery venue connecting independent artisans, business owners, students, and buyers. Transactions, payments, and product inspections occur directly between the buyer and the vendor without middleman cuts.
          </p>
        </div>

        <section>
          <h2>
            1. Platform Nature & Overview
          </h2>
          <p>
            <strong>ECLAT CONNECT</strong> is a local discovery and direct-connection directory serving the Ladoke Akintola University of Technology (LAUTECH) campus and the wider Ogbomoso community in Oyo State, Nigeria.
          </p>
          <p>
            <strong>ECLAT CONNECT is solely an intermediary introductory platform.</strong> We do not manufacture, sell, store, deliver, or inspect physical items, pre-owned products, or artisan services. Any agreement, transaction, pricing negotiation, and exchange of funds occurs strictly between the user and the vendor.
          </p>
        </section>

        <section>
          <h2>
            2. User Eligibility & Account Responsibilities
          </h2>
          <p>By creating an account on ECLAT CONNECT, you represent and agree that:</p>
          <ul>
            <li>You will provide accurate, truthful, and complete information during registration.</li>
            <li>You are responsible for safeguarding your password and account credentials.</li>
            <li>You are responsible for all activities conducted under your registered account.</li>
            <li>You will promptly report any unauthorized use or security vulnerability to our administration team.</li>
          </ul>
        </section>

        <section>
          <h2>
            3. Vendor & Artisan Listing Standards
          </h2>
          <p>All registered businesses, artisans, and sellers must maintain high standards of commercial honesty:</p>
          <ul>
            <li>
              <strong>Truthful Representation:</strong> All listings must accurately depict the item or service, authentic pricing, and specific location hub (Under G, Bovas, Aroje, General, Takie, etc.). Bait-and-switch pricing or stolen photos are strictly prohibited.
            </li>
            <li>
              <strong>Administrative Approval:</strong> Provider profiles are subject to review and verification by the ECLAT CONNECT administration team prior to public directory indexing. We reserve the right to suspend or reject any listing that fails our quality and safety criteria.
            </li>
            <li>
              <strong>Availability Management:</strong> Vendors and sellers must promptly update pre-owned items and products to <code>AVAILABLE</code>, <code>RESERVED</code>, or <code>SOLD</code> to maintain platform accuracy.
            </li>
          </ul>
        </section>

        <section>
          <h2>
            4. Vendor and Artisan Onboarding
          </h2>
          <p>Vendors and artisans join ECLAT CONNECT in the following way:</p>
          <ul>
            <li>
              <strong>Email confirmation:</strong> After signing up, you must confirm your email address with the link or code we send you before you can sign in and manage your profile.
            </li>
            <li>
              <strong>Complete profile:</strong> Your profile is sent for review only when every required item is complete: your shop or work name, your category or main skill, a description of at least 30 characters, a phone number, a WhatsApp number, your area, a landmark customers know, and a photo of your shop or work.
            </li>
            <li>
              <strong>14-day deadline:</strong> You must complete your profile within 14 days of signing up. We remind you by email and in your dashboard before the deadline.
            </li>
            <li>
              <strong>Suspension:</strong> If your profile is still incomplete after 14 days, your account is suspended. While suspended, your profile is hidden from customers and you cannot list items, send quotes, or appear in search.
            </li>
            <li>
              <strong>Reactivation:</strong> To reactivate a suspended account, contact customer support at <a href="mailto:support@eclatconnect.com">support@eclatconnect.com</a>. Reactivation is currently free. Once reactivated, you have 7 days to complete your profile.
            </li>
            <li>
              <strong>Future changes:</strong> We may introduce a reactivation fee in the future. If we do, we will update these Terms and notify registered vendors and artisans before any fee applies.
            </li>
          </ul>
        </section>

        <section>
          <h2>
            5. Safety Precautions & In-Person Meeting Rules
          </h2>
          <p>
            Because ECLAT CONNECT facilitates direct local connections, users must exercise reasonable caution:
          </p>
          <ul>
            <li>
              <strong>Meet in Public Locations:</strong> When buying, selling, or hiring services, always arrange meetings in well-lit, populated public hubs around campus or town (such as Under G Gate, Bovas Axis, Aroje, General Hospital Roundabout, or Takie Square).
            </li>
            <li>
              <strong>Inspect Items Prior to Payment:</strong> Thoroughly inspect all physical goods (e.g. mobile phones, laptops, electronics, furniture, books) and confirm working condition before completing cash payments or bank transfers.
            </li>
            <li>
              <strong>Never Pay Upfront Advance Deposits:</strong> Do not transfer advance commitment fees or delivery deposits to unverified individuals before inspecting the item or meeting in person.
            </li>
          </ul>
        </section>

        <section>
          <h2>
            6. Prohibited Items & Conduct
          </h2>
          <p>The following listings, requests, and behaviors are strictly forbidden on ECLAT CONNECT:</p>
          <ul>
            <li>Stolen property, counterfeit items, or pirated media.</li>
            <li>Weapons, firearms, fireworks, or dangerous chemicals.</li>
            <li>Illegal narcotics, controlled substances, or unauthorized pharmaceuticals.</li>
            <li>Academic dishonesty services (impersonation, forged credentials, or exam malpractice assistance).</li>
            <li>Pornography, adult services, or sexually explicit content.</li>
            <li>Fraudulent investment schemes, pyramid schemes, or unsolicited commercial spamming.</li>
          </ul>
          <p>Violating accounts will be permanently terminated and reported to Nigerian law enforcement authorities.</p>
        </section>

        <section>
          <h2>
            7. In-App Chat & Telephone Communication Etiquette
          </h2>
          <p>
            Buyers and providers talk through ECLAT CONNECT&apos;s in-app chat (&quot;Chat now&quot;), and signed-in users may also call. Keep every deal in your ECLAT CONNECT chat, so that it can be reviewed if something goes wrong. Users agree to:
          </p>
          <ul>
            <li>Communicate respectfully and courteously with providers and customers.</li>
            <li>Clearly specify the product or service needed, and keep negotiations and agreements in the in-app chat.</li>
            <li>Refrain from abusive language, harassment, price manipulation threats, or unsolicited commercial broadcasts.</li>
          </ul>
        </section>

        <section>
          <h2>
            8. Reviews, Ratings & Content Moderation
          </h2>
          <p>
            Customers who have engaged with a provider may leave authentic reviews and star ratings. Reviews must reflect genuine personal experiences. ECLAT CONNECT reserves the right to moderate, hide, or remove reviews that contain profanity, hate speech, defamatory claims, or fabricated statements.
          </p>
        </section>

        <section>
          <h2>
            9. Limitation of Liability & Disclaimers
          </h2>
          <p>
            ECLAT CONNECT is provided on an &quot;AS IS&quot; and &quot;AS AVAILABLE&quot; basis without warranties of any kind. While our team actively verifies business registrations:
          </p>
          <ul>
            <li>We do not warrant the quality, fitness, safety, or legality of any item or service advertised by third-party providers.</li>
            <li>We are not a party to disputes, financial transactions, or agreements between buyers and sellers.</li>
            <li>To the maximum extent permitted by Nigerian law, ECLAT CONNECT disclaims all liability for direct, indirect, or consequential damages resulting from transactions conducted between users.</li>
          </ul>
        </section>

        <section>
          <h2>
            10. Governing Law
          </h2>
          <p>
            These Terms of Service are governed by and construed in accordance with the laws of Oyo State and the Federal Republic of Nigeria.
          </p>
        </section>

        <section>
          <h2>
            11. Contact Us
          </h2>
          <p>If you have any questions or require assistance regarding these Terms, please contact our team:</p>
          <div className="lg-contact">
            <div><strong>Entity:</strong> ECLAT CONNECT Administration</div>
            <div><strong>Coverage:</strong> LAUTECH & Ogbomoso Metropolis, Oyo State, Nigeria</div>
            <div><strong>Email:</strong> support@eclatconnect.com</div>
            <div><strong>Official WhatsApp:</strong> +234 814 472 5537</div>
            <div><strong>Website:</strong> <a href="https://eclatconnect.com">https://eclatconnect.com</a></div>
          </div>
        </section>
    </LegalLayout>
  );
};
