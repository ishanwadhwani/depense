"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import clsx from "clsx";
import {
  FiCheck,
  FiDivide,
  FiPlus,
  FiRepeat,
  FiShuffle,
  FiSmartphone,
  FiUser,
  FiUsers,
  FiCreditCard,
  FiTrendingUp,
} from "react-icons/fi";

import { ButtonLink } from "@/components/ui/Button";
import { Collapse, Reveal } from "@/components/ui/Misc";
import { useAuth } from "@/context/AuthContext";
import { SITE } from "@/utils/site";
import { EASE_OUT } from "@/utils/motion";

function SectionHeading({ eyebrow, title, children }: { eyebrow: string; title: string; children?: React.ReactNode }) {
  return (
    <Reveal className="mx-auto max-w-2xl text-center">
      <div className="eyebrow">{eyebrow}</div>
      <h2 className="mt-3 text-3xl font-semibold tracking-[-0.025em] text-balance text-fg sm:text-4xl">{title}</h2>
      {children && <p className="mt-4 text-[17px] leading-7 text-pretty text-muted">{children}</p>}
    </Reveal>
  );
}

/* ------------------------------- How it works ------------------------------ */

const STEPS = [
  {
    icon: FiUsers,
    title: "Make a group",
    body: "Name it after the trip, the flat or the team, then send friends an invite link on WhatsApp or anywhere else.",
  },
  {
    icon: FiDivide,
    title: "Add expenses",
    body: "Enter the amount and who paid. Split it equally, or type the exact amount for each person.",
  },
  {
    icon: FiRepeat,
    title: "Settle up",
    body: "See who owes whom. When someone pays, record it and the balances update for everyone.",
  },
];

export function HowItWorks() {
  return (
    <section id="how-it-works" className="scroll-mt-20 py-20 sm:py-28">
      <div className="mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8">
        <SectionHeading eyebrow="How it works" title="Three steps, and the maths is done for you" />
        <ol className="relative mt-14 grid gap-5 md:grid-cols-3">
          {STEPS.map((step, i) => (
            <Reveal key={step.title} delay={i * 0.1}>
              <li className="card card-hover h-full list-none p-6">
                <div className="flex items-center justify-between">
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-soft text-lg text-brand">
                    <step.icon />
                  </span>
                  <span className="tnum text-sm font-semibold text-subtle">0{i + 1}</span>
                </div>
                <h3 className="mt-5 text-lg font-semibold text-fg">{step.title}</h3>
                <p className="mt-2 text-[15px] leading-7 text-muted">{step.body}</p>
              </li>
            </Reveal>
          ))}
        </ol>
      </div>
    </section>
  );
}

/* --------------------------------- Features -------------------------------- */

const FEATURES = [
  {
    icon: FiDivide,
    title: "Equal or exact splits",
    body: "Split between everyone or only the people who were there. When it was not even, enter each person's amount.",
  },
  {
    icon: FiTrendingUp,
    title: "Balances you can read at a glance",
    body: "Green means money is coming back to you. Red means you owe. Every amount also says it in words.",
  },
  {
    icon: FiShuffle,
    title: "Fewer payments",
    body: "Simplify debts works out the smallest set of payments that settles the whole group.",
  },
  {
    icon: FiCreditCard,
    title: "Record payments",
    body: "Paid someone back by UPI or cash? Record it and everyone sees the new balance.",
  },
  {
    icon: FiUser,
    title: "Personal spending too",
    body: "Keep your own expenses next to your group ones and see where your money went.",
  },
  {
    icon: FiSmartphone,
    title: "Made for your phone",
    body: "Works in any browser, in light or dark mode. There is no app to install.",
  },
];

