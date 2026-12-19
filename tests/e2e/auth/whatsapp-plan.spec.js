// @ts-check
const { expect } = require('@playwright/test')
const { test } = require('../fixtures/auth')
const { mockBusiness } = require('../fixtures/mock-data')
const { BusinessesPage } = require('../pages/businesses.page')

test('keeps Essential WhatsApp signup unavailable on the card and the direct link', async ({ authenticatedPage: page }) => {
  await page.route('**/whatsapp/cloud/status?*', route => route.fulfill({
    json: { available: true, connected: false, planAllowed: false, appId: '123', configId: '456', graphVersion: 'v25.0' },
  }))
  const sdkRequests = []
  await page.route('https://connect.facebook.net/**', route => {
    sdkRequests.push(route.request().url())
    return route.abort()
  })

  await new BusinessesPage(page).goto()
  await expect(page.getByRole('button', { name: 'Connect WhatsApp via Meta (from Starter)', exact: true })).toBeDisabled()
  await page.routeWebSocket('**/text/stream?*', () => {})
  await page.getByRole('button', { name: 'More actions', exact: true }).click()
  await page.getByRole('menuitem', { name: 'Try the assistant in chat' }).click()
  await expect(page.locator('.chat-panel')).toBeVisible()

  await page.goto(`/whatsapp-cloud?id=${mockBusiness.businessId}`)
  await expect(page.getByText('WhatsApp is available from the Starter plan.')).toBeVisible()
  await expect(page.getByTestId('whatsapp-connect-button')).toHaveCount(0)
  expect(sdkRequests).toEqual([])
})

test('opens the status page for a WhatsApp number whose disconnection is pending', async ({ authenticatedPage: page }) => {
  await page.route('**/whatsapp/cloud/status?*', route => route.fulfill({
    json: { available: true, connected: false, connectionStatus: 'disconnecting', planAllowed: false, phoneNumber: '+39 02 1234567' },
  }))
  await new BusinessesPage(page).goto()

  const button = page.getByTestId('whatsapp-card-button')
  await expect(button).toContainText('+39 02 1234567')
  await expect(button).toBeEnabled()
  await expect(button).toHaveAttribute('data-state', 'held')
  await button.click()
  await expect(page.getByTestId('whatsapp-number')).toContainText('Meta did not confirm the disconnection')
})
