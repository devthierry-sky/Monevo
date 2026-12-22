-- CreateTable
CREATE TABLE "RecurringBillOccurrence" (
    "id" TEXT NOT NULL,
    "recurringBillId" TEXT NOT NULL,
    "dueDate" DATE NOT NULL,
    "amount" DECIMAL(12,2) NOT NULL,
    "isPaid" BOOLEAN NOT NULL DEFAULT false,
    "paidAt" TIMESTAMP(3),
    "transactionId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "RecurringBillOccurrence_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "RecurringBillOccurrence_transactionId_key" ON "RecurringBillOccurrence"("transactionId");

-- CreateIndex
CREATE UNIQUE INDEX "RecurringBillOccurrence_recurringBillId_dueDate_key" ON "RecurringBillOccurrence"("recurringBillId", "dueDate");

-- CreateIndex
CREATE INDEX "RecurringBillOccurrence_recurringBillId_idx" ON "RecurringBillOccurrence"("recurringBillId");

-- CreateIndex
CREATE INDEX "RecurringBillOccurrence_transactionId_idx" ON "RecurringBillOccurrence"("transactionId");

-- AddForeignKey
ALTER TABLE "RecurringBillOccurrence" ADD CONSTRAINT "RecurringBillOccurrence_recurringBillId_fkey" FOREIGN KEY ("recurringBillId") REFERENCES "RecurringBill"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RecurringBillOccurrence" ADD CONSTRAINT "RecurringBillOccurrence_transactionId_fkey" FOREIGN KEY ("transactionId") REFERENCES "Transaction"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Backfill: ocorrências pagas (o valor pago tem prioridade; senão o valor da conta)
INSERT INTO "RecurringBillOccurrence" (
    "id", "recurringBillId", "dueDate", "amount", "isPaid", "paidAt",
    "transactionId", "createdAt", "updatedAt"
)
SELECT
    gen_random_uuid()::text,
    bill.id,
    occurrence_date::date,
    COALESCE((bill."occurrenceAmounts" ->> occurrence_date)::numeric(12,2), bill."amount"),
    true,
    bill."updatedAt",
    linked.id,
    now(),
    now()
FROM "RecurringBill" bill
CROSS JOIN LATERAL jsonb_array_elements_text(bill."paidOccurrences") AS occurrence_date
LEFT JOIN "Transaction" linked
    ON linked."recurringBillId" = bill.id
   AND linked."recurringOccurrenceDate" = occurrence_date::date
ON CONFLICT ("recurringBillId", "dueDate") DO NOTHING;

-- Backfill: overrides de valor ainda não pagos
INSERT INTO "RecurringBillOccurrence" (
    "id", "recurringBillId", "dueDate", "amount", "isPaid", "paidAt",
    "transactionId", "createdAt", "updatedAt"
)
SELECT
    gen_random_uuid()::text,
    bill.id,
    entry.key::date,
    entry.value::numeric(12,2),
    false,
    NULL,
    NULL,
    now(),
    now()
FROM "RecurringBill" bill
CROSS JOIN LATERAL jsonb_each_text(bill."occurrenceAmounts") AS entry
WHERE NOT EXISTS (
    SELECT 1
    FROM jsonb_array_elements_text(bill."paidOccurrences") AS paid_date
    WHERE paid_date = entry.key
)
ON CONFLICT ("recurringBillId", "dueDate") DO NOTHING;

-- Metadados órfãos pré-existentes (data de ocorrência sem conta recorrente).
-- Não é dado financeiro: a movimentação e sua data permanecem intactas.
UPDATE "Transaction"
SET "recurringOccurrenceDate" = NULL
WHERE "recurringBillId" IS NULL
  AND "recurringOccurrenceDate" IS NOT NULL;

-- CheckConstraints
ALTER TABLE "Transaction" ADD CONSTRAINT "Transaction_amount_positive_check" CHECK ("amount" > 0);
ALTER TABLE "Transaction" ADD CONSTRAINT "Transaction_recurring_pair_check" CHECK (("recurringBillId" IS NULL) = ("recurringOccurrenceDate" IS NULL));

ALTER TABLE "RecurringBill" ADD CONSTRAINT "RecurringBill_amount_positive_check" CHECK ("amount" > 0);
ALTER TABLE "RecurringBill" ADD CONSTRAINT "RecurringBill_due_day_check" CHECK ("dueDay" BETWEEN 1 AND 31);
ALTER TABLE "RecurringBill" ADD CONSTRAINT "RecurringBill_date_range_check" CHECK ("endDate" IS NULL OR "endDate" >= "startDate");

ALTER TABLE "Budget" ADD CONSTRAINT "Budget_limit_positive_check" CHECK ("limit" > 0);
ALTER TABLE "Budget" ADD CONSTRAINT "Budget_month_year_check" CHECK ("monthYear" ~ '^\d{4}-(0[1-9]|1[0-2])$');

ALTER TABLE "Goal" ADD CONSTRAINT "Goal_amounts_check" CHECK ("targetAmount" > 0 AND "currentAmount" >= 0);

ALTER TABLE "Investment" ADD CONSTRAINT "Investment_amount_positive_check" CHECK ("amount" > 0);
ALTER TABLE "Investment" ADD CONSTRAINT "Investment_optional_values_check" CHECK (
    ("cdiPercent" IS NULL OR "cdiPercent" >= 0)
    AND ("quantity" IS NULL OR "quantity" >= 0)
    AND ("currentPrice" IS NULL OR "currentPrice" >= 0)
);

ALTER TABLE "RecurringBillOccurrence" ADD CONSTRAINT "RecurringBillOccurrence_amount_positive_check" CHECK ("amount" > 0);
