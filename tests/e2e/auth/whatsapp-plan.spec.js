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

test('keeps the current page’s WhatsApp status when the previous page answers late', async ({ authenticatedPage: page }) => {
  const oldBusiness = { ...mockBusiness, totalHits: 11 }
  const currentBusiness = { ...oldBusiness, businessId: 'essential-business', companyName: 'Essential business' }
  await page.route('**/crm/business/search*', route => route.fulfill({
    json: [route.request().postDataJSON().offset === 10 ? currentBusiness : oldBusiness],
    headers: { 'x-mrcall-role': 'owner', 'access-control-expose-headers': 'x-mrcall-role' },
  }))
  let releaseOldStatus
  const oldStatusGate = new Promise(resolve => { releaseOldStatus = resolve })
  await page.route('**/whatsapp/cloud/status?*', async route => {
    const businessId = new URL(route.request().url()).searchParams.get('businessId')
    if (businessId === oldBusiness.businessId) await oldStatusGate
    await route.fulfill({ json: { available: true, connected: false, planAllowed: businessId !== currentBusiness.businessId } })
  })

  const oldRequest = page.waitForRequest(request => request.url().includes(`/whatsapp/cloud/status?businessId=${oldBusiness.businessId}`))
  await new BusinessesPage(page).goto()
  await oldRequest
  await page.getByRole('button', { name: 'Next Page' }).first().click()
  const locked = page.getByRole('button', { name: 'Connect WhatsApp via Meta (from Starter)', exact: true })
  await expect(locked).toBeDisabled()

  const oldResponse = page.waitForResponse(response => response.url().includes(`/whatsapp/cloud/status?businessId=${oldBusiness.businessId}`))
  releaseOldStatus()
  await (await oldResponse).finished()
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve(true)))))
  await expect(locked).toBeDisabled()
})

test('keeps the current search result when an older search answers late', async ({ authenticatedPage: page }) => {
  let releaseOldSearch
  const oldSearchGate = new Promise(resolve => { releaseOldSearch = resolve })
  const earlier = request => request.url().endsWith('/crm/business/search') &&
    request.postDataJSON().companyName === '%Earlier%'
  await page.route('**/crm/business/search*', async route => {
    const filter = route.request().postDataJSON().companyName
    if (earlier(route.request())) await oldSearchGate
    const companyName = filter === '%Earlier%' ? 'Earlier result' : filter === '%Latest%' ? 'Latest result' : 'Initial result'
    await route.fulfill({
      json: [{ ...mockBusiness, companyName, totalHits: 11 }],
      headers: { 'x-mrcall-role': 'owner', 'access-control-expose-headers': 'x-mrcall-role' },
    })
  })

  await new BusinessesPage(page).goto()
  await expect(page.getByText('Initial result')).toBeVisible()
  const input = page.locator('.toolbar-search-field input')
  const oldRequest = page.waitForRequest(earlier)
  await input.fill('Earlier')
  await input.press('Enter')
  await oldRequest
  await input.fill('Latest')
  await input.press('Enter')
  await expect(page.getByText('Latest result')).toBeVisible()

  const oldResponse = page.waitForResponse(response => earlier(response.request()))
  releaseOldSearch()
  await (await oldResponse).finished()
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve(true)))))
  await expect(page.getByText('Latest result')).toBeVisible()
})
