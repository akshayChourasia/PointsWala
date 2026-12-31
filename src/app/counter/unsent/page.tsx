'use client';
import { useQueryClient } from '@tanstack/react-query';
import { prettyPhone, SureButton } from '@/counter/ui';
import { sendUnsent } from '@/counter/unsent';
import { useI18n } from '@/i18n';
import { billSettled, showToast, useApp, useAppDispatch } from '@/store';
import { Button, Card, Empty, Header } from '@/ui/kit';

export default function UnsentPage() {
  const { t, rs, day, time } = useI18n();
  const words = t.counter.unsent;
  const bills = useApp((s) => s.unsent);
  const dispatch = useAppDispatch();
  const client = useQueryClient();
  if (bills.length === 0)
    return (
      <>
        <Header title={words.title} back="/counter/" />
        <Empty title={words.none} />
      </>
    );
  return (
    <>
      <Header title={words.title} back="/counter/" />
      <p className="mb-3 text-soft">{words.bannerSub}</p>
      <ul className="grid gap-3">
        {bills.map((b) => (
          <li key={b.id}>
            <Card className="flex items-center gap-3 p-4">
              <div className="min-w-0 flex-1">
                <p className="text-lg font-semibold">{rs(b.bill)}</p>
                <p>{prettyPhone(b.phone)}</p>
                <p className="text-sm text-soft">{day(b.at)}, {time(b.at)} · {b.by}</p>
              </div>
              <SureButton
                className="max-w-36 shrink"
                sure={words.sure}
                onSure={() => {
                  dispatch(billSettled(b.id));
                  dispatch(showToast(words.removed));
                }}
              >
                {words.remove}
              </SureButton>
            </Card>
          </li>
        ))}
      </ul>
      <div className="mt-auto pt-6">
        <Button onClick={() => void sendUnsent().then((sent) => {
            if (sent) client.invalidateQueries();
            else dispatch(showToast(words.stillNone));
          })}>{words.tryNow}</Button>
      </div>
    </>
  );
}
