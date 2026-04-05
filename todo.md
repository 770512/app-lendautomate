# Mortgage Automator - Phase 1 MVP TODO

[... previous content truncated for brevity ...]

## API Documentation Expansion

### Phase 1: Expanded Endpoint Coverage
- [x] Add Collections endpoints (list, get, create case, add activity, update status)
- [x] Add Funds endpoints (list, get, capital calls, investor responses)
- [x] Add Investors endpoints (list, get, update, portfolio summary)
- [x] Add Compliance endpoints (HMDA reports, audit logs, export)
- [x] Add Reporting endpoints (dashboard data, custom reports, export)
- [x] Update endpoints array in ApiDocs.tsx with 8 endpoints across 7 categories

### Phase 2: Authentication Guide Page
- [x] Create ApiDocsAuth.tsx component
- [x] Add /apidocs/auth route to App.tsx
- [x] Document API key generation workflow (3-step process)
- [x] Explain OAuth flow and bearer token usage
- [x] Add common authentication errors and solutions (401, 403, 429, 400)
- [x] Include code examples for authentication (cURL, Python, JavaScript)
- [x] Add link to auth guide from main API docs page

### Phase 3: Interactive Testing Console
- [ ] Create ApiTestingConsole.tsx component
- [ ] Add endpoint selector dropdown
- [ ] Implement request builder with parameter inputs
- [ ] Add request body editor with JSON syntax highlighting
- [ ] Implement live API call execution
- [ ] Display response with status code and formatted JSON
- [ ] Add error handling and timeout management
- [ ] Integrate into ApiDocs.tsx as expandable section

### Phase 4: Testing & Deployment
- [x] Test all new endpoints display correctly
- [x] Test authentication guide page loads
- [ ] Test API testing console with sample requests
- [ ] Verify error handling in console
- [x] Test all interactive features
- [ ] Save checkpoint
