'use client';
import { pointsFor, RULES, toRupees } from '@/domain/rules';
import { useI18n } from '@/i18n';
import { Card, Facts, Header } from '@/ui/kit';

const EXAMPLE_BILL = 1000;

export default function RulesPage() {
  const { t, num, rs } = useI18n();
  const words = t.counter.rules;
  return (
    <>
      <Header title={words.title} back="/counter/more/" />
      <p className="paper rounded-3xl bg-brand p-6 text-xl font-bold text-balance text-white">
        {words.example(rs(EXAMPLE_BILL), rs(toRupees(pointsFor(EXAMPLE_BILL))))}
      </p>
      <Card className="mt-3 px-5 py-2">
        <Facts
          rows={[
            [words.earn, words.earnValue(rs(RULES.rupeesPerPoint))],
            [words.worth, words.worthValue(num(RULES.pointsPerRupee))],
            [words.min, words.minValue(num(RULES.minRedeem), rs(toRupees(RULES.minRedeem)))],
            [words.cap, words.capValue(Math.round(RULES.billCap * 100))],
            [words.unlock, words.days(RULES.cooldownDays)],
            [words.expiry, words.days(RULES.expiryDays)],
          ]}
        />
      </Card>
      <p className="mt-3 rounded-3xl bg-mint-deep p-5">{words.withDiscount}</p>
      <h2 className="mt-6 mb-2 text-lg font-semibold">{words.levels}</h2>
      <Card className="px-5 py-2">
        <Facts rows={(['silver', 'gold'] as const).map((tier) => [t.tier[tier], words.from(num(RULES.tiers[tier]))])} />
      </Card>
      <p className="mt-4 text-soft">{words.note}</p>
    </>
  );
}
