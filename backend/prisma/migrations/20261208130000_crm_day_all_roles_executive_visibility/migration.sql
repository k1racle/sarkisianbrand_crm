-- «Мой день», задачи и файлы доступны всем внутренним ролям CRM.
-- Воронка продаж и сделки остаются у ролей продаж на уровне @Roles контроллера.
INSERT INTO "RolePermission" ("role", "permissionId")
SELECT r.role::"UserRole", p."id"
FROM (VALUES ('MARKETPLACE_MANAGER'), ('CONTENT_MANAGER'), ('IT_SUPPORT'), ('WAREHOUSE'), ('CURATOR')) AS r(role)
CROSS JOIN "Permission" p
WHERE p."key" IN ('crm.read', 'crm.write')
ON CONFLICT DO NOTHING;

-- Высшее руководство видит все разделы, кроме настроек CRM.
-- partners.write/partners.payouts нужны для видимости страниц документов, подарков и выплат;
-- сами операции записи и решения по выплатам остаются ограничены @Roles('ADMIN','SUPERVISOR')/@Roles('ADMIN').
INSERT INTO "RolePermission" ("role", "permissionId")
SELECT 'EXECUTIVE'::"UserRole", "id" FROM "Permission"
WHERE "key" IN (
  'lms.read', 'lms.write', 'loyalty.read',
  'partners.read', 'partners.write', 'partners.payouts',
  'promotions.read', 'gift_card_product.read', 'gift_cards.read',
  'admin.read', 'catalog.read'
)
ON CONFLICT DO NOTHING;
