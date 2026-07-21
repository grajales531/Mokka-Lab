export function authoritativeAddonGroups(product) {
  return (product?.addonGroups || [])
    .map((link) => link.group)
    .filter((group) => group?.active !== false);
}

export function authoritativeAddonIds(product) {
  const groups = authoritativeAddonGroups(product);
  if (groups.length) {
    return [...new Set(groups.flatMap((group) => (group.items || [])
      .filter((item) => item.active !== false)
      .map((item) => item.extraProductId)))];
  }
  return [...new Set((product?.allowedExtrasFrom || []).map((entry) => entry.extraId))];
}

export function validateAddonSelection(product, selectedIds = []) {
  const selected = [...new Set(selectedIds.map(Number))];
  const groups = authoritativeAddonGroups(product);
  if (!groups.length) {
    const allowed = new Set(authoritativeAddonIds(product));
    const invalid = selected.filter((id) => !allowed.has(id));
    return { valid: !invalid.length, invalid, errors: invalid.length ? ["Uno o más extras no están permitidos."] : [] };
  }

  const allowed = new Set(groups.flatMap((group) => group.items
    .filter((item) => item.active !== false)
    .map((item) => item.extraProductId)));
  const invalid = selected.filter((id) => !allowed.has(id));
  const errors = invalid.length ? ["Uno o más extras no están permitidos."] : [];

  for (const group of groups) {
    const groupIds = new Set(group.items.filter((item) => item.active !== false).map((item) => item.extraProductId));
    const count = selected.filter((id) => groupIds.has(id)).length;
    const minimum = group.required ? Math.max(1, group.minSelections) : group.minSelections;
    if (count < minimum) errors.push(`Selecciona al menos ${minimum} opción(es) en ${group.name}.`);
    if (count > group.maxSelections) errors.push(`Selecciona como máximo ${group.maxSelections} opción(es) en ${group.name}.`);
  }
  return { valid: errors.length === 0, invalid, errors };
}

export async function syncDefaultAddonGroup(tx, { productId, productName, extraIds = [] }) {
  const ids = [...new Set(extraIds.map(Number))].filter((id) => Number.isInteger(id) && id > 0 && id !== productId);
  const code = `product-addons-${productId}`;

  await tx.productAllowedExtra.deleteMany({ where: { productId } });
  if (ids.length) await tx.productAllowedExtra.createMany({ data: ids.map((extraId) => ({ productId, extraId })) });

  const existing = await tx.addonGroup.findUnique({ where: { code }, select: { id: true } });
  if (!ids.length) {
    if (existing) {
      await tx.productAddonGroup.deleteMany({ where: { productId, groupId: existing.id } });
      await tx.addonGroup.delete({ where: { id: existing.id } });
    }
    return null;
  }

  const group = await tx.addonGroup.upsert({
    where: { code },
    update: {
      name: `Extras para ${productName}`.slice(0, 100),
      description: "Complementos vendibles con precio, receta y stock propios.",
      minSelections: 0,
      maxSelections: ids.length,
      required: false,
      active: true,
    },
    create: {
      code,
      name: `Extras para ${productName}`.slice(0, 100),
      description: "Complementos vendibles con precio, receta y stock propios.",
      minSelections: 0,
      maxSelections: ids.length,
      required: false,
      active: true,
    },
  });
  await tx.productAddonGroup.upsert({
    where: { productId_groupId: { productId, groupId: group.id } },
    update: { sortOrder: 0 },
    create: { productId, groupId: group.id, sortOrder: 0 },
  });
  await tx.addonGroupItem.deleteMany({ where: { groupId: group.id } });
  await tx.addonGroupItem.createMany({
    data: ids.map((extraProductId, sortOrder) => ({ groupId: group.id, extraProductId, sortOrder, active: true })),
  });
  return group;
}
