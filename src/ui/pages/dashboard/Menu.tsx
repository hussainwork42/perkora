import { LuArrowDown, LuArrowUp, LuClipboardPaste, LuEye, LuEyeOff, LuExternalLink, LuPencil, LuPlus, LuTrash2, LuUtensils } from 'react-icons/lu';
import { DashboardLayout } from '../../layouts/DashboardLayout';
import { Alert, Badge, Button, Card, Field, Form, Input, PageHeader, Textarea } from '../../components/ui';
import { PhoneFrame } from '../../components/mockups';
import { CafeBar } from '../../components/cafe-look';
import { MenuList, priceText } from '../../components/menu';
import type { BusinessContext } from '../../../server/auth/guards';
import type { MenuItem, MenuSection } from '../../../server/domain/menu';
import type { PublicCafe } from '../../../server/domain/views';
import { L } from '../../L';

const priceValue = (minor: number | null) => (minor == null ? '' : (minor / 100).toFixed(minor % 100 === 0 ? 0 : 2));

export function MenuPage({ biz, cafe, sections, values = {}, errors = {}, pasteText = '' }: {
  biz: BusinessContext;
  cafe: PublicCafe;
  sections: MenuSection[];
  values?: Record<string, string>;
  errors?: Record<string, string>;
  pasteText?: string;
}) {
  const all = sections.flatMap((s) => s.items);
  const visible = sections.map((s) => ({ ...s, items: s.items.filter((i) => i.available) })).filter((s) => s.items.length);
  const sectionNames = sections.map((s) => s.name).filter(Boolean);
  const empty = all.length === 0;
  return (
    <DashboardLayout biz={biz} active="menu">
      <PageHeader
        title={L('Café menu')}
        description={L('Your drinks and food, with prices. Customers see it on your café page and inside their card.')}
        actions={
          <a href={`/c/${cafe.slug}#menu`} target="_blank" rel="noopener" className="btn btn-secondary">
            <LuExternalLink className="h-4 w-4" aria-hidden="true" /> {L('See it as a customer')}
          </a>
        }
      />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-4">
          {empty && (
            <Card className="flex items-start gap-4 p-5">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-terracotta-tint text-terracotta-ink">
                <LuUtensils className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <h2 className="text-[17px] font-semibold">{L('Start your menu')}</h2>
                <p className="mt-1 text-[14.5px] text-muted-ink">{L('Add items one by one, or paste the menu you already have. You can change prices any time.')}</p>
              </div>
            </Card>
          )}

          <Card className="p-5" id="add">
            <h2 className="flex items-center gap-2 text-[17px] font-semibold">
              <LuPlus className="h-[18px] w-[18px]" aria-hidden="true" /> {L('Add an item')}
            </h2>
            <Form action="/dashboard/menu/items" className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-[minmax(0,1fr)_140px]">
              <Field label={L('Name')} name="name" error={errors.name && L(errors.name)}>
                <Input name="name" maxLength={80} required placeholder={L('Flat white')} defaultValue={values.name} error={errors.name && L(errors.name)} />
              </Field>
              <Field label={L('Price')} name="price" optional error={errors.price && L(errors.price)}>
                <Input name="price" inputMode="decimal" maxLength={12} placeholder={biz.currency === 'TRY' ? '120' : '3.50'} defaultValue={values.price} error={errors.price && L(errors.price)} />
              </Field>
              <Field label={L('Section')} name="section" optional hint={L('For example Coffee, Tea or Cakes.')} error={errors.section && L(errors.section)}>
                <Input name="section" maxLength={40} list="menu-sections" placeholder={L('Coffee')} defaultValue={values.section ?? sectionNames[sectionNames.length - 1] ?? ''} error={errors.section && L(errors.section)} />
              </Field>
              <Field label={L('Description')} name="description" optional error={errors.description && L(errors.description)} className="sm:col-span-2">
                <Input name="description" maxLength={200} placeholder={L('Double shot with silky milk')} defaultValue={values.description} error={errors.description && L(errors.description)} />
              </Field>
              <datalist id="menu-sections">
                {sectionNames.map((s) => (
                  <option key={s} value={s} />
                ))}
              </datalist>
              <div className="sm:col-span-2">
                <Button>{L('Add to menu')}</Button>
              </div>
            </Form>
          </Card>

          <details className="card group p-5" open={empty || Boolean(errors.paste)}>
            <summary className="flex cursor-pointer list-none items-center gap-2 text-[17px] font-semibold [&::-webkit-details-marker]:hidden">
              <LuClipboardPaste className="h-[18px] w-[18px]" aria-hidden="true" /> {L('Paste your whole menu')}
              <span className="ml-auto text-[13.5px] font-normal text-muted-ink group-open:hidden">{L('Open')}</span>
            </summary>
            <Form action="/dashboard/menu/paste" className="mt-4 grid gap-3">
              {errors.paste && <Alert tone="error">{L(errors.paste)}</Alert>}
              <p className="text-[14px] text-muted-ink">{L('One item per line, with the price at the end. Put a section name on its own line, ending with a colon.')}</p>
              <label className="sr-only" htmlFor="menu-text">
                {L('Paste your whole menu')}
              </label>
              <Textarea
                id="menu-text"
                name="menu"
                rows={8}
                maxLength={8000}
                defaultValue={pasteText}
                className="font-mono text-[14px]"
                placeholder={biz.currency === 'TRY' ? L('Coffee:\nEspresso 90\nFlat white 130\nCakes:\nCheesecake 160') : L('Coffee:\nEspresso 2.50\nFlat white 3.50\nCakes:\nCheesecake 4.50')}
              />
              <div>
                <Button variant="secondary">{L('Add these items')}</Button>
              </div>
            </Form>
          </details>

          {sections.map((s) => (
            <Card key={s.name || '-'} className="p-0">
              <div className="flex items-center justify-between gap-3 border-b border-beige px-5 py-3.5">
                <h2 className="text-[16px] font-semibold">{s.name || L('Without a section')}</h2>
                <span className="text-[13px] text-muted-ink tnum">{L(s.items.length === 1 ? '{0} item' : '{0} items', { 0: s.items.length })}</span>
              </div>
              <ul className="divide-y divide-beige">
                {s.items.map((it) => (
                  <MenuRow key={it.id} it={it} currency={biz.currency} first={it.id === all[0]?.id} last={it.id === all[all.length - 1]?.id} />
                ))}
              </ul>
            </Card>
          ))}
        </div>

        <aside className="space-y-3 lg:sticky lg:top-6 lg:self-start">
          <p className="text-center text-[13px] font-medium text-muted-ink">{L('What customers see')}</p>
          <PhoneFrame className="mx-auto w-[300px]">
            <div className="max-h-[560px] overflow-hidden pt-7">
              <CafeBar
                look={{ name: cafe.name, logoUrl: cafe.logoUrl, bannerUrl: cafe.bannerUrl, primaryColour: cafe.primaryColour, secondaryColour: cafe.secondaryColour, layout: cafe.settings.pageLayout, tagline: cafe.settings.tagline }}
                href="#"
                subtitle={L('Menu')}
              />
              <div className="p-3.5">
                <div className="card p-4">
                  {visible.length ? (
                    <MenuList sections={visible} currency={biz.currency} accent={cafe.primaryColour} limit={9} />
                  ) : (
                    <p className="py-8 text-center text-[14px] text-muted-ink">{L('Your menu shows here.')}</p>
                  )}
                </div>
              </div>
            </div>
          </PhoneFrame>
        </aside>
      </div>
    </DashboardLayout>
  );
}

