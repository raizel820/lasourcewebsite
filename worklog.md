---
Task ID: 1
Agent: Main Agent
Task: Restore lost modifications from GitHub repo and add missing service form features

Work Log:
- Cloned https://github.com/raizel820/lasourcewebsite.git to /home/z/lasource-latest
- Compared all source files between GitHub repo and current project using diff
- Identified 13 files that differed between the two versions
- Synced all differing source files from GitHub repo to current project (production-lines API, services API, page.tsx, Footer, Navbar, HomePage, ProductionLineDetailPage, AdminProductionLinesPage, i18n.ts, types.ts, prisma/schema.prisma)
- Merged uploaded files from both projects
- Identified files only in current project: ServiceFormPage.tsx, service-inquiries API (from previous session)
- Added ServiceInquiry model to prisma/schema.prisma with all required fields
- Added formType field to Service model in prisma schema
- Ran db:push to sync database schema
- Added serviceForm i18n translations for all 3 locales (en, fr, ar) with 30+ translation keys
- Added ServiceFormPage import and route case to src/app/page.tsx
- Rewrote Navbar.tsx to include dynamic Services dropdown that fetches published services from API
- Added mobile Services accordion menu in Navbar
- Updated services API (POST and PUT) to handle formType field
- Updated AdminServicesPage with formType selector (General/Import/Maintenance) in service editor
- Rewrote AdminLeadsPage with tabs for Contact Leads and Service Inquiries
- Service inquiry detail dialog shows all fields including PDF link, machines list, production line, notes
- Verified lint passes with no errors
- Dev server starts successfully and compiles without errors

Stage Summary:
- All code synced from GitHub repo to current project
- Service form feature fully implemented: Navbar dropdown, service form page, admin management
- Prisma schema updated with ServiceInquiry model and formType on Service
- Admin leads page now has dual tabs for contact leads and service inquiries
- Service types: general, import, maintenance with corresponding form fields
- PDF upload supported via existing upload API
- App compiles and runs successfully
