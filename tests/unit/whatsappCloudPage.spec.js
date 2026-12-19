import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createI18n } from 'vue-i18n'
import PrimeVue from 'primevue/config'
import ConfirmationService from 'primevue/confirmationservice'
import ToastService from 'primevue/toastservice'
import Button from 'primevue/button'
import Card from 'primevue/card'
import Column from 'primevue/column'
import ConfirmDialog from 'primevue/confirmdialog'
import DataTable from 'primevue/datatable'
import Dialog from 'primevue/dialog'
import IconField from 'primevue/iconfield'
import InputIcon from 'primevue/inputicon'
import InputText from 'primevue/inputtext'
import Message from 'primevue/message'
import ProgressBar from 'primevue/progressbar'
import SelectButton from 'primevue/selectbutton'
import Tag from 'primevue/tag'
import Textarea from 'primevue/textarea'
import Toast from 'primevue/toast'
import enUS from '@/i18n/locales/en-US.json'
import WhatsappCloud from '@/utils/WhatsappCloud'
import { loadFacebookSdk } from '@/utils/WhatsappSignup'
import WhatsappCloudApi from '@/components/WhatsappCloudApi.vue'

/**
 * The WhatsApp page over what StarChat answers. The real en-US catalogue is used, so a key the page asks for and
 * the catalogue lacks shows up as the raw key. Meta's SDK is replaced by a stand-in that keeps what FB.login was
 * given; the session event is a real `message` event on the window, from Facebook's origin.
 */
vi.mock('@/utils/WhatsappSignup', async (original) => ({ ...(await original()), loadFacebookSdk: vi.fn() }))

const i18n = createI18n({ legacy: false, locale: 'en-US', messages: { 'en-US': enUS } })
const AVAILABLE = { available: true, appId: '953230817057346', configId: '4242', graphVersion: 'v25.0' }
const CONNECTED = {
  ...AVAILABLE, connected: true, active: true, businessId: 'biz-1', phoneNumberId: '111', wabaId: '222',
  phoneNumber: '+39 02 1234567', displayName: 'Trattoria Test', qualityRating: 'GREEN', connectionStatus: 'connected'
}
const httpError = (status, data) => Object.assign(new Error('refused'), { response: { status, data } })

let FB
let router

function draw (query = { id: 'biz-1' }) {
  router = { push: vi.fn(), replace: vi.fn() }
  return mount(WhatsappCloudApi, {
    attachTo: document.body,
    global: {
      plugins: [i18n, PrimeVue, ConfirmationService, ToastService],
      components: { Button, Card, Column, ConfirmDialog, DataTable, Dialog, IconField, InputIcon, InputText, Message,
        ProgressBar, SelectButton, Tag, Textarea, Toast },
      mocks: { $store: { state: { user: { accessToken: 'token' } } }, $route: { query }, $router: router }
    }
  })
}

/** Meta's window, as the page sees it: the session event posted to the window, then the SDK's callback. */
async function closeMetaWindow ({ event, response }) {
  if (event) {
    window.dispatchEvent(new MessageEvent('message', { origin: 'https://www.facebook.com', data: JSON.stringify(event) }))
  }
  FB.login.mock.calls.at(-1)[0](response)
  await flushPromises()
}
const FINISH = { type: 'WA_EMBEDDED_SIGNUP', event: 'FINISH', data: { phone_number_id: '111', waba_id: '222', business_id: '333' } }

