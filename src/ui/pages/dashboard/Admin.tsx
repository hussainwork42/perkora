import { LuCheck, LuDownload, LuMessageCircle, LuPrinter, LuX } from 'react-icons/lu';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { Alert, Badge, Button, Card, CardHeader, Checkbox, Field, Form, Input, PageHeader, Select, Tabs, Textarea } from '../../components/ui';
import { CafeMark, Logo, StampGrid } from '../../components/brand';
import { LookFields } from '../../components/branding-fields';
import { Island } from '../../islands/Island';
import type { BusinessContext } from '../../../server/auth/guards';
import { STAFF_PERMISSIONS } from '../../../server/auth/guards';
import type { PlanView } from '../../../server/domain/plans';
import { dateShort, moneyWhole, relative } from '../../../shared/format';
import { METRIC_DEFINITIONS } from '../../../server/domain/analytics';
import { SEGMENT_LABELS } from '../../../server/domain/segments';
import { contrastText } from '../../cn';
import { L } from '../../L';

type V = Record<string, string>;

/* ================================================================ team */

export interface TeamMember {
  id: string;
  user_id: string;
  name: string;
  email: string;
  role: string;
  status: string;
  permissions: Record<string, boolean>;
  last_sign_in_at: Date | null;
}
export interface Invitation {
  id: string;
  email: string;
  name: string | null;
  expires_at: Date;
  created_at: Date;
}

