# Mortgage Automator - Phase 1 MVP TODO

## Database Schema
- [x] Extend users table with tenant_id, status, phone, avatar
- [x] Create tenants table (id, name, subdomain, status, branding)
- [x] Create roles table (id, tenant_id, name, code, description, is_system)
- [x] Create permissions table (id, name, code, module, action, description)
- [x] Create role_permissions table (role_id, permission_id)
- [x] Create user_roles table (user_id, role_id, tenant_id, scope_type, scope_id)
- [x] Create tenant_settings table (tenant_id, settings)
- [x] Create product_config table (id, tenant_id, product_type, default_rate, default_term)
- [x] Create fee_config table (id, tenant_id, fee_type, name, amount, is_percentage)
- [x] Create refresh_tokens table (id, user_id, token_hash, expires_at, is_revoked)
- [x] Create audit_log table (id, tenant_id, user_id, entity_type, entity_id, action, before, after, ip, timestamp)

## Backend - Auth & IAM
- [x] Email/password login with bcrypt hashing
- [x] JWT access + refresh token generation and validation
- [x] Session management (refresh token rotation)
- [x] User CRUD procedures (create, list, get, update, disable)
- [x] Role CRUD procedures (create, list, get, update, delete)
- [x] Permission seeding for all 10 roles (SA, TA, LO, UW, CL, SV, FM, CO, BO, IN)
- [x] User role assignment with scope (global/team/branch/fund)
- [x] JWT Bearer token injection in tRPC context
- [x] Multi-tenant context injection and isolation

## Backend - Tenant Configuration
- [x] Tenant CRUD procedures
- [x] Tenant branding management (logo, colors, subdomain)
- [x] Product configuration CRUD (Bridge, Construction, Rehab, Commercial)
- [x] Fee configuration CRUD
- [x] Currency and jurisdiction settings
- [x] Audit log procedures (create, list, filter)

## Frontend - Design System
- [x] Define color palette (professional navy/teal theme)
- [x] Update index.css with CSS variables (OKLCH)
- [x] Set up AppLayout with sidebar navigation
- [x] Protected route wrapper

## Frontend - Auth Pages
- [x] Login page with email/password form
- [x] Register page for initial setup
- [x] Auth context with JWT token management (localStorage)

## Frontend - Admin Dashboard
- [x] Dashboard home with stats overview
- [x] User management page (list, create, edit, disable, assign roles)
- [x] Role management page (list, create, edit, assign permissions)
- [x] Tenant configuration page (branding, settings, portals)
- [x] Product configuration page (4 loan types with rates/terms/LTV)
- [x] Fee configuration page (create, edit, delete fees)
- [x] Audit log viewer page (filterable, paginated)

## Testing
- [x] Auth procedures unit tests (login, register, logout, me)
- [x] RBAC permission checking tests (assign, remove, list)
- [x] Tenant isolation tests (cross-tenant access blocked)
- [x] Audit log tests (create, list, filter)
- [x] Product config tests (list, update)
- [x] Fee config tests (create, delete)
- [x] All 43 tests passing

## Deployment
- [ ] robots.txt (no indexing during development)
- [ ] Final checkpoint

## Phase 2 (Pending Approval)
- [ ] CRM - Lead management
- [ ] Deal/Loan origination workflow
- [ ] Underwriting module
- [ ] Document management
- [ ] Borrower portal
- [ ] Investor portal
- [ ] Fund management
- [ ] Payment processing
- [ ] Automation engine
- [ ] Reporting & analytics
