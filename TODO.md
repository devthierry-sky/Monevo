# Monevo - Implementation Plan

## Phase 1: Categories - Remove manual color selector
- [ ] Remove color picker buttons from Categories.jsx modal (create/edit)
- [ ] Auto-assign color based on type: income=green (#3fb950), expense=red (#f85149), investment=blue (#1f6feb)
- [ ] Update formData initialization to use TYPE_COLORS based on type
- [ ] Remove color state from formData, derive from type
- [ ] Keep icon picker functionality

## Phase 2: Categories - Improve spacing between tabs and cards
- [ ] Add margin-bottom to tabs container or margin-top to cards grid
- [ ] Ensure responsive spacing on mobile

## Phase 3: Investments - Market data integration
- [ ] Create market data service (brapi.dev for stocks/FIIs/ETFs, BCB for CDI)
- [ ] Add caching layer to respect API limits
- [ ] Add update quotes functionality to Investments page
- [ ] Display last update timestamp
- [ ] Handle unavailable quotes gracefully
- [ ] Implement CDI-based calculations for renda fixa

## Phase 4: Favicon
- [ ] Create simple wallet-based favicon in Monevo blue (#1f6feb)
- [ ] Generate SVG, PNG (16x16, 32x32, 180x180 for Apple)
- [ ] Update index.html with proper favicon references

## Phase 5: Testing & Validation
- [ ] Test all CRUD operations for recurring bills
- [ ] Test all CRUD operations for categories
- [ ] Test Dashboard "Nova movimentação" flow
- [ ] Test Investments page with market data
- [ ] Test responsive design
- [ ] Run npm run build and npm run lint
- [ ] Verify no console errors