export function TeamPage({ biz, members, invitations, seatsUsed, inviteLink, errors = {}, values = {} }: {
  biz: BusinessContext;
  members: TeamMember[];
  invitations: Invitation[];
  seatsUsed: number;
  inviteLink: string | null;
  errors?: V;
  values?: V;
}) {
  const seats = biz.plan.features.limits.staffSeats;
  return (
    <DashboardLayout biz={biz} active="team">
      <PageHeader title={L('Team')} description={L('Staff accounts for the counter terminal. {0} of {1} staff seats used on the {2} plan.', { 0: seatsUsed, 1: seats, 2: biz.plan.name })} />
      {inviteLink && (
        <Alert tone="success" title={L('Invitation created')} className="mb-5">
          {L('Perkora doesn’t send email yet, so share this one-time link with your staff member directly. It expires in 7 days.')}<Island name="CopyField" props={{ value: inviteLink, copyLabel: L('Copy link'), copiedLabel: L('Copied') }} />
        </Alert>
      )}
      <div className="grid grid-cols-1 gap-4 2xl:grid-cols-[minmax(0,1fr)_380px]">
        <Card>
          <div className="overflow-x-auto">
            <table className="table">
              <thead>
                <tr>
                  <th>{L('Person')}</th>
                  <th>{L('Role')}</th>
                  <th>{L('Permissions')}</th>
                  <th className="col-wide">{L('Last sign-in')}</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {members.map((m) => (
                  <tr key={m.id} className={m.status !== 'active' ? 'opacity-60' : ''}>
                    <td>
                      <div className="font-medium">{m.name}</div>
                      <div className="text-[12.5px] text-muted-ink">{m.email}</div>
                    </td>
                    <td>
                      <Badge tone={m.role === 'owner' ? 'accent' : 'neutral'}>{L(m.role)}</Badge>
                      {m.status !== 'active' && <Badge tone="error" className="ml-1">{L('deactivated')}</Badge>}
                    </td>
                    <td className="min-w-[200px]">
                      {m.role === 'owner' ? (
                        <span className="text-[13px] text-muted-ink">{L('Everything')}</span>
                      ) : (
                        <Form action={`/dashboard/team/${m.id}/permissions`} className="space-y-1">
                          <span className="block text-[12.5px] text-muted-ink">{L('Always: counter terminal')}</span>
                          {STAFF_PERMISSIONS.map((p) => (
                            <label key={p.key} className="flex items-center gap-2 text-[13px]" title={L(p.help)}>
                              <input type="checkbox" name="perm" value={p.key} defaultChecked={Boolean(m.permissions[p.key])} className="checkbox h-4 w-4" disabled={m.status !== 'active'} />
                              {L(p.label)}
                            </label>
                          ))}
                          {m.status === 'active' && (
                            <button className="btn btn-ghost btn-sm -ml-2 text-[13px]" type="submit">
                              {L('Save permissions')}
                            </button>
                          )}
                        </Form>
                      )}
                    </td>
                    <td className="col-wide whitespace-nowrap text-[13px] text-muted-ink">{m.last_sign_in_at ? relative(m.last_sign_in_at) : L('Never')}</td>
                    <td>
                      {m.role !== 'owner' && (
                        <Form action={`/dashboard/team/${m.id}/status`}>
                          <input type="hidden" name="status" value={m.status === 'active' ? 'deactivated' : 'active'} />
                          <Button variant={m.status === 'active' ? 'danger-ghost' : 'secondary'} size="sm">
                            {m.status === 'active' ? L('Deactivate') : L('Reactivate')}
                          </Button>
                        </Form>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {invitations.length > 0 && (
            <div className="border-t border-beige px-5 py-4">
              <h3 className="text-[14px] font-semibold">{L('Pending invitations')}</h3>
              <ul className="mt-2 divide-y divide-beige">
                {invitations.map((i) => (
                  <li key={i.id} className="flex items-center justify-between gap-3 py-2 text-[13.5px]">
                    <span>
                      {i.name ? `${i.name} · ` : ''}
                      {i.email} <span className="text-muted-ink">{L('· expires {0}', { 0: relative(i.expires_at) })}</span>
                    </span>
                    <Form action={`/dashboard/team/invitations/${i.id}/revoke`}>
                      <Button variant="ghost" size="sm">
                        {L('Revoke')}
                      </Button>
                    </Form>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </Card>
        <Card className="p-5">
          <h2 className="text-[16px] font-semibold">{L('Invite staff')}</h2>
          <p className="mt-1 text-[13.5px] text-muted-ink">{L('Staff can always use the counter terminal. Give extra access only if they need it. Staff can never change your plan or ownership.')}</p>
          {seatsUsed >= seats ? (
            <Alert tone="warning" className="mt-4">
              {L('All {0} staff seats are in use. Deactivate someone or change plan to invite more.', { 0: seats })}
            </Alert>
          ) : (
            <Form action="/dashboard/team/invite" className="mt-4 grid gap-4" noValidate>
              <Field label={L('Name')} name="name" optional>
                <Input name="name" maxLength={120} defaultValue={values.name} />
              </Field>
              <Field label={L('Email')} name="email" error={errors.email} hint={L('They must sign up or sign in with this email to accept.')}>
                <Input name="email" type="email" required defaultValue={values.email} error={errors.email} />
              </Field>
              <fieldset>
                <legend className="label">{L('Extra access')}</legend>
                <div className="space-y-2">
                  {STAFF_PERMISSIONS.map((p) => (
                    <Checkbox key={p.key} name="perm" value={p.key} label={L(p.label)} hint={L(p.help)} />
                  ))}
                </div>
              </fieldset>
              <div>
                <Button>{L('Create invitation link')}</Button>
              </div>
            </Form>
          )}
        </Card>
      </div>
    </DashboardLayout>
  );
}

/* ================================================================ settings */

const TIMEZONES = ['Asia/Famagusta', 'Asia/Nicosia', 'Europe/Istanbul', 'Europe/Athens', 'Europe/London', 'Europe/Berlin', 'UTC'];

export function SettingsTabs({ current }: { current: string }) {
  return (
    <Tabs
      current={current}
      items={[
        { key: 'profile', href: '/dashboard/settings', label: L('Business profile') },
        { key: 'branding', href: '/dashboard/settings/branding', label: L('Branding') },
        { key: 'loyalty', href: '/dashboard/settings/loyalty', label: L('Loyalty settings') },
        { key: 'notifications', href: '/dashboard/settings/notifications', label: L('Notifications') },
        { key: 'qr', href: '/dashboard/settings/qr', label: L('QR code') },
      ]}
    />
  );
}

export function SettingsProfilePage({ biz, values, errors = {}, publicUrl }: { biz: BusinessContext; values: V; errors?: V; publicUrl: string }) {
  return (
    <DashboardLayout biz={biz} active="settings">
      <PageHeader title={L('Café Settings')} />
      <SettingsTabs current="profile" />
      <Card className="max-w-3xl p-6">
        <Form action="/dashboard/settings" className="grid gap-5" noValidate>
          <Field label={L('Café name')} name="name" error={errors.name}>
            <Input name="name" required maxLength={120} defaultValue={values.name} error={errors.name} />
          </Field>
          <Field label={L('Short description')} name="description" optional hint={L('Shown on your public loyalty page.')}>
            <Textarea name="description" rows={2} maxLength={300} defaultValue={values.description} />
          </Field>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <Field label={L('City')} name="city" optional>
              <Input name="city" maxLength={80} defaultValue={values.city} />
            </Field>
            <Field label={L('Address')} name="address" optional>
              <Input name="address" maxLength={200} defaultValue={values.address} />
            </Field>
            <Field label={L('Business email')} name="business_email" optional error={errors.business_email}>
              <Input name="business_email" type="email" maxLength={254} defaultValue={values.business_email} error={errors.business_email} />
            </Field>
            <Field label={L('Phone')} name="phone" optional error={errors.phone}>
              <Input name="phone" type="tel" maxLength={40} defaultValue={values.phone} error={errors.phone} />
            </Field>
            <Field label={L('Website')} name="website" optional error={errors.website}>
              <Input name="website" type="url" maxLength={200} defaultValue={values.website} placeholder="https://" error={errors.website} />
            </Field>
            <Field label={L('Timezone')} name="timezone" hint={L('Used for visit days, streaks, campaign dates and reports.')}>
              <Select name="timezone" defaultValue={values.timezone}>
                {[...new Set([values.timezone, ...TIMEZONES])].map((tz) => (
                  <option key={tz} value={tz}>
                    {tz === 'Asia/Famagusta' ? L('Asia/Famagusta (Northern Cyprus)') : tz}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label={L('Currency')} name="default_currency" hint={L('Points are calculated in this currency. Perkora never converts currencies.')} error={errors.default_currency}>
              <Select name="default_currency" defaultValue={values.default_currency}>
                <option value="EUR">{L('Euro (EUR)')}</option>
                <option value="TRY">{L('Turkish lira (TRY)')}</option>
              </Select>
            </Field>
          </div>
          <div>
            <p className="label">{L('Public loyalty page')}</p>
            <p className="text-[14.5px]">
              <a className="link" href={publicUrl} target="_blank" rel="noopener">
                {publicUrl}
              </a>
            </p>
          </div>
          <div>
            <Button>{L('Save changes')}</Button>
          </div>
        </Form>
      </Card>
    </DashboardLayout>
  );
}

export function SettingsBrandingPage({ biz, errors = {} }: { biz: BusinessContext; errors?: V }) {
  const logo = biz.logoUploadId ? `/media/${biz.logoUploadId}` : null;
  const banner = biz.bannerUploadId ? `/media/${biz.bannerUploadId}` : null;
  const s = biz.settings;
  return (
    <DashboardLayout biz={biz} active="settings">
      <PageHeader title={L('Café Settings')} description={L('Choose how your café looks to customers on its join page and loyalty card.')} />
      <SettingsTabs current="branding" />
      <div className="grid max-w-6xl grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_380px]">
        <Card className="p-6">
          <Form action="/dashboard/settings/branding" multipart className="grid gap-6" id="branding-form">
            {errors.form && <Alert tone="error">{errors.form}</Alert>}
            <Field label={L('Logo')} name="logo" optional hint={L('Square images look best.')} error={errors.logo}>
              <Island name="ImagePicker" props={{ name: 'logo', label: L('Logo'), current: logo, maxSide: 600, shape: 'square', hint: L('PNG, JPEG or WebP. Large images are resized automatically.') }} />
            </Field>
            {logo && <Checkbox name="remove_logo" value="1" label={L('Remove the current logo')} />}
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <Field label={L('Main colour')} name="primary_colour" hint={L('Header and buttons.')} error={errors.primary_colour}>
                <div className="flex items-center gap-3">
                  <input type="color" id="primary_colour" name="primary_colour" defaultValue={biz.primaryColour} className="h-11 w-14 cursor-pointer rounded-[10px] border border-beige-strong bg-paper p-1" />
                  <span className="text-[14px] tnum text-muted-ink">{biz.primaryColour}</span>
                </div>
              </Field>
              <Field label={L('Stamp colour')} name="secondary_colour" hint={L('Stamps, logo background and accents.')} error={errors.secondary_colour}>
                <div className="flex items-center gap-3">
                  <input type="color" id="secondary_colour" name="secondary_colour" defaultValue={biz.secondaryColour} className="h-11 w-14 cursor-pointer rounded-[10px] border border-beige-strong bg-paper p-1" />
                  <span className="text-[14px] tnum text-muted-ink">{biz.secondaryColour}</span>
                </div>
              </Field>
            </div>
            <LookFields
              values={{ page_layout: s.pageLayout, stamp_icon: s.stampIcon, tagline: s.tagline }}
              errors={errors}
              primary={biz.primaryColour}
              secondary={biz.secondaryColour}
              bannerUrl={banner}
              showRemoveBanner
            />
            <Checkbox
              name="list_in_directory"
              value="1"
              defaultChecked={biz.listInDirectory}
              label={L('Show my café in the Perkora café list')}
              hint={L('Customers can find you at Find a café and join without scanning your QR code.')}
            />
            <input type="hidden" name="directory_seen" value="1" />
            <div>
              <Button>{L('Save look')}</Button>
            </div>
          </Form>
        </Card>
        <div className="lg:sticky lg:top-6 lg:self-start">
          <p className="mb-2 text-[13px] font-medium text-muted-ink">{L('Live preview of a customer’s card')}</p>
          <Island
            name="BrandPreview"
            props={{
              formId: 'branding-form',
              initial: { name: biz.name, logoUrl: logo, bannerUrl: banner, primaryColour: biz.primaryColour, secondaryColour: biz.secondaryColour, layout: s.pageLayout, tagline: s.tagline },
              stampIcon: s.stampIcon,
              subtitle: L('Loyalty by Perkora'),
              label: L('Preview of the customer card'),
            }}
          />
          <a href={`/c/${biz.slug}`} target="_blank" rel="noopener" className="btn btn-secondary mt-3 w-full">
            {L('Open your join page')}
          </a>
        </div>
      </div>
    </DashboardLayout>
  );
}

export function SettingsLoyaltyPage({ biz, errors = {} }: { biz: BusinessContext; errors?: V }) {
  const s = biz.settings;
  return (
    <DashboardLayout biz={biz} active="settings">
      <PageHeader title={L('Café Settings')} />
      <SettingsTabs current="loyalty" />
      <div className="max-w-3xl space-y-4">
        <Alert tone="info">
          {L('Programme type, earning rules, reward costs and expiry are set per programme under {0} and {1}.', {
            0: (
              <a href="/dashboard/programmes" className="link">
                {L('Loyalty Programmes')}
              </a>
            ),
            1: (
              <a href="/dashboard/rewards" className="link">
                {L('Rewards')}
              </a>
            ),
          })}
        </Alert>
        <Card className="p-6">
          <Form action="/dashboard/settings/loyalty" className="grid gap-5" noValidate>
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <Field label={L('Inactive after (days)')} name="inactivityDays" hint={L(SEGMENT_LABELS.inactive.describe(s))} error={errors.inactivityDays}>
                <Input name="inactivityDays" type="number" min={7} max={365} defaultValue={String(s.inactivityDays)} error={errors.inactivityDays} />
              </Field>
              <Field label={L('“New member” for (days)')} name="newMemberDays" error={errors.newMemberDays}>
                <Input name="newMemberDays" type="number" min={7} max={120} defaultValue={String(s.newMemberDays)} />
              </Field>
              <Field label={L('Frequent visitor: visits in 30 days')} name="frequentVisits" error={errors.frequentVisits}>
                <Input name="frequentVisits" type="number" min={2} max={60} defaultValue={String(s.frequentVisits)} />
              </Field>
              <Field label={L('“Close to a reward”: stamps to go')} name="approachingStamps" error={errors.approachingStamps}>
                <Input name="approachingStamps" type="number" min={1} max={10} defaultValue={String(s.approachingStamps)} />
              </Field>
              <Field label={L('One visit lasts (minutes)')} name="visitWindowMinutes" hint={L('Several awards within this window count as one verified visit.')} error={errors.visitWindowMinutes}>
                <Input name="visitWindowMinutes" type="number" min={15} max={720} defaultValue={String(s.visitWindowMinutes)} />
              </Field>
              <Field label={L('Repeat-award check (seconds)')} name="duplicateGuardSeconds" hint={L('Staff confirm when the same member earns again this quickly. 0 turns it off.')} error={errors.duplicateGuardSeconds}>
                <Input name="duplicateGuardSeconds" type="number" min={0} max={3600} defaultValue={String(s.duplicateGuardSeconds)} />
              </Field>
            </div>
            <Field label={L('When a purchase is refunded')} name="refundPolicy">
              <Select name="refundPolicy" defaultValue={s.refundPolicy}>
                <option value="reverse">{L('Reverse the stamps or points it earned (from Transactions)')}</option>
                <option value="keep">{L('Let the customer keep them')}</option>
              </Select>
            </Field>
            <Field label={L('Notes for staff')} name="staffInstructions" optional hint={L('Shown on the counter terminal.')}>
              <Textarea name="staffInstructions" rows={3} maxLength={1000} defaultValue={s.staffInstructions} placeholder={L('One stamp per hot or iced coffee. Ask for the receipt number on orders over €20.')} />
            </Field>
            <div>
              <Button>{L('Save settings')}</Button>
            </div>
          </Form>
        </Card>
      </div>
    </DashboardLayout>
  );
}

export function SettingsNotificationsPage({ biz, consent }: { biz: BusinessContext; consent: { opted: number; total: number } }) {
  return (
    <DashboardLayout biz={biz} active="settings">
      <PageHeader title={L('Café Settings')} />
      <SettingsTabs current="notifications" />
      <div className="max-w-3xl space-y-4">
        <Card className="p-6">
          <h2 className="text-[16px] font-semibold">{L('Customer communication')}</h2>
          <p className="mt-1 text-[14px] text-muted-ink">
            {L('{0} of {1} members have agreed to receive offers from {2}. Customers manage this themselves in their account; joining never depends on it.', { 0: consent.opted, 1: consent.total, 2: biz.name })}
          </p>
          <div className="mt-4 rounded-[12px] border border-beige bg-cream p-4">
            <p className="text-[14.5px] font-medium">{L('Email and SMS delivery: not configured')}</p>
            <p className="mt-1 text-[13.5px] text-muted-ink">
              {L('Perkora shows offers inside customers’ cards. It does not send email or SMS yet, so automated win-back messages are unavailable. Campaign pages give you a contact list of members who opted in.')}
            </p>
          </div>
        </Card>
        <Card className="p-6">
          <Form action="/dashboard/settings/notifications" className="grid gap-4">
            <h2 className="text-[16px] font-semibold">{L('Display and alerts')}</h2>
            <Checkbox name="showOffersPublicly" value="1" defaultChecked={biz.settings.showOffersPublicly} label={L('Show offers open to everyone on the public join page')} />
            <Checkbox name="operationalAlerts" value="1" defaultChecked={biz.settings.operationalAlerts} label={L('Show operational alerts on the dashboard')} hint={L('For example, a reward that can’t be issued because it is inactive.')} />
            <div>
              <Button>{L('Save')}</Button>
            </div>
          </Form>
        </Card>
      </div>
    </DashboardLayout>
  );
}

export function SettingsQrPage({ biz, svg, url }: { biz: BusinessContext; svg: string; url: string }) {
  return (
    <DashboardLayout biz={biz} active="settings">
      <PageHeader title={L('Café Settings')} />
      <SettingsTabs current="qr" />
      <div className="grid grid-cols-1 max-w-4xl gap-5 md:grid-cols-[300px_1fr]">
        <Card className="p-5">
          <div className="aspect-square w-full rounded-[12px] border border-beige bg-white p-2 [&>svg]:h-full [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: svg }} />
          <p className="mt-3 break-all text-center text-[12.5px] text-muted-ink">{url}</p>
        </Card>
        <Card className="p-6">
          <h2 className="text-[17px] font-semibold">{L('Your enrolment QR code')}</h2>
          <p className="mt-1 text-[14.5px] text-muted-ink">{L('Customers scan this to open your loyalty page and join. Place it by the till, on tables or on receipts.')}</p>
          <div className="mt-5 flex flex-wrap gap-3">
            <a href={`/c/${biz.slug}/qr.svg?download=1`} className="btn btn-primary">
              <LuDownload className="h-4 w-4" aria-hidden="true" /> {' '}{L('Download SVG')}</a>
            <a href="/dashboard/settings/qr/poster" target="_blank" className="btn btn-secondary">
              <LuPrinter className="h-4 w-4" aria-hidden="true" /> {' '}{L('Print-ready poster')}</a>
          </div>
          <p className="mt-4 text-[13px] text-muted-ink">{L('SVG files scale to any size without losing quality, so they print sharply on stickers and table cards.')}</p>
        </Card>
      </div>
    </DashboardLayout>
  );
}

export function QrPosterPage({ biz, svg, rule }: { biz: BusinessContext; svg: string; rule: string }) {
  return (
    <div className="mx-auto flex min-h-screen max-w-[720px] flex-col items-center justify-center bg-white px-10 py-12 text-center print:min-h-0">
      <CafeMark name={biz.name} logoUrl={biz.logoUploadId ? `/media/${biz.logoUploadId}` : null} colour={biz.primaryColour} size={72} />
      <h1 className="mt-5 text-[40px] font-semibold leading-tight">{biz.name}</h1>
      <p className="mt-2 text-[22px] text-muted-ink">{L('Join our loyalty programme · Sadakat programımıza katılın')}</p>
      <div className="mt-8 w-[360px] max-w-full [&>svg]:h-auto [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: svg }} />
      <p className="mt-6 text-[24px] font-semibold">{L('Scan to join · Katılmak için okutun')}</p>
      {rule && <p className="mt-2 max-w-md text-[18px] text-muted-ink">{rule}</p>}
      <p className="mt-3 text-[15px] text-muted-ink">{L('No app needed · Uygulama gerekmez')}</p>
      <div className="mt-10 opacity-70">
        <Logo href={null} />
      </div>
      <div className="mt-8 print:hidden">
        <Island name="PrintButton" props={{ label: L('Print') }} />
      </div>
    </div>
  );
}

/* ================================================================ subscription */

export function SubscriptionPage({ biz, plans, sub, usage }: {
  biz: BusinessContext;
  plans: PlanView[];
  sub: any;
  usage: { programmes: number; staff: number; campaigns: number };
}) {
  const f = biz.plan.features;
  const statusText: Record<string, string> = {
    demo: L('Demo account — no billing'),
    trialing: L('Free trial'),
    pending_activation: L('Waiting for activation by Perkora'),
    active: L('Active'),
    past_due: L('Payment overdue'),
    cancelled: L('Cancelled'),
  };
  const featureRows: [keyof typeof f.features, string][] = [
    ['stamps', L('Digital stamp card')],
    ['points', L('Points-based loyalty')],
    ['challenges', L('Visit streaks')],
    ['campaigns', L('Campaign management and offers')],
    ['referrals', L('Referrals')],
    ['segments', L('Customer segmentation')],
    ['inactiveReport', L('Inactive-customer reporting')],
    ['flexibleCampaignRules', L('Time-of-day campaign rules')],
    ['advancedInsights', L('Advanced insights')],
    ['csvExport', L('CSV export')],
    ['prioritySupport', L('Priority support')],
  ];
  return (
    <DashboardLayout biz={biz} active="subscription">
      <PageHeader title={L('Subscription')} />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_1fr]">
        <Card className="p-6">
          <p className="text-[13px] text-muted-ink">{L('Current plan')}</p>
          <p className="mt-1 font-display text-[30px] font-semibold">{biz.plan.name}</p>
          <dl className="mt-4 space-y-2 text-[14.5px]">
            <div className="flex justify-between gap-3">
              <dt className="text-muted-ink">{L('Subscription status')}</dt>
              <dd>
                <Badge tone={sub?.status === 'active' ? 'success' : sub?.status === 'past_due' ? 'error' : 'warning'}>{statusText[sub?.status] ?? sub?.status}</Badge>
              </dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-muted-ink">{L('Payment')}</dt>
              <dd>{sub?.payment_status === 'paid' ? L('Paid') : sub?.payment_status === 'failed' ? L('Failed') : L('No payment taken (billing not configured)')}</dd>
            </div>
            {sub?.trial_ends_at && (
              <div className="flex justify-between gap-3">
                <dt className="text-muted-ink">{L('Trial ends')}</dt>
                <dd>{dateShort(sub.trial_ends_at, biz.timezone)}</dd>
              </div>
            )}
            {sub?.requested_plan_id && (
              <div className="flex justify-between gap-3">
                <dt className="text-muted-ink">{L('Requested change')}</dt>
                <dd className="capitalize">{L('{0} (awaiting confirmation)', { 0: sub.requested_plan_id })}</dd>
              </div>
            )}
          </dl>
          <p className="mt-5 text-[13.5px] text-muted-ink">
            {L('Online payment isn’t set up yet. During the pilot, our team arranges billing with you directly and activates your plan. Nothing is charged automatically.')}{' '}
            <a href="/contact" className="link">
              {L('Contact us')}
            </a>
          </p>
        </Card>
        <Card className="p-6">
          <h2 className="text-[16px] font-semibold">{L('Usage')}</h2>
          <dl className="mt-3 space-y-3 text-[14.5px]">
            {(
              [
                [L('Loyalty programmes'), usage.programmes, f.limits.programmes],
                [L('Staff seats'), usage.staff, f.limits.staffSeats],
                [L('Running campaigns'), usage.campaigns, f.limits.activeCampaigns],
                [L('Café locations'), 1, f.limits.locations],
              ] as const
            ).map(([l, used, max]) => (
              <div key={l}>
                <div className="flex justify-between">
                  <dt>{l}</dt>
                  <dd className="tnum">
                    {used} / {max}
                  </dd>
                </div>
                <div className="mt-1 h-1.5 rounded-full bg-beige">
                  <div className="h-full rounded-full bg-sage" style={{ width: `${max ? Math.min(100, (used / max) * 100) : 0}%` }} />
                </div>
              </div>
            ))}
          </dl>
          <h3 className="mt-6 text-[14px] font-semibold">{L('Included features')}</h3>
          <ul className="mt-2 grid grid-cols-1 gap-1.5 text-[13.5px] sm:grid-cols-2">
            {featureRows.map(([k, l]) => (
              <li key={k} className="flex items-center gap-2">
                {f.features[k] ? <LuCheck className="h-4 w-4 text-success" aria-label={L('Included')} /> : <LuX className="h-4 w-4 text-muted" aria-label={L('Not included')} />}
                <span className={f.features[k] ? '' : 'text-muted-ink'}>{l}</span>
              </li>
            ))}
          </ul>
        </Card>
      </div>
      <h2 className="mb-3 mt-8 text-[18px] font-semibold">{L('Change plan')}</h2>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {plans.map((p) => (
          <Card key={p.id} className={`p-5 ${p.id === biz.plan.id ? 'border-espresso' : ''}`}>
            <div className="flex items-center justify-between">
              <h3 className="text-[17px] font-semibold">{p.name}</h3>
              {p.recommended && <Badge tone="accent">{L('Recommended')}</Badge>}
            </div>
            <p className="mt-1 font-display text-[26px] font-semibold tnum">
              {moneyWhole(p.monthlyPriceMinor, p.currency)}
              <span className="text-[14px] font-normal text-muted-ink">{L('/month')}</span>
            </p>
            <p className="mt-1 text-[13.5px] text-muted-ink">{p.description ? L(p.description) : null}</p>
            <div className="mt-4">
              {p.id === biz.plan.id ? (
                <span className="btn btn-secondary btn-sm w-full" aria-disabled="true">
                  {L('Current plan')}
                </span>
              ) : biz.isDemo ? (
                <span className="btn btn-secondary btn-sm w-full" aria-disabled="true">
                  {L('Not available in the demo')}
                </span>
              ) : (
                <Form action="/dashboard/subscription">
                  <input type="hidden" name="plan_id" value={p.id} />
                  <Button variant="secondary" size="sm" className="w-full">
                    {sub?.status === 'trialing' ? L('Switch to {0}', { 0: p.name }) : L('Request {0}', { 0: p.name })}
                  </Button>
                </Form>
              )}
            </div>
          </Card>
        ))}
      </div>
      <p className="mt-4 text-[13px] text-muted-ink">{L('Prices are introductory proposals and may change. Taxes, payment processing fees and messaging charges may be additional.')}</p>
    </DashboardLayout>
  );
}

/* ================================================================ help */

export function HelpPage({ biz, whatsapp }: { biz: BusinessContext; whatsapp?: string }) {
  const s = biz.settings;
  return (
    <DashboardLayout biz={biz} active="help">
      <PageHeader title={L('Help')} description={L('How to run your programme day to day.')} />
      {whatsapp && (
        <Card className="mb-4 flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-[17px] font-semibold">{L('Need a hand?')}</h2>
            <p className="mt-1 text-[14.5px] text-muted-ink">{L('Message the Perkora team on WhatsApp. We usually reply the same day.')}</p>
          </div>
          <a
            href={`https://wa.me/${whatsapp}?text=${encodeURIComponent(L('Hello, I need help with Perkora for {0}.', { 0: biz.name }))}`}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-primary shrink-0"
          >
            <LuMessageCircle className="h-4 w-4" aria-hidden="true" /> {L('Message us on WhatsApp')}
          </a>
        </Card>
      )}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card className="p-6">
          <h2 className="text-[17px] font-semibold">{L('At the counter')}</h2>
          <ol className="mt-3 list-decimal space-y-2 pl-5 text-[14.5px]">
            <li>{L('Open the Counter terminal on the till device and stay signed in.')}</li>
            <li>{L('Ask the customer to open their card and tap “Show at the counter”.')}</li>
            <li>{L('Tap “Scan customer QR”, or type the 8-character member code under the code.')}</li>
            <li>{L('With Quick stamp on (the switch under the scan button), one stamp is added straight away and a green ✓ shows the customer’s name. Bought two? Tap Add one more.')}</li>
            <li>{L('For points, several stamps or a receipt number, open their card and use More options. The customer’s card updates on their phone within a few seconds.')}</li>
            <li>{L('To use a reward, tap Redeem next to it and confirm. Give the customer the item.')}</li>
          </ol>
          <p className="mt-3 text-[13.5px] text-muted-ink">
            {L('Tip: on phones and tablets you can also scan the customer’s code with the normal camera app. The link opens the terminal on that customer, as long as the device is signed in.')}
          </p>
        </Card>
        <Card className="p-6">
          <h2 className="text-[17px] font-semibold">{L('Fixing mistakes')}</h2>
          <ul className="mt-3 list-disc space-y-2 pl-5 text-[14.5px]">
            <li>{L('Added a stamp to the wrong person? Tap Undo on the green screen straight away. Later, open Visits & stamps and choose Reverse on that row.')}</li>
            <li>{L('Redeemed by mistake? Choose Undo on the redemption row; the reward goes back on the card.')}</li>
            <li>{L('Moving a paper card across? Open the customer and use Correct balance with a reason.')}</li>
            <li>{L('Every correction is added as a new, signed record. Nothing is ever deleted.')}</li>
          </ul>
        </Card>
        <Card className="p-6">
          <h2 className="text-[17px] font-semibold">{L('How numbers are calculated')}</h2>
          <dl className="mt-3 space-y-3 text-[14px]">
            {Object.entries(METRIC_DEFINITIONS).map(([k, v]) => (
              <div key={k}>
                <dt className="font-medium capitalize">{L(k.replace(/([A-Z])/g, ' $1').toLowerCase())}</dt>
                <dd className="text-muted-ink">{L(v)}</dd>
              </div>
            ))}
          </dl>
        </Card>
        <Card className="p-6">
          <h2 className="text-[17px] font-semibold">{L('Customer groups')}</h2>
          <dl className="mt-3 space-y-3 text-[14px]">
            {Object.entries(SEGMENT_LABELS).map(([k, v]) => (
              <div key={k}>
                <dt className="font-medium">{L(v.label)}</dt>
                <dd className="text-muted-ink">{L(v.describe(s))}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-4 text-[13.5px] text-muted-ink">
            {L('Need help?')}{' '}<a href="/contact" className="link">{L('Contact the Perkora team')}
          </a>.
          </p>
        </Card>
      </div>
    </DashboardLayout>
  );
}

export function InvitePage({ state, cafeName, email, error, path = '/' }: { state: 'invalid' | 'signin' | 'accept' | 'mismatch'; cafeName?: string; email?: string; error?: string; path?: string }) {
  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <Card className="w-full max-w-md p-7 text-center">
        <Logo />
        {state === 'invalid' ? (
          <>
            <h1 className="mt-6 text-[22px] font-semibold">{L('This invitation isn’t valid')}</h1>
            <p className="mt-2 text-muted-ink">{L('It may have expired, been revoked or already been used. Ask the café owner for a new link.')}</p>
          </>
        ) : (
          <>
            <h1 className="mt-6 text-[22px] font-semibold">{L('Join {0} on Perkora', { 0: cafeName })}</h1>
            <p className="mt-2 text-muted-ink">{L('You’ve been invited as staff to use the counter terminal. The invitation is for {0}.', { 0: email })}</p>
            {error && <Alert tone="error" className="mt-4 text-left">{error}</Alert>}
            {state === 'mismatch' && (
              <Alert tone="warning" className="mt-4 text-left">
                {L('You’re signed in with a different email. Sign out and sign in or create an account with {0}.', { 0: email })}
              </Alert>
            )}
            {state === 'accept' && (
              <Form action="" className="mt-6">
                <Button size="lg" className="w-full">
                  {L('Accept invitation')}
                </Button>
              </Form>
            )}
            {state === 'signin' && (
              <div className="mt-6 grid gap-3">
                <a className="btn btn-primary btn-lg" href={`/sign-up?next=${encodeURIComponent(path)}`}>
                  {L('Create an account')}
                </a>
                <a className="btn btn-secondary btn-lg" href={`/sign-in?next=${encodeURIComponent(path)}`}>
                  {L('I already have an account')}
                </a>
              </div>
            )}
            {state === 'mismatch' && (
              <Form action="/sign-out" className="mt-4">
                <Button variant="secondary">{L('Sign out')}</Button>
              </Form>
            )}
          </>
        )}
      </Card>
    </div>
  );
}
