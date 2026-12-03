/**
 * Café menu for owners: add items one by one or paste a whole menu, change prices, hide items
 * that are off for now, reorder and remove. Customers see the items that are switched on.
 */
import type { Router } from '../http/router';
import type { Ctx } from '../http/core';
import { field, formObject, readBody, redirect } from '../http/core';
import { render } from '../http/render';
import { db, tx } from '../db';
import { DomainError, notFound } from '../domain/errors';
import { loadCafeById } from '../domain/views';
import { addMenuItems, groupMenu, loadMenu, moveMenuItem, parseMenuText, validateMenuItem } from '../domain/menu';
import { withBiz, audit } from './dashboard-core';
import { MenuPage } from '../../ui/pages/dashboard/Menu';
import type { BusinessContext } from '../auth/guards';

const HOME = '/dashboard/menu';

async function page(ctx: Ctx, biz: BusinessContext, o: { values?: Record<string, string>; errors?: Record<string, string>; pasteText?: string; status?: number } = {}) {
  const cafe = await loadCafeById(db, biz.id);
  if (!cafe) throw notFound('Café');
  const sections = groupMenu(await loadMenu(db, biz.id));
  return render(ctx, <MenuPage biz={biz} cafe={cafe} sections={sections} values={o.values} errors={o.errors} pasteText={o.pasteText} />, {
    title: 'Café menu',
    noindex: true,
    status: o.status,
  });
}

export function dashboardMenuRoutes(r: Router) {
  r.get(HOME, withBiz({ owner: true }, async (ctx, biz) => page(ctx, biz)));

  r.post(
    `${HOME}/items`,
    withBiz({ owner: true }, async (ctx, biz) => {
      const v = formObject(await readBody(ctx));
      const { draft, errors } = validateMenuItem(v);
      if (!draft) return page(ctx, biz, { values: v, errors, status: 422 });
      try {
        await tx((q) => addMenuItems(q, biz.id, [draft]));
      } catch (e) {
        if (e instanceof DomainError) return page(ctx, biz, { values: v, errors: { name: e.message }, status: 422 });
        throw e;
      }
      await audit(biz, ctx.user!.id, 'menu.item_added', 'business', biz.id, { name: draft.name });
      return redirect(ctx, `${HOME}#add`, { type: 'success', message: `${draft.name} added to your menu.` });
    }),
  );

  r.post(
    `${HOME}/paste`,
    withBiz({ owner: true }, async (ctx, biz) => {
      const text = field(await readBody(ctx), 'menu').slice(0, 8000);
      const { items, skipped } = parseMenuText(text);
      if (!items.length) return page(ctx, biz, { pasteText: text, errors: { paste: 'Nothing to add. Write one item per line, like “Flat white 3.50”.' }, status: 422 });
      try {
        await tx((q) => addMenuItems(q, biz.id, items));
      } catch (e) {
        if (e instanceof DomainError) return page(ctx, biz, { pasteText: text, errors: { paste: e.message }, status: 422 });
        throw e;
      }
      await audit(biz, ctx.user!.id, 'menu.pasted', 'business', biz.id, { items: items.length, skipped: skipped.length });
      const message = skipped.length ? `${items.length} items added. ${skipped.length} lines were too long and skipped.` : `${items.length} items added to your menu.`;
      return redirect(ctx, HOME, { type: 'success', message });
    }),
  );

  r.post(
    `${HOME}/items/:id`,
    withBiz({ owner: true }, async (ctx, biz) => {
      const v = formObject(await readBody(ctx));
      const { draft, errors } = validateMenuItem(v);
      if (!draft) return redirect(ctx, HOME, { type: 'error', message: Object.values(errors)[0] });
      const res = await db.query(`update menu_items set name = $3, price_minor = $4, section = $5, description = $6, updated_at = now() where id = $1 and business_id = $2`, [
        ctx.params.id,
        biz.id,
        draft.name,
        draft.priceMinor,
        draft.section,
        draft.description,
      ]);
      if (!res.rowCount) throw notFound('Menu item');
      await audit(biz, ctx.user!.id, 'menu.item_changed', 'menu_item', ctx.params.id);
      return redirect(ctx, HOME, { type: 'success', message: `${draft.name} updated on your menu.` });
    }),
  );

  r.post(
    `${HOME}/items/:id/toggle`,
    withBiz({ owner: true }, async (ctx, biz) => {
      await readBody(ctx);
      const res = await db.query<{ name: string; is_available: boolean }>(
        `update menu_items set is_available = not is_available, updated_at = now() where id = $1 and business_id = $2 returning name, is_available`,
        [ctx.params.id, biz.id],
      );
      const row = res.rows[0];
      if (!row) throw notFound('Menu item');
      await audit(biz, ctx.user!.id, row.is_available ? 'menu.item_shown' : 'menu.item_hidden', 'menu_item', ctx.params.id);
      return redirect(ctx, HOME, { type: 'success', message: row.is_available ? `${row.name} is on the menu again.` : `${row.name} is hidden from customers.` });
    }),
  );

  r.post(
    `${HOME}/items/:id/move`,
    withBiz({ owner: true }, async (ctx, biz) => {
      const dir = field(await readBody(ctx), 'dir') === 'down' ? 'down' : 'up';
      await tx((q) => moveMenuItem(q, biz.id, ctx.params.id, dir));
      return redirect(ctx, HOME);
    }),
  );

  r.post(
    `${HOME}/items/:id/remove`,
    withBiz({ owner: true }, async (ctx, biz) => {
      await readBody(ctx);
      const res = await db.query<{ name: string }>(`delete from menu_items where id = $1 and business_id = $2 returning name`, [ctx.params.id, biz.id]);
      const row = res.rows[0];
      if (!row) throw notFound('Menu item');
      await audit(biz, ctx.user!.id, 'menu.item_removed', 'menu_item', ctx.params.id, { name: row.name });
      return redirect(ctx, HOME, { type: 'success', message: `${row.name} removed from your menu.` });
    }),
  );
}