function MenuRow({ it, currency, first, last }: { it: MenuItem; currency: string; first: boolean; last: boolean }) {
  const base = `/dashboard/menu/items/${it.id}`;
  return (
    <li className="px-5 py-3.5">
      <div className="flex items-baseline gap-3">
        <span className="min-w-0 flex-1">
          <span className={`block text-[15px] font-medium ${it.available ? '' : 'text-muted-ink line-through decoration-1'}`}>{it.name}</span>
          {it.description && <span className="block text-[13px] text-muted-ink">{it.description}</span>}
        </span>
        {!it.available && <Badge tone="neutral">{L('Hidden')}</Badge>}
        {it.priceMinor != null && <span className="shrink-0 text-[14.5px] font-semibold tnum">{priceText(it.priceMinor, currency)}</span>}
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        <Form action={`${base}/move`} className="contents">
          <input type="hidden" name="dir" value="up" />
          <button type="submit" className="btn btn-ghost btn-sm px-2" disabled={first} aria-label={L('Move {0} up', { 0: it.name })}>
            <LuArrowUp className="h-4 w-4" aria-hidden="true" />
          </button>
        </Form>
        <Form action={`${base}/move`} className="contents">
          <input type="hidden" name="dir" value="down" />
          <button type="submit" className="btn btn-ghost btn-sm px-2" disabled={last} aria-label={L('Move {0} down', { 0: it.name })}>
            <LuArrowDown className="h-4 w-4" aria-hidden="true" />
          </button>
        </Form>
        <Form action={`${base}/toggle`} className="contents">
          <button type="submit" className="btn btn-ghost btn-sm">
            {it.available ? <LuEyeOff className="h-4 w-4" aria-hidden="true" /> : <LuEye className="h-4 w-4" aria-hidden="true" />} {it.available ? L('Hide') : L('Show')}
          </button>
        </Form>
        <Form action={`${base}/remove`} className="contents">
          <button type="submit" className="btn btn-ghost btn-sm text-error" aria-label={L('Remove {0}', { 0: it.name })}>
            <LuTrash2 className="h-4 w-4" aria-hidden="true" /> <span className="hidden sm:inline">{L('Remove')}</span>
          </button>
        </Form>
        <details className="group open:w-full">
          <summary className="btn btn-ghost btn-sm inline-flex cursor-pointer list-none [&::-webkit-details-marker]:hidden">
            <LuPencil className="h-3.5 w-3.5" aria-hidden="true" /> {L('Edit')}
          </summary>
          <Form action={base} className="mt-3 grid grid-cols-1 gap-3 rounded-[14px] border border-beige bg-cream p-4 sm:grid-cols-[minmax(0,1fr)_120px]">
            <label className="grid gap-1.5 text-[14px] font-medium">
              {L('Name')}
              <Input id={`${it.id}-name`} name="name" maxLength={80} required defaultValue={it.name} />
            </label>
            <label className="grid gap-1.5 text-[14px] font-medium">
              {L('Price')}
              <Input id={`${it.id}-price`} name="price" inputMode="decimal" maxLength={12} defaultValue={priceValue(it.priceMinor)} />
            </label>
            <label className="grid gap-1.5 text-[14px] font-medium">
              {L('Section')}
              <Input id={`${it.id}-section`} name="section" maxLength={40} list="menu-sections" defaultValue={it.section} />
            </label>
            <label className="grid gap-1.5 text-[14px] font-medium sm:col-span-2">
              {L('Description')}
              <Input id={`${it.id}-description`} name="description" maxLength={200} defaultValue={it.description ?? ''} />
            </label>
            <div className="sm:col-span-2">
              <Button size="sm">{L('Save changes')}</Button>
            </div>
          </Form>
        </details>
      </div>
    </li>
  );
}