describe('WhatsApp page', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    document.body.innerHTML = ''
    FB = { login: vi.fn() }
    loadFacebookSdk.mockReset()
    loadFacebookSdk.mockResolvedValue(FB)
    vi.spyOn(WhatsappCloud, 'getMessages').mockResolvedValue({ messages: [] })
    vi.spyOn(console, 'error').mockImplementation(() => {})
  })

  it('shows the notice and loads nothing from Facebook when the server does not say available', async () => {
    // what a StarChat without the channel answers, production included
    vi.spyOn(WhatsappCloud, 'getStatus').mockResolvedValue({ connected: false, businessId: 'biz-1' })
    const page = draw()
    await flushPromises()
    expect(WhatsappCloud.getStatus).toHaveBeenCalledWith({ accessToken: 'token' }, 'biz-1')
    expect(page.find('[data-testid="whatsapp-unavailable"]').exists()).toBe(true)
    expect(page.find('[data-testid="whatsapp-connect-button"]').exists()).toBe(false)
    expect(loadFacebookSdk).not.toHaveBeenCalled()
    expect(WhatsappCloud.getMessages).not.toHaveBeenCalled()
    expect(page.text()).toContain('WhatsApp is not available yet')
    expect(page.text()).not.toContain('components.whatsappCloud')
    page.unmount()
  })

  it('stays unavailable when the server says available without the settings the signup needs', async () => {
    vi.spyOn(WhatsappCloud, 'getStatus').mockResolvedValue({ available: true, connected: false })
    const page = draw()
    await flushPromises()
    expect(page.find('[data-testid="whatsapp-unavailable"]').exists()).toBe(true)
    expect(loadFacebookSdk).not.toHaveBeenCalled()
    page.unmount()
  })

  it('says the state could not be read when the status route fails, and offers to try again', async () => {
    const status = vi.spyOn(WhatsappCloud, 'getStatus').mockRejectedValueOnce(httpError(400, 'OPERATION_FAILED')).mockResolvedValue(AVAILABLE)
    const page = draw()
    await flushPromises()
    expect(page.find('[data-testid="whatsapp-failed"]').exists()).toBe(true)
    expect(loadFacebookSdk).not.toHaveBeenCalled()
    await page.find('[data-testid="whatsapp-failed"] button').trigger('click')
    await flushPromises()
    expect(status).toHaveBeenCalledTimes(2)
    expect(page.find('[data-testid="whatsapp-connect"]').exists()).toBe(true)
    page.unmount()
  })

  it('goes back to the businesses when the address names no business', async () => {
    const status = vi.spyOn(WhatsappCloud, 'getStatus')
    const page = draw({})
    await flushPromises()
    expect(router.replace).toHaveBeenCalledWith('/businesses')
    expect(status).not.toHaveBeenCalled()
    page.unmount()
  })

  it('loads the SDK on mount with the app and version from the status route, and shows the payment reminder', async () => {
    vi.spyOn(WhatsappCloud, 'getStatus').mockResolvedValue(AVAILABLE)
    const page = draw()
    await flushPromises()
    expect(loadFacebookSdk).toHaveBeenCalledWith({ appId: '953230817057346', configId: '4242', graphVersion: 'v25.0' })
    const button = page.find('[data-testid="whatsapp-connect-button"]')
    expect(button.attributes('disabled')).toBeUndefined()
    expect(page.find('[data-testid="whatsapp-payment"]').text()).toContain('MrCall cannot pay Meta for you')
    expect(page.text()).not.toContain('components.whatsappCloud')
    page.unmount()
  })

  it('keeps the button off and says why when the SDK is blocked', async () => {
    vi.spyOn(WhatsappCloud, 'getStatus').mockResolvedValue(AVAILABLE)
    loadFacebookSdk.mockRejectedValue(new Error('facebook_sdk_unreachable'))
    const page = draw()
    await flushPromises()
    expect(page.find('[data-testid="whatsapp-sdk-blocked"]').exists()).toBe(true)
    expect(page.find('[data-testid="whatsapp-connect-button"]').attributes('disabled')).toBeDefined()
    page.unmount()
  })

  it('calls FB.login in the click, then posts the code and the session ids together and shows the number', async () => {
    const status = vi.spyOn(WhatsappCloud, 'getStatus').mockResolvedValueOnce(AVAILABLE).mockResolvedValue(CONNECTED)
    const signup = vi.spyOn(WhatsappCloud, 'signup').mockResolvedValue(CONNECTED)
    const page = draw()
    await flushPromises()
    page.find('[data-testid="whatsapp-connect-button"]').element.click()
    // before anything asynchronous has had a turn
    expect(FB.login).toHaveBeenCalledTimes(1)
    expect(FB.login.mock.calls[0][1]).toMatchObject({ config_id: '4242', response_type: 'code', override_default_response_type: true, extras: { version: 'v5' } })
    expect(signup).not.toHaveBeenCalled()

    await closeMetaWindow({ event: FINISH, response: { authResponse: { code: 'CODE-1' } } })
    expect(signup).toHaveBeenCalledTimes(1)
    expect(signup).toHaveBeenCalledWith({ accessToken: 'token' }, { businessId: 'biz-1', code: 'CODE-1', wabaId: '222', phoneNumberId: '111', metaBusinessId: '333' })
    expect(status).toHaveBeenCalledTimes(2)
    expect(page.find('[data-testid="whatsapp-number"]').exists()).toBe(true)
    expect(page.find('[data-testid="whatsapp-phone"]').text()).toBe('+39 02 1234567')
    expect(page.find('[data-testid="whatsapp-state"]').text()).toBe('Connected')
    page.unmount()
  })

  it('shows a cancel with its step and posts nothing', async () => {
    vi.spyOn(WhatsappCloud, 'getStatus').mockResolvedValue(AVAILABLE)
    const signup = vi.spyOn(WhatsappCloud, 'signup')
    const page = draw()
    await flushPromises()
    page.find('[data-testid="whatsapp-connect-button"]').element.click()
    await closeMetaWindow({
      event: { type: 'WA_EMBEDDED_SIGNUP', event: 'CANCEL', data: { current_step: 'PHONE_NUMBER_SETUP' } },
      response: { authResponse: null, status: 'unknown' }
    })
    expect(signup).not.toHaveBeenCalled()
    expect(page.find('[data-testid="whatsapp-notice"]').text()).toContain('PHONE_NUMBER_SETUP')
    expect(page.find('[data-testid="whatsapp-connect-button"]').attributes('disabled')).toBeUndefined()
    page.unmount()
  })

  it("shows Meta's error with its message", async () => {
    vi.spyOn(WhatsappCloud, 'getStatus').mockResolvedValue(AVAILABLE)
    const page = draw()
    await flushPromises()
    page.find('[data-testid="whatsapp-connect-button"]').element.click()
    await closeMetaWindow({
      event: { type: 'WA_EMBEDDED_SIGNUP', event: 'ERROR', data: { error_message: 'Number already registered', error_code: 2388012, session_id: 's-9' } },
      response: { authResponse: null }
    })
    const notice = page.find('[data-testid="whatsapp-notice"]').text()
    expect(notice).toContain('Meta reported an error: Number already registered')
    expect(notice).toContain('2388012 / s-9')
    page.unmount()
  })

  it('asks for the existing PIN on pin_required and posts the same request with it', async () => {
    vi.spyOn(WhatsappCloud, 'getStatus').mockResolvedValueOnce(AVAILABLE).mockResolvedValue(CONNECTED)
    const signup = vi.spyOn(WhatsappCloud, 'signup')
      .mockRejectedValueOnce(httpError(422, { code: 'pin_required', detail: 'the number has a PIN' }))
      .mockRejectedValueOnce(httpError(422, { code: 'pin_required' }))
      .mockResolvedValue(CONNECTED)
    const page = draw()
    await flushPromises()
    page.find('[data-testid="whatsapp-connect-button"]').element.click()
    await closeMetaWindow({ event: FINISH, response: { authResponse: { code: 'CODE-2' } } })
    expect(page.vm.pinDialog).toBe(true)
    expect(page.vm.pinRejected).toBe(false)

    // five digits are not a PIN: nothing is sent
    page.vm.pin = '12345'
    page.vm.submitPin()
    await flushPromises()
    expect(signup).toHaveBeenCalledTimes(1)

    page.vm.pin = '123456'
    page.vm.submitPin()
    await flushPromises()
    const body = { businessId: 'biz-1', code: 'CODE-2', wabaId: '222', phoneNumberId: '111', metaBusinessId: '333' }
    expect(signup).toHaveBeenNthCalledWith(1, { accessToken: 'token' }, body)
    expect(signup).toHaveBeenNthCalledWith(2, { accessToken: 'token' }, { ...body, existingPin: '123456' })
    // refused again: the dialog stays and says so
    expect(page.vm.pinDialog).toBe(true)
    expect(page.vm.pinRejected).toBe(true)

    page.vm.pin = '654321'
    page.vm.submitPin()
    await flushPromises()
    expect(signup).toHaveBeenNthCalledWith(3, { accessToken: 'token' }, { ...body, existingPin: '654321' })
    expect(page.vm.pinDialog).toBe(false)
    expect(page.find('[data-testid="whatsapp-number"]').exists()).toBe(true)
    page.unmount()
  })

  it('shows success, not a failure, when the signup answer is lost but the status route says the number is connected', async () => {
    for (const lost of [new Error('Network Error'), httpError(503, ''), httpError(500, { code: 'internal_error' })]) {
      vi.restoreAllMocks()
      const status = vi.spyOn(WhatsappCloud, 'getStatus').mockResolvedValueOnce(AVAILABLE).mockResolvedValue(CONNECTED)
      const signup = vi.spyOn(WhatsappCloud, 'signup').mockRejectedValueOnce(lost)
      const page = draw()
      await flushPromises()
      page.find('[data-testid="whatsapp-connect-button"]').element.click()
      await closeMetaWindow({ event: FINISH, response: { authResponse: { code: 'CODE-L' } } })
      expect(signup).toHaveBeenCalledTimes(1)
      expect(status).toHaveBeenCalledWith({ accessToken: 'token' }, 'biz-1')
      expect(page.find('[data-testid="whatsapp-notice"]').exists()).toBe(false)
      expect(page.find('[data-testid="whatsapp-state"]').text()).toBe('Connected')
      page.unmount()
    }
  })

  it('still shows the failure when the signup answer is lost and the status route says the number is not connected', async () => {
    vi.spyOn(WhatsappCloud, 'getStatus').mockResolvedValue(AVAILABLE)
    const signup = vi.spyOn(WhatsappCloud, 'signup').mockRejectedValueOnce(new Error('Network Error'))
    const page = draw()
    await flushPromises()
    page.find('[data-testid="whatsapp-connect-button"]').element.click()
    await closeMetaWindow({ event: FINISH, response: { authResponse: { code: 'CODE-N' } } })
    expect(signup).toHaveBeenCalledTimes(1)
    expect(page.find('[data-testid="whatsapp-notice"]').exists()).toBe(true)
    expect(page.find('[data-testid="whatsapp-retry"]').exists()).toBe(true)
    page.unmount()
  })

  it('offers to send the same request again after a 502, and starts over after a refusal for good', async () => {
    vi.spyOn(WhatsappCloud, 'getStatus').mockResolvedValue(AVAILABLE)
    const signup = vi.spyOn(WhatsappCloud, 'signup')
      .mockRejectedValueOnce(httpError(502, { code: 'register_failed', metaCode: 2388001, metaError: 'Temporarily unavailable' }))
      .mockRejectedValueOnce(httpError(409, { code: 'phone_number_in_use' }))
    const page = draw()
    await flushPromises()
    page.find('[data-testid="whatsapp-connect-button"]').element.click()
    await closeMetaWindow({ event: FINISH, response: { authResponse: { code: 'CODE-3' } } })
    let notice = page.find('[data-testid="whatsapp-notice"]')
    expect(notice.text()).toContain('Meta did not register the number')
    expect(notice.text()).toContain('Temporarily unavailable (2388001)')

    await page.find('[data-testid="whatsapp-retry"]').trigger('click')
    await flushPromises()
    expect(signup).toHaveBeenCalledTimes(2)
    expect(signup.mock.calls[1][1]).toEqual(signup.mock.calls[0][1])
    notice = page.find('[data-testid="whatsapp-notice"]')
    expect(notice.text()).toContain('already connected to another assistant')
    expect(page.find('[data-testid="whatsapp-retry"]').exists()).toBe(false)
    page.unmount()
  })

  it('draws the connected number and the message table from the fields the server returns', async () => {
    vi.spyOn(WhatsappCloud, 'getStatus').mockResolvedValue(CONNECTED)
    const messages = vi.spyOn(WhatsappCloud, 'getMessages').mockResolvedValue({
      messages: [
        { wamid: 'wamid.1', contactNumber: '393331112222', contactName: 'Anna', direction: 'inbound', messageType: 'text', text: 'Siete aperti?', status: null, createdAt: 1765968000000 },
        { wamid: 'local-2', contactNumber: '', contactName: null, direction: 'outbound', messageType: 'template', text: null, status: 'failed', errorCode: 131026, errorTitle: 'Message undeliverable', createdAt: 1765968060000 }
      ]
    })
    const page = draw()
    await flushPromises()
    expect(loadFacebookSdk).not.toHaveBeenCalled()
    expect(messages).toHaveBeenCalledWith({ accessToken: 'token' }, { businessId: 'biz-1', contact: undefined, limit: 10, offset: 0 })
    expect(page.find('[data-testid="whatsapp-phone"]').text()).toBe('+39 02 1234567')
    expect(page.text()).toContain('Trattoria Test')
    expect(page.text()).toContain('High')
    const rows = page.findAll('[data-testid="whatsapp-history"] tbody tr')
    expect(rows).toHaveLength(2)
    expect(rows[0].text()).toContain('Received')
    expect(rows[0].text()).toContain('Anna')
    expect(rows[0].text()).toContain('+393331112222')
    expect(rows[0].text()).toContain('text')
    expect(rows[0].text()).toContain('Siete aperti?')
    expect(rows[0].text()).toContain(new Date(1765968000000).toLocaleString('en-US'))
    expect(rows[1].text()).toContain('Sent')
    expect(rows[1].text()).toContain('Number not shared')
    expect(rows[1].text()).toContain('template')
    expect(rows[1].text()).toContain('Failed')
    expect(rows[1].text()).toContain('Message undeliverable (131026)')
    expect(page.text()).not.toContain('components.whatsappCloud')
    page.unmount()
  })

  it('explains the closed 24-hour window when a free-form send is refused', async () => {
    vi.spyOn(WhatsappCloud, 'getStatus').mockResolvedValue(CONNECTED)
    const send = vi.spyOn(WhatsappCloud, 'sendMessage').mockRejectedValue(httpError(409, { code: 'window_closed', lastInboundAt: 1765968000000 }))
    const page = draw()
    await flushPromises()
    await page.find('#whatsapp-send-to').setValue('+39 333 111 2222')
    await page.find('#whatsapp-send-text').setValue('Buongiorno')
    await page.find('[data-testid="whatsapp-send"]').trigger('click')
    await flushPromises()
    expect(send).toHaveBeenCalledWith({ accessToken: 'token' }, { businessId: 'biz-1', to: '+393331112222', type: 'text', text: 'Buongiorno' })
    const notice = page.find('[data-testid="whatsapp-send-notice"]').text()
    expect(notice).toContain('within 24 hours')
    expect(notice).toContain(new Date(1765968000000).toLocaleString('en-US'))
    expect(notice).toContain('approved template')
    page.unmount()
  })

  it('disconnects after confirmation and keeps the number when Meta does not confirm', async () => {
    vi.spyOn(WhatsappCloud, 'getStatus').mockResolvedValue(CONNECTED)
    const revoke = vi.spyOn(WhatsappCloud, 'revokeCredentials').mockRejectedValue(httpError(502, { code: 'deregister_failed' }))
    const page = draw()
    await flushPromises()
    await page.find('[data-testid="whatsapp-disconnect"]').trigger('click')
    await flushPromises()
    // nothing is sent before the customer confirms
    expect(revoke).not.toHaveBeenCalled()
    // the dialog and the toast are drawn by PrimeVue's own components, a few ticks after the call
    const accept = await vi.waitFor(() => {
      const button = document.body.querySelector('.p-confirmdialog-accept-button')
      expect(button).toBeTruthy()
      return button
    })
    expect(document.body.textContent).toContain('Disconnect this number?')
    accept.click()
    await vi.waitFor(() => expect(revoke).toHaveBeenCalledWith({ accessToken: 'token' }, 'biz-1'))
    await vi.waitFor(() => expect(document.body.textContent).toContain('Meta did not confirm the disconnection'))
    expect(page.find('[data-testid="whatsapp-number"]').exists()).toBe(true)
    page.unmount()
  })

  it('tells the owner that a held number is paused when the plan is below Starter, and says nothing otherwise', async () => {
    vi.spyOn(WhatsappCloud, 'getStatus').mockResolvedValue({ ...CONNECTED, planAllowed: false })
    const paused = draw()
    await flushPromises()
    expect(paused.find('[data-testid="whatsapp-plan-notice"]').text()).toContain('Starter')
    paused.unmount()
    vi.spyOn(WhatsappCloud, 'getStatus').mockResolvedValue({ ...CONNECTED, planAllowed: true })
    const fine = draw()
    await flushPromises()
    expect(fine.find('[data-testid="whatsapp-plan-notice"]').exists()).toBe(false)
    fine.unmount()
  })
})
