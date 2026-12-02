import type { ReactNode } from 'react';
import type { Router } from '../http/router';
import type { Ctx } from '../http/core';
import { field, fieldAll, formObject, json, readBody, redirect } from '../http/core';
import { render } from '../http/render';
import { db, many, maybeOne, one } from '../db';
import { requireAdmin } from '../auth/guards';
import { notFound } from '../domain/errors';
import { loadPlans } from '../domain/plans';
import { planFeaturesSchema } from '../../shared/schemas';
import { Logo } from '../../ui/components/brand';
import { Alert, Badge, Button, Card, CardHeader, Checkbox, Field, FlashMessage, Form, Input, PageHeader, Select, Stat, Tabs } from '../../ui/components/ui';
import { dateShort, dateTime, moneyWhole, num, relative } from '../../shared/format';
import { config } from '../config';
import { mailSettings, sendMail, MailError } from '../mail/smtp';
import { Island } from '../../ui/islands/Island';
import { usePage } from '../../ui/page-context';

export function AdminLayout({ tab, children }: { tab: string; children: ReactNode }) {
  const { badges } = usePage();
  return (
    <div className="min-h-screen bg-cream">
      <header className="border-b border-beige bg-coffee text-cream">
        <div className="mx-auto flex h-14 max-w-[1240px] items-center gap-4 px-4">
          <Logo tone="light" />
          <span className="badge bg-terracotta text-white">Platform admin</span>
          <Form action="/sign-out" className="ml-auto">
            <button className="btn btn-sm text-cream hover:bg-cream/10" type="submit">
              Sign out
            </button>
          </Form>
        </div>
      </header>
      <main className="mx-auto max-w-[1240px] px-4 py-6">
        <Tabs
          current={tab}
          items={[
            { key: 'cafes', href: '/admin', label: 'Cafés' },
            { key: 'previews', href: '/admin/previews', label: 'Previews' },
            { key: 'plans', href: '/admin/plans', label: 'Plans' },
            { key: 'requests', href: '/admin/requests', label: badges.messages ? `Messages (${badges.messages} new)` : 'Messages' },
            { key: 'logs', href: '/admin/logs', label: 'Error logs' },
            { key: 'demo', href: '/admin/demo', label: 'Demo data' },
          ]}
        />
        <FlashMessage />
        {children}
      </main>
    </div>
  );
}

export function guard(fn: (ctx: Ctx) => Promise<any>) {
  return async (ctx: Ctx) => {
    const r = requireAdmin(ctx);
    if (r) return r;
    const unread = await one<{ n: number }>(db, `select count(*)::int as n from demo_requests where status = 'new'`);
    ctx.state.badges = { messages: unread.n };
    return fn(ctx);
  };
}

async function adminAudit(ctx: Ctx, action: string, targetType: string, targetId: string, metadata: object = {}) {
  await db.query(`insert into audit_logs (business_id, actor_user_id, action, target_type, target_id, metadata) values (null, $1, $2, $3, $4, $5)`, [ctx.user!.id, action, targetType, targetId, metadata]);
}

