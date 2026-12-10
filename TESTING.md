# Testing

- `pnpm test` runs Vitest for geodesy, business rules, search, and IndexedDB operations and backups.
- `pnpm e2e` runs the development suite on Microsoft Edge, covering desktop and mobile workflows and axe checks in both themes.
- `pnpm e2e:prod` builds the app and checks CSP, public metadata, and offline access starting from the first visit.
- `pnpm exec playwright install webkit` installs the browser for `pnpm e2e:iphone`. This production suite uses Playwright WebKit with the iPhone 15 profile and verifies the touch sheet, focus and keyboard space, and offline reopening. The keyboard test models the visual viewport resize and scroll events while WebKit renders the real interface.

## Physical iPhone check

1. Open a production build over HTTPS in Safari. Search for a city, select it with a tap, expand the map sheet and tap **Registrar visita**. Open the keyboard on the year and notes fields. Both should stay reachable above the keyboard. Dismiss the keyboard, save, and check that the visit appears.
2. Open **Más → Ajustes → Acceso sin conexión** and wait for the atlas to report readiness. Enable airplane mode, reopen the page, search for a different city and check the previously saved visit. Repeat after adding the app to the Home Screen to cover standalone mode.
3. Repeat with a landscape rotation while the keyboard is open and check both the Safari tab and Home Screen app. The system keyboard, safe areas and operating system wake/suspend behavior require this device check.