export function Features() {
  return (
    <section id="features" className="scroll-mt-20 border-y border-line bg-surface py-20 sm:py-28">
      <div className="mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8">
        <SectionHeading eyebrow="Features" title="Everything a shared tab needs, nothing it does not">
          Depense does one job: keep shared money clear, so nobody has to remember who paid for what.
        </SectionHeading>
        <div className="mt-14 grid gap-px overflow-hidden rounded-2xl border border-line bg-line sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map((f, i) => (
            <Reveal key={f.title} delay={(i % 3) * 0.08} className="bg-surface">
              <div className="group h-full p-6 transition-colors duration-300 hover:bg-surface-2/60 sm:p-7">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-line bg-surface text-brand shadow-xs transition-transform duration-500 ease-out-expo group-hover:-translate-y-0.5">
                  <f.icon />
                </span>
                <h3 className="mt-5 font-semibold text-fg">{f.title}</h3>
                <p className="mt-2 text-[15px] leading-7 text-muted">{f.body}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

/* --------------------------------- Pricing --------------------------------- */

const INCLUDED = [
  "Unlimited groups",
  `Up to ${SITE.maxGroupMembers} people in each group`,
  `${SITE.dailyGroupLimit} group entries a day for each person`,
  "Unlimited personal expenses",
  "Equal and exact splits, and simplified payments",
  "Light and dark mode",
];

export function Pricing() {
  const { isLoggedIn } = useAuth();
  return (
    <section id="pricing" className="scroll-mt-20 py-20 sm:py-28">
      <div className="mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8">
        <SectionHeading eyebrow="Pricing" title="Free while Depense is in beta">
          There are no paid plans right now. The one limit is on group entries, which keeps the beta fast for
          everyone.
        </SectionHeading>
        <Reveal className="mx-auto mt-12 max-w-md">
          <div className="card relative overflow-hidden p-7 shadow-md sm:p-8">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-24 -right-20 h-56 w-56 rounded-full bg-brand opacity-[0.12] blur-3xl"
            />
            <div className="relative">
              <div className="flex items-center justify-between">
                <h3 className="font-semibold text-fg">Beta</h3>
                <span className="rounded-full bg-pos-soft px-2.5 py-1 text-xs font-medium text-pos">Available now</span>
              </div>
              <div className="mt-4 flex items-baseline gap-1.5">
                <span className="tnum text-5xl font-semibold tracking-tight text-fg">₹0</span>
                <span className="text-sm text-muted">a month</span>
              </div>
              <ul className="mt-7 space-y-3">
                {INCLUDED.map((item) => (
                  <li key={item} className="flex items-start gap-3 text-[15px] text-fg">
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand">
                      <FiCheck size={12} />
                    </span>
                    {item}
                  </li>
                ))}
              </ul>
              <ButtonLink href={isLoggedIn ? "/groups" : "/auth/signup"} size="lg" className="mt-8 w-full">
                {isLoggedIn ? "Open your groups" : "Create a free account"}
              </ButtonLink>
              <p className="mt-3 text-center text-xs text-subtle">
                Group entries are expenses and payments. The count resets at midnight, India time.
              </p>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}

/* ----------------------------------- FAQ ----------------------------------- */

const FAQS = [
  {
    q: "What is Depense?",
    a: "A simple way to keep track of shared expenses. You add what you paid and who it was for, and Depense keeps everyone's balance up to date.",
  },
  {
    q: "How do I add someone to a group?",
    a: "Open the group and tap Invite to get a link. Send it on WhatsApp, by text or as a QR code. Your friend signs up or logs in and joins with one tap. Links stop working after 7 days, and you can turn one off at any time. People who already have an account can also be added by their email.",
  },
  {
    q: "Does Depense move money?",
    a: "No. Depense keeps track of who owes what. You pay each other however you like, by UPI, cash or bank transfer, and then record the payment so the balances update.",
  },
  {
    q: "What does Simplify debts do?",
    a: "It works out the smallest number of payments that settles the whole group. Your expenses stay exactly as they were. Only the suggested payments change.",
  },
  {
    q: "Can I leave a group?",
    a: "Yes, once your balance in that group is zero. If you still owe money or are owed money, settle that first. The group can only be deleted when everyone is settled.",
  },
  {
    q: "Is there a limit?",
    a: `While Depense is in beta, each person can add up to ${SITE.dailyGroupLimit} group entries a day. That covers expenses and payments. Personal expenses have no daily limit.`,
  },
  {
    q: "Can I delete my account?",
    a: "Yes, from your profile, once you are settled in every group. Your personal expenses are deleted. Your group entries stay so the other members' balances remain correct, and your name is replaced with \"Deleted user\".",
  },
];

export function Faq() {
  const [open, setOpen] = useState<number | null>(0);
  return (
    <section id="faq" className="scroll-mt-20 border-t border-line bg-surface py-20 sm:py-28">
      <div className="mx-auto w-full max-w-3xl px-4 sm:px-6 lg:px-8">
        <SectionHeading eyebrow="FAQ" title="Questions people ask" />
        <Reveal className="mt-12">
          <ul className="divide-y divide-line rounded-2xl border border-line bg-bg/40">
            {FAQS.map((item, i) => {
              const isOpen = open === i;
              return (
                <li key={item.q}>
                  <button
                    type="button"
                    onClick={() => setOpen(isOpen ? null : i)}
                    aria-expanded={isOpen}
                    className="flex w-full items-center justify-between gap-4 px-5 py-5 text-left sm:px-6"
                  >
                    <span className="text-[15px] font-medium text-fg sm:text-base">{item.q}</span>
                    <motion.span
                      animate={{ rotate: isOpen ? 45 : 0 }}
                      transition={{ duration: 0.3, ease: EASE_OUT }}
                      className={clsx(
                        "flex h-8 w-8 shrink-0 items-center justify-center rounded-full border transition-colors",
                        isOpen ? "border-brand bg-brand text-on-brand" : "border-line text-muted"
                      )}
                    >
                      <FiPlus size={15} />
                    </motion.span>
                  </button>
                  <Collapse open={isOpen}>
                    <p className="px-5 pb-5 text-[15px] leading-7 text-muted sm:px-6">{item.a}</p>
                  </Collapse>
                </li>
              );
            })}
          </ul>
        </Reveal>
        <p className="mt-8 text-center text-sm text-muted">
          Something else?{" "}
          <a href={`mailto:${SITE.contactEmail}`} className="link">
            Send us an email
          </a>
          .
        </p>
      </div>
    </section>
  );
}

/* -------------------------------- Final CTA -------------------------------- */

export function FinalCta() {
  const { isLoggedIn } = useAuth();
  return (
    <section className="py-20 sm:py-28">
      <div className="mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8">
        <Reveal>
          <div className="relative overflow-hidden rounded-3xl bg-brand px-6 py-14 text-center text-on-brand sm:px-12 sm:py-20">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 opacity-30 [background:radial-gradient(600px_circle_at_20%_0%,rgba(255,255,255,0.35),transparent_60%),radial-gradient(500px_circle_at_90%_100%,rgba(255,255,255,0.25),transparent_60%)]"
            />
            <h2 className="relative mx-auto max-w-2xl text-3xl font-semibold tracking-[-0.025em] text-balance sm:text-4xl">
              Start your first group before the next bill arrives
            </h2>
            <p className="relative mx-auto mt-4 max-w-lg text-[17px] leading-7 opacity-85">
              It is free, and your friends only need to sign up with their email to be added.
            </p>
            <div className="relative mt-8 flex justify-center">
              <ButtonLink
                href={isLoggedIn ? "/groups" : "/auth/signup"}
                size="lg"
                variant="secondary"
                className="border-transparent shadow-lg"
              >
                {isLoggedIn ? "Open your groups" : "Get started free"}
              </ButtonLink>
            </div>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
