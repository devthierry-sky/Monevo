-- Unicidade de ocorrências recorrentes: impede duas despesas para a mesma
-- conta/data mesmo sob requisições concorrentes.
CREATE UNIQUE INDEX "Transaction_recurringBillId_recurringOccurrenceDate_key"
ON "Transaction"("recurringBillId", "recurringOccurrenceDate");

-- Um orçamento por categoria/mês (NULLs continuam distintos no PostgreSQL).
CREATE UNIQUE INDEX "Budget_monthYear_categoryId_key"
ON "Budget"("monthYear", "categoryId");
