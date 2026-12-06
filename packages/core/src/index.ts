export * from "./shared/date";
export * from "./shared/result";
export { Money } from "./domain/value-objects/Money";
export * from "./domain/value-objects/PlatformRole";
export { slugify, assertSlug } from "./domain/value-objects/Slug";
export { normalizePhoneBr, formatPhoneBr } from "./domain/value-objects/Phone";
export { priceOrder, type Discount, type OrderTotals, type PricedLine } from "./domain/services/OrderPricing";
export { isProfileComplete, parseUserLocale, placeholderNames, USER_LOCALES, type User, type UserLocale } from "./domain/entities/User";
export type { Store, StoreStatus, StoreVisibility, PixKeyType } from "./domain/entities/Store";
export type { Product, ProductVariant, ProductCategory } from "./domain/entities/Catalog";
export type { StoreCustomer, CustomerBalance } from "./domain/entities/StoreCustomer";
export type { Order, OrderItem, OrderStatus, OrderSource } from "./domain/entities/Order";
export type { UserRepository, UpsertUserInput, CompleteProfileInput } from "./application/ports/UserRepository";
export type { AuthDirectory } from "./application/ports/AuthDirectory";
export type { StoreRepository, CreateStoreInput, UpdateStoreInput } from "./application/ports/StoreRepository";
export type { CatalogRepository, SaveProductInput, VariantInput } from "./application/ports/CatalogRepository";
export type { CustomerAccount, CustomerRepository, InvitePreview, SaveCustomerInput } from "./application/ports/CustomerRepository";
export type { SalesRepository, SalesSummary, RegisterSaleInput, ListOrdersFilter, PlaceOrderInput, ReviewOrderInput } from "./application/ports/SalesRepository";
export { PlaceOrder, ReviewOrder, MAX_ORDER_QUANTITY, MAX_ORDER_DAYS_AHEAD } from "./application/use-cases/CustomerOrders";
export { SyncUserFromAuth, type AuthUserEvent } from "./application/use-cases/SyncUserFromAuth";
export { EnsureUserFromAuth } from "./application/use-cases/EnsureUserFromAuth";
export { CompleteProfile, splitName, type AccountType } from "./application/use-cases/CompleteProfile";
export { SetLocale } from "./application/use-cases/SetLocale";
export { CreateStore, type CreateStoreCommand } from "./application/use-cases/CreateStore";
export { SaveProduct } from "./application/use-cases/SaveProduct";
export {
  ManageProductImage,
  PRODUCT_IMAGE_MAX_BYTES,
  PRODUCT_IMAGE_TYPES,
  validateProductImage,
  type ProductImageFile,
} from "./application/use-cases/ProductImage";
export { SaveCustomer, type SaveCustomerCommand } from "./application/use-cases/SaveCustomer";
export { RegisterSale } from "./application/use-cases/RegisterSale";
export { ManageCatalog, ManageCustomers, CancelSale, UpdateStoreSettings, type UpdateStoreSettingsCommand } from "./application/use-cases/StoreAdmin";
export { buildPixPayload, type PixPayloadInput } from "./domain/value-objects/PixBrCode";
export {
  normalizePixKey,
  validatePixKey,
  pixKeyProblem,
  parsePixSettings,
  isPixReady,
  isPixKeyType,
  isValidCpf,
  isValidCnpj,
  PIX_KEY_TYPES,
  type PixSettings,
} from "./domain/value-objects/PixKey";
export {
  invoiceBalanceCents,
  acceptsPayment,
  CASH_INCOME_CATEGORIES,
  CASH_EXPENSE_CATEGORIES,
  type Invoice,
  type InvoiceStatus,
  type Payment,
  type ReceiptValidation,
  type PaymentMethod,
  type PaymentSource,
  type PaymentStatus,
  type CashEntry,
  type CashKind,
  type CashCategory,
} from "./domain/entities/Invoice";
export type {
  InvoiceRepository,
  CloseInvoiceInput,
  ListInvoicesFilter,
  InvoicePaymentInfo,
  RegisterOwnerPaymentInput,
  ReportPaymentInput,
  MyInvoiceBalance,
  PaymentReviewItem,
} from "./application/ports/InvoiceRepository";
export type { CashRepository, AddCashEntryInput, CashSummary } from "./application/ports/CashRepository";
export type { ReceiptStorage } from "./application/ports/ReceiptStorage";
export type { ProductImageStorage } from "./application/ports/ProductImageStorage";
export type {
  OutboxEvent,
  OutboxRepository,
  InvoiceNotificationContext,
  NotificationContextLoader,
  OrderNotificationContext,
  OrderNotificationContextLoader,
  PushMessage,
  PushSender,
  EmailMessage,
  EmailSender,
} from "./application/ports/Notifications";
export { ManageInvoices, ReportPayment, ManageCash, RECEIPT_TYPES, RECEIPT_MAX_BYTES, type ReceiptFile } from "./application/use-cases/Invoicing";
export { ProcessOutbox, buildEmails, buildOrderEmails, buildInvoicePushes, buildOrderPushes, NotifyOrder } from "./application/use-cases/ProcessOutbox";
export {
  validateReceipt,
  sanitizeExtracted,
  isCalendarDate,
  normalizeText,
  DEFAULT_RULES,
  DEFAULT_VALIDATION_CONFIG,
  type ExtractedReceipt,
  type ReceiptValidationInput,
  type ReceiptValidationResult,
  type RuleResult,
  type RuleOutcome,
  type RuleSeverity,
  type ValidationRule,
  type ValidationConfig,
  type Verdict,
} from "./domain/receipts/ReceiptValidation";
export { parseReceiptText } from "./domain/receipts/ReceiptTextParser";
export type {
  ReceiptExtractor,
  StoredReceiptFile,
  ReceiptValidationContext,
  ReceiptValidationRepository,
  SavedReceiptValidation,
} from "./application/ports/ReceiptValidation";
export { ValidateReceipt, type ValidateReceiptOutcome } from "./application/use-cases/ValidateReceipt";
export {
  CUISINES,
  BRAND_COLORS,
  WEEKDAYS,
  isCuisine,
  parseOpeningHours,
  isOpenAt,
  describeOpeningHours,
  PT_OPENING_HOURS_WORDS,
  type OpeningHoursWords,
  menuSections,
  type CuisineId,
  type OpeningHours,
  type StorefrontStore,
  type StorefrontPage,
  type StorefrontProduct,
  type StorefrontVariant,
} from "./domain/storefront/Storefront";
export type { StorefrontRepository, StorefrontSearch } from "./application/ports/StorefrontRepository";
export type { NotificationPreferencesRepository, PushSubscriptionInput } from "./application/ports/NotificationPreferences";
export type { AdminOverview, AdminRepository, AdminUserRow, AuditAction, AuditEntry } from "./application/ports/AdminRepository";
export { ChangeUserRole, SetStoreStatus, StartImpersonation } from "./application/use-cases/AdminConsole";
export type { ReportsRepository, MonthResult, TopProduct, Receivables } from "./application/ports/ReportsRepository";
export { ExportMonthCsv, EXPORT_ROW_LIMIT, type ExportKind, type ExportFile } from "./application/use-cases/ExportReports";
export { toCsv, centsToDecimalBr, type CsvCell } from "./shared/csv";