export function adminRoutes(r: Router) {
  r.get(
    '/admin',
    guard(async (ctx) => {
      const m = await one<any>(
        db,
        `select (select count(*)::int from businesses where not is_demo and status <> 'preview') as cafes,
                (select count(*)::int from businesses where status = 'active' and not is_demo) as active_cafes,
                (select count(*)::int from businesses where status = 'onboarding') as onboarding,
                (select count(*)::int from businesses where status = 'suspended') as suspended,
                (select count(*)::int from loyalty_memberships) as members,
                (select count(*)::int from loyalty_transactions where created_at > now() - interval '30 days') as txns,
                (select count(*)::int from demo_requests where status = 'new') as requests,
                (select count(*)::int from error_logs where created_at > now() - interval '7 days') as errors`,
      );
      const cafes = await many<any>(
        db,
        `select b.id, b.name, b.slug, b.city, b.status, b.is_demo, b.created_at, s.plan_id, s.status as sub_status, s.payment_status, s.requested_plan_id,
                (select count(*)::int from loyalty_memberships m where m.business_id = b.id) as members,
                (select count(*)::int from loyalty_transactions t where t.business_id = b.id and t.created_at > now() - interval '30 days') as txns_30d
           from businesses b left join subscriptions s on s.business_id = b.id where b.status <> 'preview' order by b.created_at desc limit 200`,
      );
      return render(
        ctx,
        <AdminLayout tab="cafes">
          <PageHeader title="Cafés" description="Platform view. Customer personal data is not shown here." />
          {m.requests > 0 && (
            <Alert tone="warning" className="mb-4" title={`You have ${m.requests} new message${m.requests === 1 ? '' : 's'}`}>
              People wrote to you through the website. <a className="link font-medium" href="/admin/requests">Read and reply</a>
            </Alert>
          )}
          <div className="mb-5 grid grid-cols-2 gap-3 md:grid-cols-4">
            <Stat label="Cafés (excl. demo)" value={num(m.cafes)} hint={`${m.active_cafes} active · ${m.onboarding} onboarding · ${m.suspended} suspended`} />
            <Stat label="Loyalty memberships" value={num(m.members)} hint="all cafés" />
            <Stat label="Transactions (30 days)" value={num(m.txns)} />
            <Stat label="New messages" value={num(m.requests)} hint={`${m.errors} errors in 7 days`} />
          </div>
          <Card>
            <div className="overflow-x-auto">
              <table className="table">
                <thead>
                  <tr>
                    <th>Café</th>
                    <th>Status</th>
                    <th>Plan</th>
                    <th>Subscription</th>
                    <th className="text-right">Members</th>
                    <th className="text-right">Txns 30d</th>
                    <th>Created</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {cafes.map((c) => (
                    <tr key={c.id}>
                      <td>
                        <a href={`/c/${c.slug}`} className="font-medium hover:underline" target="_blank">
                          {c.name}
                        </a>
                        <div className="text-[12px] text-muted-ink">
                          {c.city ?? '—'} {c.is_demo && <Badge tone="warning">demo</Badge>}
                        </div>
                      </td>
                      <td>
                        <Badge tone={c.status === 'active' ? 'success' : c.status === 'suspended' ? 'error' : 'neutral'}>{c.status}</Badge>
                      </td>
                      <td className="capitalize">
                        {c.plan_id}
                        {c.requested_plan_id && <div className="text-[12px] text-warning-ink">requests {c.requested_plan_id}</div>}
                      </td>
                      <td className="text-[13px]">
                        {c.sub_status}
                        <div className="text-[12px] text-muted-ink">{c.payment_status}</div>
                      </td>
                      <td className="text-right tnum">{c.members}</td>
                      <td className="text-right tnum">{c.txns_30d}</td>
                      <td className="whitespace-nowrap text-[13px] text-muted-ink">{dateShort(c.created_at, 'UTC')}</td>
                      <td className="min-w-[230px]">
                        <div className="flex flex-wrap gap-1.5">
                          {c.status !== 'onboarding' && (
                            <Form action={`/admin/cafes/${c.id}/status`}>
                              <input type="hidden" name="status" value={c.status === 'suspended' ? 'active' : 'suspended'} />
                              <Button size="sm" variant={c.status === 'suspended' ? 'secondary' : 'danger-ghost'}>
                                {c.status === 'suspended' ? 'Reactivate' : 'Suspend'}
                              </Button>
                            </Form>
                          )}
                          {!c.is_demo && (
                            <Form action={`/admin/cafes/${c.id}/subscription`} className="flex gap-1.5">
                              <select name="action" className="select h-9 min-h-0 w-36 text-[13px]" aria-label="Subscription action">
                                <option value="activate">Activate plan</option>
                                {c.requested_plan_id && <option value="apply_request">Apply requested plan</option>}
                                <option value="mark_paid">Mark period paid</option>
                                <option value="past_due">Mark past due</option>
                                <option value="cancel">Cancel</option>
                              </select>
                              <Button size="sm" variant="secondary">
                                Apply
                              </Button>
                            </Form>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </AdminLayout>,
        { title: 'Admin', noindex: true },
      );
    }),
  );

  r.post(
    '/admin/cafes/:id/status',
    guard(async (ctx) => {
      const status = field(await readBody(ctx), 'status') === 'active' ? 'active' : 'suspended';
      const r2 = await db.query(
        `update businesses set status = $2, suspended_at = case when $2 = 'suspended' then now() else null end, updated_at = now() where id = $1 and status <> 'onboarding'`,
        [ctx.params.id, status],
      );
      if (!r2.rowCount) throw notFound('Café');
      await adminAudit(ctx, `admin.cafe_${status}`, 'business', ctx.params.id);
      return redirect(ctx, '/admin', { type: 'success', message: status === 'active' ? 'Café reactivated.' : 'Café suspended.' });
    }),
  );

  r.post(
    '/admin/cafes/:id/subscription',
    guard(async (ctx) => {
      const action = field(await readBody(ctx), 'action');
      const sub = await maybeOne<any>(db, 'select * from subscriptions where business_id = $1', [ctx.params.id]);
      if (!sub) throw notFound('Subscription');
      const q: Record<string, string> = {
        activate: `update subscriptions set status = 'active', current_period_start = now(), current_period_end = now() + interval '1 month', updated_at = now() where business_id = $1`,
        apply_request: `update subscriptions set plan_id = coalesce(requested_plan_id, plan_id), requested_plan_id = null, updated_at = now() where business_id = $1`,
        mark_paid: `update subscriptions set payment_status = 'paid', provider = 'manual', current_period_start = now(), current_period_end = now() + interval '1 month', updated_at = now() where business_id = $1`,
        past_due: `update subscriptions set status = 'past_due', payment_status = 'failed', updated_at = now() where business_id = $1`,
        cancel: `update subscriptions set status = 'cancelled', updated_at = now() where business_id = $1`,
      };
      if (!q[action]) throw notFound();
      await db.query(q[action], [ctx.params.id]);
      await adminAudit(ctx, `admin.subscription_${action}`, 'subscription', sub.id);
      return redirect(ctx, '/admin', { type: 'success', message: 'Subscription updated. Payments are recorded manually; nothing was charged.' });
    }),
  );

  r.get(
    '/admin/plans',
    guard(async (ctx) => {
      const plans = await loadPlans(db, true);
      const featureKeys = Object.keys(planFeaturesSchema.parse({}).features);
      return render(
        ctx,
        <AdminLayout tab="plans">
          <PageHeader title="Plans" description="The single source of truth for prices, features and limits shown on the pricing page and enforced in the app." />
          <div className="grid gap-4 lg:grid-cols-3">
            {plans.map((p) => (
              <Card key={p.id} className="p-5">
                <Form action={`/admin/plans/${p.id}`} className="grid gap-3">
                  <div className="flex items-center justify-between">
                    <h2 className="text-[17px] font-semibold">{p.id}</h2>
                    <span className="text-[13px] text-muted-ink">{moneyWhole(p.monthlyPriceMinor, p.currency)}/month</span>
                  </div>
                  <Field label="Name" name={`name`}>
                    <Input name="name" defaultValue={p.name} required />
                  </Field>
                  <Field label="Description" name="description">
                    <Input name="description" defaultValue={p.description} />
                  </Field>
                  <div className="grid grid-cols-2 gap-3">
                    <Field label="Monthly price" name="price">
                      <Input name="price" defaultValue={(p.monthlyPriceMinor / 100).toFixed(2)} required />
                    </Field>
                    <Field label="Status" name="status">
                      <Select name="status" defaultValue={p.status}>
                        <option value="active">active</option>
                        <option value="hidden">hidden</option>
                        <option value="retired">retired</option>
                      </Select>
                    </Field>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    {(['programmes', 'staffSeats', 'activeCampaigns', 'locations'] as const).map((k) => (
                      <Field key={k} label={k} name={`limit_${k}`}>
                        <Input name={`limit_${k}`} type="number" min={0} defaultValue={String(p.features.limits[k])} />
                      </Field>
                    ))}
                  </div>
                  <fieldset className="grid grid-cols-2 gap-1.5 text-[13px]">
                    <legend className="label">Features</legend>
                    {featureKeys.map((k) => (
                      <label key={k} className="flex items-center gap-2">
                        <input type="checkbox" name="feature" value={k} defaultChecked={Boolean((p.features.features as any)[k])} className="checkbox h-4 w-4" /> {k}
                      </label>
                    ))}
                  </fieldset>
                  <Checkbox name="recommended" value="1" defaultChecked={p.recommended} label="Mark as recommended" />
                  <Button size="sm">Save {p.name}</Button>
                </Form>
              </Card>
            ))}
          </div>
        </AdminLayout>,
        { title: 'Plans', noindex: true },
      );
    }),
  );

  r.post(
    '/admin/plans/:id',
    guard(async (ctx) => {
      const body = await readBody(ctx);
      const v = formObject(body);
      const plan = await maybeOne<any>(db, 'select * from plans where id = $1', [ctx.params.id]);
      if (!plan) throw notFound('Plan');
      const price = Math.round(Number(String(v.price).replace(',', '.')) * 100);
      if (!Number.isFinite(price) || price < 0 || price > 10_000_000) return redirect(ctx, '/admin/plans', { type: 'error', message: 'Enter a valid price.' });
      const features = Object.fromEntries(fieldAll(body, 'feature').map((k) => [k, true]));
      const limits = Object.fromEntries((['programmes', 'staffSeats', 'activeCampaigns', 'locations'] as const).map((k) => [k, Math.max(0, Number(v[`limit_${k}`]) || 0)]));
      limits.programmes = Math.max(1, limits.programmes);
      limits.staffSeats = Math.max(1, limits.staffSeats);
      limits.locations = Math.max(1, limits.locations);
      const fc = { ...plan.feature_configuration, features, limits };
      planFeaturesSchema.parse(fc);
      await db.query(`update plans set name = $2, description = $3, monthly_price_minor = $4, status = $5, feature_configuration = $6, is_recommended = $7, updated_at = now() where id = $1`, [
        plan.id,
        v.name?.trim() || plan.name,
        v.description?.trim() ?? '',
        price,
        ['active', 'hidden', 'retired'].includes(v.status) ? v.status : 'active',
        fc,
        v.recommended === '1',
      ]);
      await adminAudit(ctx, 'admin.plan_updated', 'plan', plan.id, { price, limits });
      return redirect(ctx, '/admin/plans', { type: 'success', message: 'Plan saved. The pricing page and limits use it immediately.' });
    }),
  );

  r.get(
    '/admin/requests',
    guard(async (ctx) => {
      const filter = ctx.query.get('show') === 'all' ? 'all' : ctx.query.get('show') === 'done' ? 'done' : 'open';
      const where = filter === 'all' ? 'true' : filter === 'done' ? `status <> 'new'` : `status = 'new'`;
      const rows = await many<any>(db, `select * from demo_requests where ${where} order by created_at desc limit 300`);
      const replies = await many<any>(
        db,
        `select r.request_id, r.body, r.channel, r.status, r.error, r.created_at, u.name as author
           from message_replies r left join users u on u.id = r.author_user_id
          where r.request_id = any($1::uuid[]) order by r.created_at`,
        [rows.map((d) => d.id)],
      );
      const mailReady = Boolean(mailSettings());
      const counts = await one<{ open: number; done: number }>(db, `select count(*) filter (where status = 'new')::int as open, count(*) filter (where status <> 'new')::int as done from demo_requests`);
      return render(
        ctx,
        <AdminLayout tab="requests">
          <PageHeader title="Messages" description="Messages and demo requests from the website. Reply right here." />
          <div className="mb-4 flex flex-wrap gap-2">
            {[
              ['open', `New (${counts.open})`],
              ['done', `Replied or closed (${counts.done})`],
              ['all', 'All'],
            ].map(([k, l]) => (
              <a key={k} href={k === 'open' ? '/admin/requests' : `/admin/requests?show=${k}`} className={`btn btn-sm ${filter === k ? 'btn-primary' : 'btn-secondary'}`} aria-current={filter === k ? 'page' : undefined}>
                {l}
              </a>
            ))}
          </div>
          {rows.length === 0 ? (
            <Card className="p-8 text-center text-muted-ink">{filter === 'open' ? 'No new messages. Messages people send through the Contact and Demo pages appear here.' : 'Nothing here yet.'}</Card>
          ) : (
            <ul className="grid gap-3">
              {rows.map((d) => {
                const wa = d.phone ? String(d.phone).replace(/[^0-9]/g, '') : '';
                return (
                  <li key={d.id}>
                    <Card className={`p-5 ${d.status === 'new' ? 'border-terracotta' : ''}`}>
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-[16px] font-semibold">{d.name}</span>
                            <Badge tone={d.kind === 'demo' ? 'accent' : 'neutral'}>{d.kind === 'demo' ? 'Demo request' : 'Contact message'}</Badge>
                            {d.status === 'new' && <Badge tone="accent">New</Badge>}
                            {d.status === 'contacted' && <Badge tone="success">Replied</Badge>}
                            {d.status === 'closed' && <Badge tone="neutral">Closed</Badge>}
                          </div>
                          <p className="mt-0.5 text-[13.5px] text-muted-ink">
                            {dateTime(d.created_at, 'Asia/Famagusta')} · {relative(d.created_at)}
                            {d.cafe_name ? ` · ${d.cafe_name}` : ''}
                            {d.city ? `, ${d.city}` : ''}
                          </p>
                        </div>
                        <div className="text-[13.5px] sm:text-right">
                          <a className="link" href={`mailto:${d.email}`}>
                            {d.email}
                          </a>
                          {d.phone && (
                            <a className="block text-muted-ink hover:text-ink" href={`tel:${d.phone.replace(/[^+0-9]/g, '')}`}>
                              {d.phone}
                            </a>
                          )}
                        </div>
                      </div>
                      {d.message ? <p className="mt-3 whitespace-pre-wrap text-[15px] leading-relaxed">{d.message}</p> : <p className="mt-3 text-[14px] text-muted-ink">No message text (demo request).</p>}
                      {replies.filter((r) => r.request_id === d.id).length > 0 && (
                        <ul className="mt-4 space-y-2">
                          {replies
                            .filter((r) => r.request_id === d.id)
                            .map((r, i) => (
                              <li key={i} className="rounded-[12px] border border-beige bg-cream px-4 py-3">
                                <p className="text-[12.5px] text-muted-ink">
                                  {r.author ?? 'Admin'} · {dateTime(r.created_at, 'Asia/Famagusta')} ·{' '}
                                  {r.status === 'sent' ? 'emailed' : r.status === 'failed' ? <span className="text-error">not sent: {r.error}</span> : r.channel === 'whatsapp' ? 'opened in WhatsApp' : 'opened in email app'}
                                </p>
                                <p className="mt-1 whitespace-pre-wrap text-[14.5px]">{r.body}</p>
                              </li>
                            ))}
                        </ul>
                      )}
                      <div className="mt-4 flex flex-wrap items-start gap-2 border-t border-beige pt-3">
                        <Island
                          name="ReplyBox"
                          props={{
                            sendUrl: `/admin/requests/${d.id}/reply`,
                            logUrl: `/admin/requests/${d.id}/reply-log`,
                            csrf: ctx.csrfToken,
                            email: d.email,
                            phone: d.phone ? String(d.phone).replace(/[^0-9]/g, '') : '',
                            firstName: String(d.name).split(' ')[0],
                            mailReady,
                          }}
                        />
                        {d.status !== 'contacted' && (
                          <Form action={`/admin/requests/${d.id}`}>
                            <input type="hidden" name="status" value="contacted" />
                            <Button size="sm" variant="secondary">
                              Mark as replied
                            </Button>
                          </Form>
                        )}
                        {d.status !== 'closed' && (
                          <Form action={`/admin/requests/${d.id}`}>
                            <input type="hidden" name="status" value="closed" />
                            <Button size="sm" variant="secondary">
                              Close
                            </Button>
                          </Form>
                        )}
                        {d.status !== 'new' && (
                          <Form action={`/admin/requests/${d.id}`}>
                            <input type="hidden" name="status" value="new" />
                            <Button size="sm" variant="ghost">
                              Mark as new
                            </Button>
                          </Form>
                        )}
                      </div>
                    </Card>
                  </li>
                );
              })}
            </ul>
          )}
        </AdminLayout>,
        { title: 'Messages', noindex: true },
      );
    }),
  );
  r.post(
    '/admin/requests/:id/reply',
    guard(async (ctx) => {
      const d = await maybeOne<any>(db, 'select * from demo_requests where id = $1', [ctx.params.id]);
      if (!d) throw notFound();
      const body = field(await readBody(ctx), 'body').trim().slice(0, 5000);
      if (!body) return redirect(ctx, '/admin/requests', { type: 'error', message: 'Write a reply first.' });
      const settings = mailSettings();
      if (!settings) return redirect(ctx, '/admin/requests', { type: 'error', message: 'Email sending isn’t set up. Use “Open in my email app” instead.' });
      try {
        await sendMail({ to: d.email, subject: 'Re: your message to Perkora', text: body, replyTo: config().NOTIFY_EMAIL || undefined }, settings);
        await db.query(`insert into message_replies (request_id, author_user_id, body, channel, status) values ($1, $2, $3, 'email', 'sent')`, [d.id, ctx.user!.id, body]);
        await db.query(`update demo_requests set status = 'contacted', read_at = coalesce(read_at, now()) where id = $1`, [d.id]);
        return redirect(ctx, '/admin/requests', { type: 'success', message: `Reply sent to ${d.email}.` });
      } catch (e) {
        const msg = e instanceof MailError ? e.message : 'Sending failed.';
        await db.query(`insert into message_replies (request_id, author_user_id, body, channel, status, error) values ($1, $2, $3, 'email', 'failed', $4)`, [d.id, ctx.user!.id, body, msg.slice(0, 300)]);
        return redirect(ctx, '/admin/requests', { type: 'error', message: `Your reply was not sent: ${msg}` });
      }
    }),
  );
  r.post(
    '/admin/requests/:id/reply-log',
    guard(async (ctx) => {
      const d = await maybeOne<{ id: string }>(db, 'select id from demo_requests where id = $1', [ctx.params.id]);
      if (!d) throw notFound();
      const b = (await readBody(ctx)) as any;
      const body = String(b.json?.body ?? field(b, 'body') ?? '').trim().slice(0, 5000);
      const channel = String(b.json?.channel ?? field(b, 'channel')) === 'whatsapp' ? 'whatsapp' : 'email_app';
      if (body) {
        await db.query(`insert into message_replies (request_id, author_user_id, body, channel, status) values ($1, $2, $3, $4, 'opened')`, [d.id, ctx.user!.id, body, channel]);
        await db.query(`update demo_requests set status = 'contacted', read_at = coalesce(read_at, now()) where id = $1`, [d.id]);
      }
      return json({ ok: true });
    }),
  );
  r.post(
    '/admin/requests/:id',
    guard(async (ctx) => {
      const status = field(await readBody(ctx), 'status');
      if (['new', 'contacted', 'closed'].includes(status)) await db.query('update demo_requests set status = $2, read_at = coalesce(read_at, now()) where id = $1', [ctx.params.id, status]);
      let back = '/admin/requests';
      try {
        const u = new URL(String(ctx.req.headers.referer ?? ''));
        if (u.pathname === '/admin/requests' && /^(\?show=(all|done))?$/.test(u.search)) back = u.pathname + u.search;
      } catch {
        /* no referer */
      }
      return redirect(ctx, back, { type: 'success', message: status === 'contacted' ? 'Marked as replied.' : status === 'closed' ? 'Closed.' : 'Marked as new.' });
    }),
  );

  r.get(
    '/admin/logs',
    guard(async (ctx) => {
      const rows = await many<any>(db, `select id, level, message, path, method, error_code, created_at from error_logs order by created_at desc limit 200`);
      return render(
        ctx,
        <AdminLayout tab="logs">
          <PageHeader title="Error logs" description="Server errors, newest first. Messages are truncated and contain no passwords or tokens." />
          <Card>
            <div className="overflow-x-auto">
              <table className="table">
                <thead>
                  <tr>
                    <th>When</th>
                    <th>Request</th>
                    <th>Error</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.length === 0 && (
                    <tr>
                      <td colSpan={3} className="text-muted-ink">
                        No errors logged.
                      </td>
                    </tr>
                  )}
                  {rows.map((e) => (
                    <tr key={e.id}>
                      <td className="whitespace-nowrap text-[13px]">{dateTime(e.created_at, 'UTC')} UTC</td>
                      <td className="text-[13px]">
                        {e.method} {e.path}
                      </td>
                      <td className="text-[13px]">
                        {e.error_code && <Badge tone="error">{e.error_code}</Badge>} {e.message}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </AdminLayout>,
        { title: 'Error logs', noindex: true },
      );
    }),
  );

  r.get(
    '/admin/demo',
    guard(async (ctx) => {
      const demo = await many<any>(db, `select b.name, b.slug, (select count(*)::int from loyalty_memberships m where m.business_id = b.id) as members from businesses b where b.is_demo order by b.name`);
      return render(
        ctx,
        <AdminLayout tab="demo">
          <PageHeader title="Demo data" description="Fictional cafés, customers and history used for sales demonstrations." />
          <Card className="max-w-2xl p-6">
            <ul className="space-y-1 text-[14.5px]">
              {demo.map((d) => (
                <li key={d.slug}>
                  <a className="link" href={`/c/${d.slug}`} target="_blank">
                    {d.name}
                  </a>{' '}
                  — {d.members} fictional members
                </li>
              ))}
              {demo.length === 0 && <li className="text-muted-ink">No demo cafés. Reset to create them.</li>}
            </ul>
            <Alert tone="warning" className="mt-5">
              Resetting deletes only records marked as demo (the demo cafés, their fictional customers and demo guest accounts) and recreates them. Real cafés and customers are never touched.
            </Alert>
            {config().DEMO_MODE ? (
              <>
                <p className="mt-5 text-[14px] text-muted-ink">
                  Choose the language for the demo café’s rewards, offers and texts. Pick Turkish before a visit to a Turkish-speaking owner; the demo owner and staff accounts open in that language too.
                </p>
                <div className="mt-3 flex flex-wrap gap-3">
                  <Form action="/admin/demo/reset">
                    <input type="hidden" name="lang" value="en" />
                    <Button variant="danger">Reset demo in English</Button>
                  </Form>
                  <Form action="/admin/demo/reset">
                    <input type="hidden" name="lang" value="tr" />
                    <Button variant="danger">Reset demo in Turkish</Button>
                  </Form>
                </div>
              </>
            ) : (
              <p className="mt-4 text-[14px] text-muted-ink">Demo mode is off (DEMO_MODE=false).</p>
            )}
          </Card>
        </AdminLayout>,
        { title: 'Demo data', noindex: true },
      );
    }),
  );

  r.post(
    '/admin/demo/reset',
    guard(async (ctx) => {
      if (!config().DEMO_MODE) throw notFound();
      const lang = field(await readBody(ctx), 'lang') === 'tr' ? 'tr' : 'en';
      const { resetDemoData } = await import('../seed/demo');
      await resetDemoData(lang);
      await adminAudit(ctx, 'admin.demo_reset', 'demo', lang);
      return redirect(ctx, '/admin/demo', { type: 'success', message: lang === 'tr' ? 'Demo data reset in Turkish.' : 'Demo data reset in English.' });
    }),
  );
}
