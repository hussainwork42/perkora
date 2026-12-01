import type { ReactNode } from 'react';
import { usePage } from '../../page-context';
import { Logo } from '../../components/brand';
import { Alert, Button, Field, FlashMessage, Form, Input, LanguageSwitcher, PasswordField } from '../../components/ui';
import { fmt } from '../../../shared/i18n';
import { Island } from '../../islands/Island';

export function AuthLayout({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
  const { t } = usePage();
  return (
    <div className="flex min-h-screen flex-col">
      <header className="mx-auto flex h-16 w-full max-w-[1180px] items-center justify-between px-4 sm:px-6">
        <div className="flex items-center gap-1">
          <Island name="BackButton" props={{ fallback: '/', label: t.common.back }} />
          <Logo />
        </div>
        <LanguageSwitcher />
      </header>
      <main className="mx-auto grid grid-cols-1 w-full max-w-[1000px] flex-1 items-start gap-10 px-4 pb-16 pt-8 sm:px-6 md:grid-cols-[1fr_0.9fr] md:pt-14">
        <div className="panel p-6 sm:p-8">{children}</div>
        {aside && <aside>{aside}</aside>}
      </main>
    </div>
  );
}

export interface DemoAccounts {
  password: string;
  owner: string;
  staff: string;
  customer: string;
}

/** Customer or café: the same account system, but each side gets its own words and next steps. */
function RoleTabs({ cafe, customerHref, cafeHref }: { cafe: boolean; customerHref: string; cafeHref: string }) {
  const { t } = usePage();
  const tab = (on: boolean) => `rounded-[9px] px-3 py-2 text-center text-[14px] font-medium ${on ? 'bg-espresso text-cream' : 'text-muted-ink hover:text-ink'}`;
  return (
    <div className="mb-5 grid grid-cols-2 rounded-[12px] border border-beige bg-cream p-1" role="tablist" aria-label={t.start.title}>
      <a role="tab" aria-selected={!cafe} href={customerHref} className={tab(!cafe)}>
        {t.auth.switchCustomer}
      </a>
      <a role="tab" aria-selected={cafe} href={cafeHref} className={tab(cafe)}>
        {t.auth.switchCafe}
      </a>
    </div>
  );
}

export function SignInPage({ next, email, error, demo, as = 'customer' }: { next: string; email?: string; error?: string; demo?: DemoAccounts | null; as?: 'customer' | 'cafe' }) {
  const { t } = usePage();
  const cafe = as === 'cafe';
  const q = (role: string) => `/sign-in?as=${role}${next ? `&next=${encodeURIComponent(next)}` : ''}`;
  return (
    <AuthLayout aside={demo ? <DemoAccountsBox demo={demo} next={next} only={cafe ? 'cafe' : 'customer'} /> : undefined}>
      <RoleTabs cafe={cafe} customerHref={q('customer')} cafeHref={q('cafe')} />
      <h1 className="text-[26px] font-semibold">{cafe ? t.auth.signInCafeTitle : t.auth.signInCustomerTitle}</h1>
      <p className="mt-1.5 text-muted-ink">{cafe ? t.auth.signInCafeIntro : t.auth.signInCustomerIntro}</p>
      <Form action="/sign-in" className="mt-6 grid gap-5">
        <FlashMessage />
        {error && <Alert tone="error">{error}</Alert>}
        <input type="hidden" name="next" value={next} />
        <input type="hidden" name="as" value={as} />
        <Field label={t.common.email} name="email">
          <Input name="email" type="email" autoComplete="email" required defaultValue={email} autoFocus={!email} />
        </Field>
        <div>
          <PasswordField label={t.common.password} autoComplete="current-password" autoFocus={Boolean(email)} />
          <a className="link mt-2 inline-block text-[13.5px]" href={`/forgot-password${email ? `?email=${encodeURIComponent(email)}` : ''}`}>
            {t.auth.forgot}
          </a>
        </div>
        <Button size="lg">{t.common.signIn}</Button>
      </Form>
      <div className="mt-6 border-t border-beige pt-5">
        {cafe ? (
          <>
            <p className="text-[14.5px] font-medium">{t.auth.newCafe}</p>
            <a className="btn btn-secondary mt-3 w-full" href="/get-started">
              {t.auth.forBusinessLink}
            </a>
            <p className="mt-3 text-[13.5px] text-muted-ink">{t.start.staffNote}</p>
          </>
        ) : (
          <>
            <p className="text-[14.5px] font-medium">{t.auth.noAccount}</p>
            <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <a className="btn btn-secondary w-full" href={`/sign-up${next ? `?next=${encodeURIComponent(next)}` : ''}`}>
                {t.auth.createOne}
              </a>
              <a className="btn btn-secondary w-full" href="/cafes">
                {t.wallet.findCafe}
              </a>
            </div>
          </>
        )}
      </div>
    </AuthLayout>
  );
}

function DemoAccountsBox({ demo, next, only }: { demo: DemoAccounts; next: string; only?: 'cafe' | 'customer' }) {
  const { t } = usePage();
  const rows = (
    [
      [t.auth.demoOwner, demo.owner, 'cafe'],
      [t.auth.demoStaff, demo.staff, 'cafe'],
      [t.auth.demoCustomer, demo.customer, 'customer'],
    ] as const
  ).filter((r) => !only || r[2] === only);
  return (
    <div className="rounded-[20px] border border-dashed border-beige-strong p-6">
      <h2 className="text-[17px] font-semibold">{t.auth.demoAccounts}</h2>
      <p className="mt-1 text-[14px] text-muted-ink">{fmt(t.auth.demoAccountsBody, { password: demo.password })}</p>
      <ul className="mt-4 space-y-2">
        {rows.map(([label, email]) => (
          <li key={email}>
            <Form action="/sign-in" className="flex items-center justify-between gap-3 rounded-[12px] bg-paper px-3.5 py-2.5 border border-beige">
              <input type="hidden" name="email" value={email} />
              <input type="hidden" name="password" value={demo.password} />
              <input type="hidden" name="next" value={next} />
              <span className="min-w-0">
                <span className="block text-[14px] font-medium">{label}</span>
                <span className="block truncate text-[12.5px] text-muted-ink">{email}</span>
              </span>
              <button className="btn btn-secondary btn-sm" type="submit">
                {t.common.signIn}
              </button>
            </Form>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function SignUpPage({ next, values = {}, errors = {}, business, plan }: { next: string; values?: Record<string, string>; errors?: Record<string, string>; business?: boolean; plan?: string }) {
  const { t } = usePage();
  return (
    <AuthLayout
      aside={
        business ? (
          <div className="space-y-4 text-[15px] text-muted-ink">
            <ol className="space-y-3">
              {t.home.howSteps.map((s, i) => (
                <li key={i} className="flex gap-3">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-espresso text-[13px] font-semibold text-espresso tnum">{i + 1}</span>
                  <span>
                    <span className="block font-medium text-ink">{s.title}</span>
                    {s.body}
                  </span>
                </li>
              ))}
            </ol>
          </div>
        ) : undefined
      }
    >
      <RoleTabs cafe={Boolean(business)} customerHref={`/sign-up${next ? `?next=${encodeURIComponent(next)}` : ''}`} cafeHref={`/get-started${plan ? `?plan=${encodeURIComponent(plan)}` : ''}`} />
      <h1 className="text-[26px] font-semibold">{business ? t.auth.businessSignUpTitle : t.auth.signUpTitle}</h1>
      <p className="mt-1.5 text-muted-ink">{business ? t.auth.businessSignUpIntro : t.auth.signUpIntro}</p>
      <Form action={business ? '/get-started' : '/sign-up'} className="mt-6 grid gap-5" noValidate>
        <FlashMessage />
        {errors.form && <Alert tone="error">{errors.form}</Alert>}
        <input type="hidden" name="next" value={next} />
        {plan && <input type="hidden" name="plan" value={plan} />}
        <Field label={t.common.email} name="email" error={errors.email}>
          <Input name="email" type="email" inputMode="email" autoComplete="email" autoCapitalize="none" required maxLength={254} defaultValue={values.email} error={errors.email} autoFocus />
        </Field>
        <PasswordField label={t.common.password} hint={t.auth.passwordHint} error={errors.password} autoComplete="new-password" />
        <p className="text-[13px] text-muted-ink">
          {t.auth.terms.split(/(\{terms\}|\{privacy\})/).map((part, i) =>
            part === '{terms}' ? (
              <a key={i} className="link" href="/terms" target="_blank">
                {t.nav.terms}
              </a>
            ) : part === '{privacy}' ? (
              <a key={i} className="link" href="/privacy" target="_blank">
                {t.nav.privacy}
              </a>
            ) : (
              <span key={i}>{part}</span>
            ),
          )}
        </p>
        <Button size="lg">{business ? t.common.continue : t.common.signUp}</Button>
      </Form>
      <p className="mt-6 border-t border-beige pt-5 text-[14.5px] text-muted-ink">
        {t.auth.haveAccount}{' '}
        <a className="link" href={`/sign-in?as=${business ? 'cafe' : 'customer'}${next ? `&next=${encodeURIComponent(next)}` : ''}`}>
          {t.common.signIn}
        </a>
      </p>
    </AuthLayout>
  );
}

export function ForgotPasswordPage({ email = '', sent, available, error }: { email?: string; sent?: boolean; available: boolean; error?: string }) {
  const { t } = usePage();
  return (
    <AuthLayout>
      <h1 className="text-[26px] font-semibold">{t.auth.forgotTitle}</h1>
      {!available ? (
        <>
          <p className="mt-3 text-muted-ink">{t.auth.forgotNoEmail}</p>
          <a className="btn btn-secondary mt-6 w-full" href="/contact">
            {t.auth.forgotContact}
          </a>
        </>
      ) : sent ? (
        <Alert tone="success" className="mt-5">
          {fmt(t.auth.forgotSent, { email })}
        </Alert>
      ) : (
        <>
          <p className="mt-1.5 text-muted-ink">{t.auth.forgotIntro}</p>
          <Form action="/forgot-password" className="mt-6 grid gap-5">
            {error && <Alert tone="error">{error}</Alert>}
            <Field label={t.common.email} name="email">
              <Input name="email" type="email" inputMode="email" autoComplete="email" autoCapitalize="none" required maxLength={254} defaultValue={email} autoFocus />
            </Field>
            <Button size="lg">{t.auth.forgotSend}</Button>
          </Form>
        </>
      )}
      <p className="mt-6 border-t border-beige pt-5 text-[14.5px] text-muted-ink">
        <a className="link" href="/sign-in">
          {t.common.signIn}
        </a>
      </p>
    </AuthLayout>
  );
}

export function ResetPasswordPage({ token, email, valid, error }: { token: string; email: string; valid: boolean; error?: string }) {
  const { t } = usePage();
  return (
    <AuthLayout>
      <h1 className="text-[26px] font-semibold">{t.auth.resetTitle}</h1>
      {!valid ? (
        <>
          <Alert tone="warning" className="mt-5">
            {t.auth.resetInvalid}
          </Alert>
          <a className="btn btn-primary mt-6 w-full" href="/forgot-password">
            {t.auth.resetAgain}
          </a>
        </>
      ) : (
        <>
          <p className="mt-1.5 text-muted-ink">{fmt(t.auth.resetFor, { email })}</p>
          <Form action={`/reset-password/${token}`} className="mt-6 grid gap-5">
            <input type="text" name="username" autoComplete="username" defaultValue={email} className="hidden" readOnly aria-hidden="true" tabIndex={-1} />
            <PasswordField label={t.common.password} hint={t.auth.passwordHint} error={error} autoComplete="new-password" autoFocus />
            <Button size="lg">{t.auth.resetSave}</Button>
          </Form>
        </>
      )}
    </AuthLayout>
  );
}

/** A customer account tried to set up a café: cafés get their own account, so the two never mix. */
export function SeparateCafeAccountPage({ email }: { email: string }) {
  const { t } = usePage();
  return (
    <AuthLayout>
      <h1 className="text-[26px] font-semibold">Your café needs its own account</h1>
      <p className="mt-2 text-muted-ink">
        <strong className="text-ink">{email}</strong> is a customer account with loyalty cards. To keep your café and your own coffee apart, set up the café with a different email, for
        example the café’s own.
      </p>
      <Form action="/sign-out" className="mt-6">
        <input type="hidden" name="next" value="/get-started" />
        <Button size="lg" className="w-full">
          Sign out and set up my café
        </Button>
      </Form>
      <a href="/wallet" className="btn btn-secondary mt-2.5 w-full">
        {t.wallet.title}
      </a>
    </AuthLayout>
  );
}
